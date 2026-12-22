import { Injectable, NotFoundException, BadRequestException, Inject, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Movie } from '../schemas/movie.schema.js';
import { Category } from '../schemas/category.schema.js';
import { Country } from '../schemas/country.schema.js';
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

@Injectable()
export class MoviesService {
  constructor(
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
    @InjectModel(Category.name) private categoryModel: Model<Category>,
    @InjectModel(Country.name) private countryModel: Model<Country>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    @Optional() private readonly tmdbService?: TmdbService,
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
        query.category = new Types.ObjectId(category);
      } else {
        const cat = await this.categoryModel.findOne({ slug: category }).select('_id').lean();
        if (cat) {
          query.category = cat._id;
        } else {
          query.category = new Types.ObjectId(); // Non-matching fallback
        }
      }
    }

    if (country) {
      if (Types.ObjectId.isValid(country)) {
        query.country = new Types.ObjectId(country);
      } else {
        const ctry = await this.countryModel.findOne({ slug: country }).select('_id').lean();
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
      .select('slug view')
      .exec();
    if (!movie) throw new NotFoundException(`Phim với slug ${slug} không tồn tại`);
    return { slug: movie.slug, view: movie.view };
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
}
