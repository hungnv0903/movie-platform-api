import { Injectable, NotFoundException, BadRequestException, Inject, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Movie } from '../schemas/movie.schema.js';
import { Category } from '../schemas/category.schema.js';
import { Country } from '../schemas/country.schema.js';
import { DailyViewStat } from '../schemas/daily-view-stat.schema.js';
import { DailyMovieViewStat } from '../schemas/daily-movie-view-stat.schema.js';
import { CreateMovieDto } from './dto/create-movie.dto.js';
import { UpdateMovieDto } from './dto/update-movie.dto.js';
import { TmdbService } from '../tmdb/tmdb.service.js';
import { escapeRegex } from '../utils/regex.js';
import {
  safeCacheGet,
  safeCacheSet,
  safeCacheDel,
  getCacheVersion,
  bumpCacheVersion,
} from '../utils/cache.js';

export interface MovieFilterOptions {
  page?: number;
  limit?: number;
  category?: string;
  country?: string;
  type?: string;
  status?: string;
  year?: number;
  sort?: string;
  keyword?: string;
  actor?: string;
  chieurap?: boolean;
  is_public?: boolean | 'all';
}

const MOVIES_CACHE_TTL_SECONDS = 60;
const ALLOWED_SORT_FIELDS = new Set(['year', 'createdAt', 'updatedAt', 'view', 'name']);

const VN_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatDateKeyVN(date: Date = new Date()): string {
  return VN_DATE_FORMATTER.format(date); // YYYY-MM-DD
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export type ViewStatsRange = '24h' | '7d' | '28d' | '90d' | '180d' | '365d' | 'custom';

export interface ViewStatsPoint {
  date: string;
  label: string;
  views: number;
}

export interface TopViewedMovieItem {
  _id: string;
  name: string;
  slug: string;
  origin_name?: string;
  thumb_url?: string;
  poster_url?: string;
  year?: number;
  quality?: string;
  type?: string;
  views: number;
  totalViews: number;
}

export interface MovieViewStatsResult {
  range: ViewStatsRange;
  from: string;
  to: string;
  granularity: 'day' | 'week' | 'month';
  dayCount: number;
  total: number;
  average: number;
  peak: ViewStatsPoint | null;
  series: ViewStatsPoint[];
  today: number;
  yesterday: number;
  last7Days: number;
  last28Days: number;
  last30Days: number;
  totalAllTime: number;
  trackingSince: string | null;
  daily: ViewStatsPoint[];
  topMovies: TopViewedMovieItem[];
  topMoviesTrackingSince: string | null;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_CUSTOM_RANGE_DAYS = 730;
const RANGE_DAYS_MAP: Record<Exclude<ViewStatsRange, 'custom'>, number> = {
  '24h': 1,
  '7d': 7,
  '28d': 28,
  '90d': 90,
  '180d': 180,
  '365d': 365,
};

function diffDaysInclusive(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.floor((toMs - fromMs) / 86400000) + 1;
}

function formatDayMonth(dateKey: string): string {
  const [, mm, dd] = dateKey.split('-');
  return `${dd}/${mm}`;
}

export function isSafeExternalHttpUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') && host.includes(':') ||
    host.startsWith('fd') && host.includes(':')
  ) {
    return false;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return false;
    }
  }
  return true;
}

export interface StreamCheckItemResult {
  serverName: string;
  episodeName: string;
  episodeSlug: string;
  url: string;
  ok: boolean;
  status: number | null;
  latencyMs: number;
  error?: string;
}

export interface MovieStreamCheckResult {
  movieId: string;
  slug: string;
  name: string;
  totalEpisodes: number;
  checked: number;
  ok: number;
  broken: number;
  items: StreamCheckItemResult[];
}

@Injectable()
export class MoviesService {
  constructor(
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
    @InjectModel(Category.name) private categoryModel: Model<Category>,
    @InjectModel(Country.name) private countryModel: Model<Country>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    @Optional() private readonly tmdbService?: TmdbService,
    @Optional() @InjectModel(DailyViewStat.name) private dailyViewStatModel?: Model<DailyViewStat>,
    @Optional() @InjectModel(DailyMovieViewStat.name) private dailyMovieViewStatModel?: Model<DailyMovieViewStat>,
  ) {}

