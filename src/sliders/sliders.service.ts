import { BadRequestException, Inject, Injectable, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { SliderMode, SliderSetting } from '../schemas/slider-setting.schema.js';
import { Movie } from '../schemas/movie.schema.js';
import { UpdateSliderDto } from './dto/update-slider.dto.js';
import {
  bumpCacheVersion,
  getCacheVersion,
  safeCacheGet,
  safeCacheSet,
} from '../utils/cache.js';

const HOME_SLIDER_KEY = 'home';
const DEFAULT_LIMIT = 6;
const SLIDER_CACHE_NAMESPACE = 'sliders';
const SLIDER_MOVIE_SELECT =
  'name slug origin_name content description type status thumb_url poster_url quality lang episode_current episode_total year time view chieurap is_public createdAt updatedAt';

@Injectable()
export class SlidersService {
  constructor(
    @InjectModel(SliderSetting.name) private readonly sliderModel: Model<SliderSetting>,
    @InjectModel(Movie.name) private readonly movieModel: Model<Movie>,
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
    return { mode, limit, movieIds };
  }

  async getHomeSlider() {
    const ver = await getCacheVersion(this.cacheManager, SLIDER_CACHE_NAMESPACE);
    const cacheKey = `slider:home:v${ver}`;
    const cached = await safeCacheGet<{
      mode: SliderMode;
      limit: number;
      movie_ids: string[];
      movies: unknown[];
    }>(this.cacheManager, cacheKey);
    if (cached) return cached;

    const { mode, limit, movieIds } = await this.getOrDefaultSetting();

    let movies =
      mode === 'manual' && movieIds.length > 0
        ? (await this.fetchOrderedMoviesByIds(movieIds, true)).slice(0, limit)
        : [];

    if (movies.length === 0) {
      movies = await this.fetchLatestMovies(limit);
    }

    const result = {
      mode,
      limit,
      movie_ids: mode === 'manual' ? movieIds : [],
      movies,
    };

    await safeCacheSet(this.cacheManager, cacheKey, result, 60);
    return result;
  }

  async getAdminSlider() {
    const { mode, limit, movieIds } = await this.getOrDefaultSetting();
    const selectedMovies = await this.fetchOrderedMoviesByIds(movieIds, false);
    const publicManual = selectedMovies.filter((m) => m.is_public !== false).slice(0, limit);
    const movies =
      mode === 'manual' && publicManual.length > 0
        ? publicManual
        : await this.fetchLatestMovies(limit);

    return {
      mode,
      limit,
      movie_ids: movieIds,
      selected_movies: selectedMovies,
      movies,
    };
  }

  async updateHomeSlider(dto: UpdateSliderDto) {
    const current = await this.getOrDefaultSetting();
    const nextMode: SliderMode = dto.mode ?? current.mode;
    const nextLimit = dto.limit ?? current.limit;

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

    await this.sliderModel
      .findOneAndUpdate(
        { key: HOME_SLIDER_KEY },
        {
          $set: {
            key: HOME_SLIDER_KEY,
            mode: nextMode,
            limit: nextLimit,
            movie_ids: nextMovieIds.map((id) => new Types.ObjectId(id)),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      )
      .exec();

    await bumpCacheVersion(this.cacheManager, SLIDER_CACHE_NAMESPACE);
    return this.getAdminSlider();
  }
}
