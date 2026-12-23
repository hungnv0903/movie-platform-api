import { BadRequestException, Inject, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { SliderMode, SliderSetting } from '../schemas/slider-setting.schema.js';
import { Movie } from '../schemas/movie.schema.js';
import { UpdateSliderDto } from './dto/update-slider.dto.js';
import { TmdbService } from '../tmdb/tmdb.service.js';
import {
  bumpCacheVersion,
  getCacheVersion,
  safeCacheDel,
  safeCacheGet,
  safeCacheSet,
} from '../utils/cache.js';

const HOME_SLIDER_KEY = 'home';
const DEFAULT_LIMIT = 6;
const DEFAULT_REFRESH_INTERVAL_HOURS = 48; // 2 days
const ALLOWED_REFRESH_INTERVALS = new Set([0, 24, 48, 72, 168]);
const SLIDER_CACHE_NAMESPACE = 'sliders';
const SLIDER_MOVIE_SELECT =
  'name slug origin_name content description type status thumb_url poster_url backdrop_url quality lang episode_current episode_total year time view chieurap is_public createdAt updatedAt';

@Injectable()
export class SlidersService {
  constructor(
    @InjectModel(SliderSetting.name) private readonly sliderModel: Model<SliderSetting>,
    @InjectModel(Movie.name) private readonly movieModel: Model<Movie>,
    @Optional() private readonly tmdbService?: TmdbService,
    @Optional() @Inject(CACHE_MANAGER) private readonly cacheManager?: Cache,
  ) {}

  private async fetchLatestMovies(limit: number) {
    return this.movieModel
      .find({ is_public: true })
      .sort({ year: -1, createdAt: -1 })
      .limit(limit)
      .select(SLIDER_MOVIE_SELECT)
      .lean()
      .exec();
  }

  private async fetchOrderedMoviesByIds(ids: string[], onlyPublic: boolean) {
    if (ids.length === 0) return [];
    const objectIds = ids
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
    if (objectIds.length === 0) return [];

    const query: Record<string, unknown> = { _id: { $in: objectIds } };
    if (onlyPublic) {
      query.is_public = true;
    }

    const docs = await this.movieModel
      .find(query)
      .select(SLIDER_MOVIE_SELECT)
      .lean()
      .exec();

    const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
    return ids
      .map((id) => byId.get(id))
      .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc));
  }

  private async getOrDefaultSetting() {
    const setting = await this.sliderModel.findOne({ key: HOME_SLIDER_KEY }).lean().exec();
    const mode: SliderMode = setting?.mode === 'manual' ? 'manual' : 'latest';
    const limit =
      typeof setting?.limit === 'number' && setting.limit >= 1 && setting.limit <= 12
        ? setting.limit
        : DEFAULT_LIMIT;
    const movieIds = Array.isArray(setting?.movie_ids)
      ? setting.movie_ids.map((id) => String(id))
      : [];
    const refreshIntervalHours =
      typeof setting?.refresh_interval_hours === 'number' &&
      ALLOWED_REFRESH_INTERVALS.has(setting.refresh_interval_hours)
        ? setting.refresh_interval_hours
        : DEFAULT_REFRESH_INTERVAL_HOURS;
    const lastRefreshedAt = setting?.last_refreshed_at
      ? new Date(setting.last_refreshed_at)
      : null;
    const snapshotMovieIds = Array.isArray(setting?.snapshot_movie_ids)
      ? setting.snapshot_movie_ids.map((id) => String(id))
      : [];
    return {
      mode,
      limit,
      movieIds,
      refreshIntervalHours,
      lastRefreshedAt,
      snapshotMovieIds,
    };
  }

  private isSnapshotExpired(lastRefreshedAt: Date | null, intervalHours: number, now = Date.now()): boolean {
    if (intervalHours <= 0) return true;
    if (!lastRefreshedAt || Number.isNaN(lastRefreshedAt.getTime())) return true;
    return now - lastRefreshedAt.getTime() >= intervalHours * 3600_000;
  }

  private computeNextRefreshAt(lastRefreshedAt: Date | null, intervalHours: number): string | null {
    if (intervalHours <= 0 || !lastRefreshedAt || Number.isNaN(lastRefreshedAt.getTime())) {
      return null;
    }
    return new Date(lastRefreshedAt.getTime() + intervalHours * 3600_000).toISOString();
  }

  private async saveLatestSnapshot(limit: number) {
    const movies = await this.fetchLatestMovies(limit);
    const refreshedAt = new Date();
    const ids = movies.map((m) => new Types.ObjectId(String(m._id)));
    if (typeof this.sliderModel.findOneAndUpdate === 'function') {
      await this.sliderModel
        .findOneAndUpdate(
          { key: HOME_SLIDER_KEY },
          {
            $set: {
              key: HOME_SLIDER_KEY,
              snapshot_movie_ids: ids,
              last_refreshed_at: refreshedAt,
            },
          },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
        )
        .exec();
    }
    return { movies, refreshedAt };
  }

  private async resolveLatestMoviesWithInterval(setting: {
    limit: number;
    refreshIntervalHours: number;
    lastRefreshedAt: Date | null;
    snapshotMovieIds: string[];
  }) {
    if (setting.refreshIntervalHours <= 0) {
      const movies = await this.fetchLatestMovies(setting.limit);
      return { movies, lastRefreshedAt: null };
    }

    const expired = this.isSnapshotExpired(setting.lastRefreshedAt, setting.refreshIntervalHours);
    if (!expired && setting.snapshotMovieIds.length > 0) {
      const snapshotMovies = (
        await this.fetchOrderedMoviesByIds(setting.snapshotMovieIds, true)
      ).slice(0, setting.limit);
      if (snapshotMovies.length > 0) {
        return { movies: snapshotMovies, lastRefreshedAt: setting.lastRefreshedAt };
      }
    }

    const { movies, refreshedAt } = await this.saveLatestSnapshot(setting.limit);
    return { movies, lastRefreshedAt: refreshedAt };
  }

  async getHomeSlider() {
    const ver = await getCacheVersion(this.cacheManager, SLIDER_CACHE_NAMESPACE);
    const cacheKey = `slider:home:v${ver}`;
    const cached = await safeCacheGet<{
      mode: SliderMode;
      limit: number;
      movie_ids: string[];
      refresh_interval_hours: number;
      last_refreshed_at: string | null;
      next_refresh_at: string | null;
      movies: unknown[];
    }>(this.cacheManager, cacheKey);
    if (cached) return cached;

    const setting = await this.getOrDefaultSetting();
    const { mode, limit, movieIds, refreshIntervalHours } = setting;

    let movies =
      mode === 'manual' && movieIds.length > 0
        ? (await this.fetchOrderedMoviesByIds(movieIds, true)).slice(0, limit)
        : [];
    let effectiveLastRefreshedAt: Date | null = setting.lastRefreshedAt;

    if (movies.length === 0) {
      const resolved = await this.resolveLatestMoviesWithInterval(setting);
      movies = resolved.movies;
      effectiveLastRefreshedAt = resolved.lastRefreshedAt;
    }

    const result = {
      mode,
      limit,
      movie_ids: mode === 'manual' ? movieIds : [],
      refresh_interval_hours: refreshIntervalHours,
      last_refreshed_at:
        mode === 'latest' && effectiveLastRefreshedAt
          ? effectiveLastRefreshedAt.toISOString()
          : null,
      next_refresh_at:
        mode === 'latest'
          ? this.computeNextRefreshAt(effectiveLastRefreshedAt, refreshIntervalHours)
          : null,
      movies,
    };

    await safeCacheSet(this.cacheManager, cacheKey, result, 60);
    return result;
  }

  async getAdminSlider() {
    const setting = await this.getOrDefaultSetting();
    const { mode, limit, movieIds, refreshIntervalHours } = setting;
    const selectedMovies = await this.fetchOrderedMoviesByIds(movieIds, false);
    const publicManual = selectedMovies.filter((m) => m.is_public !== false).slice(0, limit);

    let movies = publicManual;
    const isUsingManual = mode === 'manual' && publicManual.length > 0;
    let effectiveLastRefreshedAt: Date | null = isUsingManual ? null : setting.lastRefreshedAt;

    if (!isUsingManual) {
      const resolved = await this.resolveLatestMoviesWithInterval(setting);
      movies = resolved.movies;
      effectiveLastRefreshedAt = resolved.lastRefreshedAt;
    }

    return {
      mode,
      limit,
      movie_ids: movieIds,
      refresh_interval_hours: refreshIntervalHours,
      last_refreshed_at: effectiveLastRefreshedAt ? effectiveLastRefreshedAt.toISOString() : null,
      next_refresh_at:
        !isUsingManual
          ? this.computeNextRefreshAt(effectiveLastRefreshedAt, refreshIntervalHours)
          : null,
      selected_movies: selectedMovies,
      movies,
    };
  }

  async refreshLatestSnapshot() {
    const setting = await this.getOrDefaultSetting();
    if (setting.mode === 'manual') {
      throw new BadRequestException('Chu kỳ đổi slider chỉ áp dụng ở chế độ Phim mới nhất');
    }
    await this.saveLatestSnapshot(setting.limit);
    await bumpCacheVersion(this.cacheManager, SLIDER_CACHE_NAMESPACE);
    return this.getAdminSlider();
  }

  async updateHomeSlider(dto: UpdateSliderDto) {
    const current = await this.getOrDefaultSetting();
    const nextMode: SliderMode = dto.mode ?? current.mode;
    const nextLimit = dto.limit ?? current.limit;
    const nextInterval =
      dto.refresh_interval_hours !== undefined &&
      ALLOWED_REFRESH_INTERVALS.has(dto.refresh_interval_hours)
        ? dto.refresh_interval_hours
        : current.refreshIntervalHours;

    let nextMovieIds = current.movieIds;
    if (dto.movie_ids !== undefined) {
      const seen = new Set<string>();
      const cleaned: string[] = [];
      for (const raw of dto.movie_ids) {
        const id = String(raw).trim();
        if (!id) continue;
        if (!Types.ObjectId.isValid(id)) {
          throw new BadRequestException(`ID phim không hợp lệ: ${id}`);
        }
        if (seen.has(id)) continue;
        seen.add(id);
        cleaned.push(id);
      }
      nextMovieIds = cleaned;
    }

    const updateFields: Record<string, unknown> = {
      key: HOME_SLIDER_KEY,
      mode: nextMode,
      limit: nextLimit,
      movie_ids: nextMovieIds.map((id) => new Types.ObjectId(id)),
      refresh_interval_hours: nextInterval,
    };

    // If limit grew beyond current snapshot in latest mode, force a snapshot refresh on next read
    if (nextMode === 'latest' && nextInterval > 0 && current.snapshotMovieIds.length < nextLimit) {
      updateFields.last_refreshed_at = null;
      updateFields.snapshot_movie_ids = [];
    }

    await this.sliderModel
      .findOneAndUpdate(
        { key: HOME_SLIDER_KEY },
        { $set: updateFields },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      )
      .exec();

    await bumpCacheVersion(this.cacheManager, SLIDER_CACHE_NAMESPACE);
    return this.getAdminSlider();
  }

  async syncHomeSliderBackdrops(force = false) {
    if (!this.tmdbService) {
      throw new BadRequestException('TMDB service chưa được cấu hình');
    }

    const setting = await this.getOrDefaultSetting();
    const { mode, movieIds } = setting;
    const targetMovies =
      mode === 'manual' && movieIds.length > 0
        ? await this.fetchOrderedMoviesByIds(movieIds, false)
        : (await this.resolveLatestMoviesWithInterval(setting)).movies;

    const items: Array<{
      _id: string;
      name: string;
      status: 'updated' | 'skipped' | 'not_found';
      backdrop_url?: string;
    }> = [];

    let updated = 0;
    let skipped = 0;
    let notFound = 0;

    for (const movie of targetMovies) {
      const id = String(movie._id);
      if (!force && movie.backdrop_url) {
        skipped++;
        items.push({
          _id: id,
          name: movie.name,
          status: 'skipped',
          backdrop_url: movie.backdrop_url,
        });
        continue;
      }

      const match = await this.tmdbService.searchMovieBackdrop({
        name: movie.name,
        originName: movie.origin_name,
        year: movie.year,
        type: movie.type,
      });

      if (match?.backdropUrl) {
        await this.movieModel
          .findByIdAndUpdate(movie._id, {
            $set: {
              backdrop_url: match.backdropUrl,
              tmdb_backdrop_checked_at: new Date(),
            },
          })
          .exec();
        if (movie.slug) {
          await safeCacheDel(this.cacheManager, `movies:slug:${movie.slug}`);
        }
        updated++;
        items.push({
          _id: id,
          name: movie.name,
          status: 'updated',
          backdrop_url: match.backdropUrl,
        });
      } else {
        await this.movieModel
          .findByIdAndUpdate(movie._id, {
            $set: { tmdb_backdrop_checked_at: new Date() },
          })
          .exec();
        notFound++;
        items.push({
          _id: id,
          name: movie.name,
          status: 'not_found',
        });
      }
    }

    if (updated > 0) {
      await bumpCacheVersion(this.cacheManager, SLIDER_CACHE_NAMESPACE);
      await bumpCacheVersion(this.cacheManager, 'movies');
    }

    return {
      totalChecked: targetMovies.length,
      updated,
      skipped,
      notFound,
      items,
    };
  }
}