  async findAll(options: MovieFilterOptions = {}) {
    const {
      category,
      country,
      type,
      status,
      year,
      sort = '-year',
      keyword,
      actor,
      chieurap,
      is_public = true,
    } = options;

    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 24));
    const skip = (page - 1) * limit;

    const version = await getCacheVersion(this.cacheManager, 'movies');
    const cacheKey = `movies:list:v${version}:${JSON.stringify({
      page,
      limit,
      category,
      country,
      type,
      status,
      year,
      sort,
      keyword,
      actor,
      chieurap,
      is_public,
    })}`;
    const cached = await safeCacheGet(this.cacheManager, cacheKey);
    if (cached) {
      return cached;
    }

    const query: any = {};

    if (status && status !== 'all') {
      query.status = status;
    }

    if (is_public !== 'all') {
      query.is_public = is_public;
    }

    if (chieurap !== undefined) {
      query.chieurap = chieurap;
    }

    if (category) {
      if (Types.ObjectId.isValid(category)) {
        const catObjId = new Types.ObjectId(category);
        const cat = await this.categoryModel
          .findOne({ _id: catObjId })
          .select('_id slug is_public')
          .lean();
        if (is_public !== 'all' && cat?.is_public === false) {
          query.category = new Types.ObjectId(); // Hidden category
        } else if (cat?.slug === 'chieu-rap') {
          query.$and = query.$and || [];
          query.$and.push({ $or: [{ chieurap: true }, { category: catObjId }] });
        } else {
          query.category = catObjId;
        }
      } else {
        const catFilter: Record<string, unknown> = { slug: category };
        if (is_public !== 'all') {
          catFilter.is_public = { $ne: false };
        }
        const cat = await this.categoryModel.findOne(catFilter).select('_id slug').lean();
        if (cat) {
          if (cat.slug === 'chieu-rap') {
            query.$and = query.$and || [];
            query.$and.push({ $or: [{ chieurap: true }, { category: cat._id }] });
          } else {
            query.category = cat._id;
          }
        } else {
          query.category = new Types.ObjectId(); // Non-matching fallback
        }
      }
    }

    if (country) {
      if (Types.ObjectId.isValid(country)) {
        query.country = new Types.ObjectId(country);
      } else {
        const ctryFilter: Record<string, unknown> = { slug: country };
        if (is_public !== 'all') {
          ctryFilter.is_public = { $ne: false };
        }
        const ctry = await this.countryModel.findOne(ctryFilter).select('_id').lean();
        if (ctry) {
          query.country = ctry._id;
        } else {
          query.country = new Types.ObjectId(); // Non-matching fallback
        }
      }
    }

    if (type) {
      if (type === 'phim-bo') query.type = 'series';
      else if (type === 'phim-le') query.type = 'single';
      else if (type === 'hoat-hinh') query.type = 'hoathinh';
      else if (type === 'tv-shows') query.type = 'tvshows';
      else query.type = type;
    }

    if (year) {
      query.year = year;
    }

    if (keyword && keyword.trim()) {
      query.name = { $regex: escapeRegex(keyword.trim()), $options: 'i' };
    }

    if (actor && actor.trim()) {
      const trimmedActor = actor.trim();
      const escapedActor = escapeRegex(trimmedActor);
      if (Types.ObjectId.isValid(trimmedActor)) {
        const actorObjId = new Types.ObjectId(trimmedActor);
        query.$or = query.$or || [];
        query.$or.push(
          { actor_refs: actorObjId },
          { actor: { $regex: escapedActor, $options: 'i' } },
        );
      } else {
        query.actor = { $regex: escapedActor, $options: 'i' };
      }
    }

    // Parse sort parameter against allowlist
    const sortOptions: Record<string, 1 | -1> = {};
    const sortParts = (sort || '-year').split(',').map((s) => s.trim()).filter(Boolean);
    for (const s of sortParts) {
      const desc = s.startsWith('-');
      const field = desc ? s.substring(1) : s;
      if (ALLOWED_SORT_FIELDS.has(field)) {
        sortOptions[field] = desc ? -1 : 1;
      }
    }
    if (Object.keys(sortOptions).length === 0) {
      sortOptions.year = -1;
    }
    // If sorted by year, add createdAt: -1 as tiebreaker for newly added movies in the same year
    if (sortOptions.year && !sortOptions.createdAt) {
      sortOptions.createdAt = -1;
    }

    const [items, total] = await Promise.all([
      this.movieModel
        .find(query)
        .skip(skip)
        .limit(limit)
        .sort(sortOptions)
        .populate('category')
        .populate('country')
        .populate('actor_refs')
        .exec(),
      this.movieModel.countDocuments(query).exec(),
    ]);

    const result = {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
    await safeCacheSet(this.cacheManager, cacheKey, result, MOVIES_CACHE_TTL_SECONDS);
    return result;
  }

  async findBySlug(slug: string) {
    const cacheKey = `movies:slug:${slug}`;
    const cached = await safeCacheGet(this.cacheManager, cacheKey);
    if (cached) {
      return cached;
    }

    const movie = await this.movieModel
      .findOne({ slug })
      .populate('category')
      .populate('country')
      .populate('actor_refs')
      .exec();
    if (!movie) throw new NotFoundException(`Phim với slug ${slug} không tồn tại`);
    await safeCacheSet(this.cacheManager, cacheKey, movie, MOVIES_CACHE_TTL_SECONDS);
    return movie;
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID phim không hợp lệ');
    }
    const movie = await this.movieModel
      .findById(id)
      .populate('category')
      .populate('country')
      .populate('actor_refs')
      .exec();
    if (!movie) throw new NotFoundException(`Phim với ID ${id} không tồn tại`);
    return movie;
  }

  async create(dto: CreateMovieDto) {
    const movie = new this.movieModel(dto);
    const saved = await movie.save();
    await bumpCacheVersion(this.cacheManager, 'movies');
    return saved;
  }

  async update(id: string, dto: UpdateMovieDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID phim không hợp lệ');
    }
    const movie = await this.movieModel.findByIdAndUpdate(id, dto, { returnDocument: 'after' }).exec();
    if (!movie) throw new NotFoundException(`Phim với ID ${id} không tồn tại`);
    await safeCacheDel(this.cacheManager, `movies:slug:${movie.slug}`);
    await bumpCacheVersion(this.cacheManager, 'movies');
    return movie;
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID phim không hợp lệ');
    }
    const movie = await this.movieModel.findByIdAndDelete(id).exec();
    if (!movie) throw new NotFoundException(`Phim với ID ${id} không tồn tại`);
    await safeCacheDel(this.cacheManager, `movies:slug:${movie.slug}`);
    await bumpCacheVersion(this.cacheManager, 'movies');
    return { success: true, message: 'Đã xóa phim thành công' };
  }

  async incrementView(slug: string) {
    const movie = await this.movieModel
      .findOneAndUpdate({ slug }, { $inc: { view: 1 } }, { returnDocument: 'after' })
      .select('_id slug view')
      .exec();
    if (!movie) throw new NotFoundException(`Phim với slug ${slug} không tồn tại`);

    const todayKey = formatDateKeyVN(new Date());
    if (this.dailyViewStatModel) {
      try {
        await this.dailyViewStatModel
          .findOneAndUpdate(
            { date: todayKey },
            { $inc: { views: 1 } },
            { upsert: true },
          )
          .exec();
      } catch {
        // Non-blocking: do not fail the movie view increment if daily stat logging fails
      }
    }

    if (this.dailyMovieViewStatModel && movie._id) {
      try {
        await this.dailyMovieViewStatModel
          .findOneAndUpdate(
            { date: todayKey, movie_id: movie._id },
            { $inc: { views: 1 } },
            { upsert: true },
          )
          .exec();
      } catch {
        // Non-blocking: do not fail the movie view increment if per-movie daily logging fails
      }
    }

    return { slug: movie.slug, view: movie.view };
  }

  async getViewStats(options: { range?: string; from?: string; to?: string } = {}): Promise<MovieViewStatsResult> {
    const todayKey = formatDateKeyVN(new Date());
    const yesterdayKey = shiftDateKey(todayKey, -1);

    let activeRange: ViewStatsRange = '7d';
    let fromKey = shiftDateKey(todayKey, -6);
    let toKey = todayKey;

    if (options.from || options.to) {
      if (!options.from || !options.to || !DATE_KEY_RE.test(options.from) || !DATE_KEY_RE.test(options.to)) {
        throw new BadRequestException('Định dạng ngày không hợp lệ (yêu cầu YYYY-MM-DD)');
      }
      if (options.from > options.to) {
        throw new BadRequestException('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc');
      }
      const span = diffDaysInclusive(options.from, options.to);
      if (span > MAX_CUSTOM_RANGE_DAYS) {
        throw new BadRequestException(`Khoảng thời gian tối đa là ${MAX_CUSTOM_RANGE_DAYS} ngày`);
      }
      activeRange = 'custom';
      fromKey = options.from;
      toKey = options.to;
    } else if (options.range && options.range in RANGE_DAYS_MAP) {
      activeRange = options.range as Exclude<ViewStatsRange, 'custom'>;
      const days = RANGE_DAYS_MAP[activeRange];
      // For 24h simple mode, fetch yesterday + today so LineChart can compare both
      fromKey = activeRange === '24h' ? yesterdayKey : shiftDateKey(todayKey, -(days - 1));
      toKey = todayKey;
    }

    const cacheKey = `movies:stats:views:v2:${activeRange}:${fromKey}:${toKey}`;
    const cached = await safeCacheGet<MovieViewStatsResult>(this.cacheManager, cacheKey);
    if (cached) {
      return cached;
    }

    const start30Key = shiftDateKey(todayKey, -29);
    const start28Key = shiftDateKey(todayKey, -27);
    const start7Key = shiftDateKey(todayKey, -6);
    const queryStart = fromKey < start30Key ? fromKey : start30Key;
    const queryEnd = toKey > todayKey ? toKey : todayKey;
    const topFromKey = activeRange === '24h' ? todayKey : fromKey;
    const topToKey = toKey;

    const [totalAgg, dailyDocs, earliestDoc, topMovieAgg, earliestMovieDoc] = await Promise.all([
      this.movieModel
        .aggregate<{ total: number }>([
          { $group: { _id: null, total: { $sum: { $ifNull: ['$view', 0] } } } },
        ])
        .exec(),
      this.dailyViewStatModel
        ? this.dailyViewStatModel
            .find({ date: { $gte: queryStart, $lte: queryEnd } })
            .select('date views')
            .lean()
            .exec()
        : Promise.resolve([] as Array<{ date: string; views: number }>),
      this.dailyViewStatModel
        ? this.dailyViewStatModel
            .findOne()
            .sort({ date: 1 })
            .select('date')
            .lean()
            .exec()
        : Promise.resolve(null),
      this.dailyMovieViewStatModel
        ? this.dailyMovieViewStatModel
            .aggregate<TopViewedMovieItem>([
              { $match: { date: { $gte: topFromKey, $lte: topToKey } } },
              { $group: { _id: '$movie_id', views: { $sum: '$views' } } },
              { $sort: { views: -1 } },
              { $limit: 10 },
              {
                $lookup: {
                  from: 'movies',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'movie',
                },
              },
              { $unwind: '$movie' },
              {
                $project: {
                  _id: { $toString: '$_id' },
                  name: '$movie.name',
                  slug: '$movie.slug',
                  origin_name: '$movie.origin_name',
                  thumb_url: '$movie.thumb_url',
                  poster_url: '$movie.poster_url',
                  year: '$movie.year',
                  quality: '$movie.quality',
                  type: '$movie.type',
                  views: 1,
                  totalViews: { $ifNull: ['$movie.view', 0] },
                },
              },
            ])
            .exec()
        : Promise.resolve([] as TopViewedMovieItem[]),
      this.dailyMovieViewStatModel
        ? this.dailyMovieViewStatModel
            .findOne()
            .sort({ date: 1 })
            .select('date')
            .lean()
            .exec()
        : Promise.resolve(null),
    ]);

    const viewMap = new Map<string, number>();
    for (const doc of dailyDocs) {
      viewMap.set(doc.date, Number(doc.views) || 0);
    }

    // Last 30 days baseline metrics
    const daily: ViewStatsPoint[] = [];
    let last7Days = 0;
    let last28Days = 0;
    let last30Days = 0;

    for (let i = -29; i <= 0; i++) {
      const dateKey = shiftDateKey(todayKey, i);
      const views = viewMap.get(dateKey) ?? 0;
      daily.push({ date: dateKey, label: formatDayMonth(dateKey), views });
      last30Days += views;
      if (dateKey >= start28Key) last28Days += views;
      if (dateKey >= start7Key) last7Days += views;
    }

    // Selected range points (zero-filled)
    const spanDays = diffDaysInclusive(fromKey, toKey);
    const rawPoints: ViewStatsPoint[] = [];
    let total = 0;
    for (let i = 0; i < spanDays; i++) {
      const dateKey = shiftDateKey(fromKey, i);
      const views = viewMap.get(dateKey) ?? 0;
      rawPoints.push({ date: dateKey, label: formatDayMonth(dateKey), views });
      if (activeRange !== '24h' || dateKey === todayKey) {
        total += views;
      }
    }

    const effectiveDayCount = activeRange === '24h' ? 1 : spanDays;
    let granularity: 'day' | 'week' | 'month' = 'day';
    let series: ViewStatsPoint[] = rawPoints;

    if (activeRange === '24h') {
      series = [
        { date: yesterdayKey, label: `Hôm qua (${formatDayMonth(yesterdayKey)})`, views: viewMap.get(yesterdayKey) ?? 0 },
        { date: todayKey, label: `Hôm nay (${formatDayMonth(todayKey)})`, views: viewMap.get(todayKey) ?? 0 },
      ];
    } else if (spanDays > 210) {
      granularity = 'month';
      const bucket = new Map<string, number>();
      for (const p of rawPoints) {
        const monthKey = p.date.slice(0, 7);
        bucket.set(monthKey, (bucket.get(monthKey) ?? 0) + p.views);
      }
      series = Array.from(bucket.entries()).map(([monthKey, views]) => {
        const [yy, mm] = monthKey.split('-');
        return { date: `${monthKey}-01`, label: `T${Number(mm)}/${yy}`, views };
      });
    } else if (spanDays > 95) {
      granularity = 'week';
      series = [];
      for (let i = 0; i < rawPoints.length; i += 7) {
        const chunk = rawPoints.slice(i, i + 7);
        const weekViews = chunk.reduce((sum, p) => sum + p.views, 0);
        const first = chunk[0];
        series.push({ date: first.date, label: first.label, views: weekViews });
      }
    }

    const peakSource = activeRange === '24h' ? [series[1]] : series;
    let peak: ViewStatsPoint | null = null;
    for (const pt of peakSource) {
      if (!peak || pt.views > peak.views) {
        peak = pt;
      }
    }

    const result: MovieViewStatsResult = {
      range: activeRange,
      from: activeRange === '24h' ? todayKey : fromKey,
      to: toKey,
      granularity,
      dayCount: effectiveDayCount,
      total,
      average: Math.round((total / Math.max(1, effectiveDayCount)) * 10) / 10,
      peak,
      series,
      today: viewMap.get(todayKey) ?? 0,
      yesterday: viewMap.get(yesterdayKey) ?? 0,
      last7Days,
      last28Days,
      last30Days,
      totalAllTime: totalAgg[0]?.total ?? 0,
      trackingSince: earliestDoc?.date ?? null,
      daily,
      topMovies: topMovieAgg,
      topMoviesTrackingSince: earliestMovieDoc?.date ?? null,
    };

    await safeCacheSet(this.cacheManager, cacheKey, result, MOVIES_CACHE_TTL_SECONDS);
    return result;
  }

  async search(keyword: string, page: number = 1, limit: number = 20) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (safePage - 1) * safeLimit;
    const escaped = keyword ? escapeRegex(keyword.trim()) : '';
    const query = escaped ? { name: { $regex: escaped, $options: 'i' }, is_public: true } : { is_public: true };

    const [items, total] = await Promise.all([
      this.movieModel
        .find(query)
        .skip(skip)
        .limit(safeLimit)
        .sort({ createdAt: -1 })
        .populate('category')
        .populate('country')
        .exec(),
      this.movieModel.countDocuments(query).exec(),
    ]);

    return {
      items,
      total,
      page: safePage,
      totalPages: Math.ceil(total / safeLimit),
    };
  }

  async getMovieTypes() {
    return this.movieModel.distinct('type').exec();
  }

  async getMovieYears() {
    const years = await this.movieModel.distinct('year').exec();
    return years.filter(y => y).sort((a, b) => b - a);
  }

  async syncBackdrop(id: string, force = false) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID phim không hợp lệ');
    }
    if (!this.tmdbService) {
      throw new BadRequestException('TMDB service chưa được cấu hình');
    }
    const movie = await this.movieModel.findById(id).exec();
    if (!movie) {
      throw new NotFoundException(`Phim với ID ${id} không tồn tại`);
    }
    if (!force && movie.backdrop_url) {
      return {
        status: 'skipped' as const,
        backdrop_url: movie.backdrop_url,
        message: 'Phim đã có ảnh nền HD',
      };
    }

    const match = await this.tmdbService.searchMovieBackdrop({
      name: movie.name,
      originName: movie.origin_name,
      year: movie.year,
      type: movie.type,
    });

    movie.tmdb_backdrop_checked_at = new Date();
    if (match?.backdropUrl) {
      movie.backdrop_url = match.backdropUrl;
      await movie.save();
      await safeCacheDel(this.cacheManager, `movies:slug:${movie.slug}`);
      await bumpCacheVersion(this.cacheManager, 'movies');
      await bumpCacheVersion(this.cacheManager, 'sliders');
      return {
        status: 'updated' as const,
        backdrop_url: match.backdropUrl,
        message: 'Đã đồng bộ ảnh nền HD từ TMDB',
      };
    }

    await movie.save();
    return {
      status: 'not_found' as const,
      backdrop_url: movie.backdrop_url || null,
      message: 'Không tìm thấy ảnh nền phù hợp trên TMDB',
    };
  }

  async checkStreams(id: string, maxSamples = 6): Promise<MovieStreamCheckResult> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID phim không hợp lệ');
    }
    const movie = await this.movieModel
      .findById(id)
      .select('name slug episodes')
      .lean()
      .exec();
    if (!movie) {
      throw new NotFoundException(`Phim với ID ${id} không tồn tại`);
    }

    const limit = Math.min(12, Math.max(1, Number(maxSamples) || 6));
    const allEpisodes: Array<{
      serverName: string;
      episodeName: string;
      episodeSlug: string;
      url: string;
    }> = [];

    for (const server of movie.episodes || []) {
      for (const ep of server.server_data || []) {
        const url = ep.link_m3u8?.trim();
        if (url) {
          allEpisodes.push({
            serverName: server.server_name || 'Server',
            episodeName: ep.name || ep.slug || 'Tập',
            episodeSlug: ep.slug || '',
            url,
          });
        }
      }
    }

    // Pick evenly spaced sample episodes when movie has many episodes
    const sampled =
      allEpisodes.length <= limit
        ? allEpisodes
        : Array.from({ length: limit }, (_, idx) => {
            const pick = Math.round((idx * (allEpisodes.length - 1)) / Math.max(1, limit - 1));
            return allEpisodes[pick];
          });

    const probe = async (url: string): Promise<{ ok: boolean; status: number | null; latencyMs: number; error?: string }> => {
      if (!isSafeExternalHttpUrl(url)) {
        return { ok: false, status: null, latencyMs: 0, error: 'URL không hợp lệ hoặc bị chặn (SSRF)' };
      }
      const start = Date.now();
      let currentUrl = url;
      try {
        for (let redirects = 0; redirects < 3; redirects++) {
          let res = await fetch(currentUrl, {
            method: 'HEAD',
            redirect: 'manual',
            signal: AbortSignal.timeout(5000),
          });
          if (res.status === 405 || res.status === 403) {
            res = await fetch(currentUrl, {
              method: 'GET',
              headers: { Range: 'bytes=0-255' },
              redirect: 'manual',
              signal: AbortSignal.timeout(5000),
            });
          }
          if (res.status >= 300 && res.status < 400) {
            const location = res.headers.get('location');
            if (!location) {
              return { ok: false, status: res.status, latencyMs: Date.now() - start, error: 'Redirect thiếu Location' };
            }
            const nextUrl = new URL(location, currentUrl).toString();
            if (!isSafeExternalHttpUrl(nextUrl)) {
              return { ok: false, status: res.status, latencyMs: Date.now() - start, error: 'Redirect tới địa chỉ bị chặn' };
            }
            currentUrl = nextUrl;
            continue;
          }
          return {
            ok: res.ok,
            status: res.status,
            latencyMs: Date.now() - start,
            error: res.ok ? undefined : `HTTP ${res.status}`,
          };
        }
        return { ok: false, status: null, latencyMs: Date.now() - start, error: 'Quá nhiều lượt redirect' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi kết nối';
        return { ok: false, status: null, latencyMs: Date.now() - start, error: msg };
      }
    };

    const items: StreamCheckItemResult[] = await Promise.all(
      sampled.map(async (ep) => {
        const result = await probe(ep.url);
        return { ...ep, ...result };
      }),
    );

    const okCount = items.filter((item) => item.ok).length;
    return {
      movieId: String(movie._id),
      slug: movie.slug,
      name: movie.name,
      totalEpisodes: allEpisodes.length,
      checked: items.length,
      ok: okCount,
      broken: items.length - okCount,
      items,
    };
  }
}
