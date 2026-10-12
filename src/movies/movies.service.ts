import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Movie } from '../schemas/movie.schema.js';
import { CreateMovieDto } from './dto/create-movie.dto.js';
import { UpdateMovieDto } from './dto/update-movie.dto.js';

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
  is_public?: boolean;
}

@Injectable()
export class MoviesService {
  constructor(@InjectModel(Movie.name) private movieModel: Model<Movie>) {}

  async findAll(options: MovieFilterOptions = {}) {
    const {
      page = 1,
      limit = 24,
      category,
      country,
      type,
      status,
      year,
      sort = '-createdAt',
      keyword,
      actor,
      is_public,
    } = options;

    const skip = (page - 1) * limit;
    const query: any = {};

    if (status && status !== 'all') {
      query.status = status;
    }

    if (is_public !== undefined) {
      query.is_public = is_public;
    }

    if (category) {
      if (Types.ObjectId.isValid(category)) {
        query.category = new Types.ObjectId(category);
      } else {
        query.category = category;
      }
    }

    if (country) {
      if (Types.ObjectId.isValid(country)) {
        query.country = new Types.ObjectId(country);
      } else {
        query.country = country;
      }
    }

    if (type) {
      query.type = type;
    }

    if (year) {
      query.year = year;
    }

    if (keyword) {
      query.name = { $regex: keyword, $options: 'i' };
    }

    if (actor && actor.trim()) {
      const trimmedActor = actor.trim();
      if (Types.ObjectId.isValid(trimmedActor)) {
        const actorObjId = new Types.ObjectId(trimmedActor);
        query.$or = query.$or || [];
        query.$or.push(
          { actor_refs: actorObjId },
          { actor: { $regex: trimmedActor, $options: 'i' } }
        );
      } else {
        query.actor = { $regex: trimmedActor, $options: 'i' };
      }
    }

    // Parse sort parameter (e.g., '-createdAt', 'year', '-view', 'name')
    const sortOptions: any = {};
    if (sort.startsWith('-')) {
      sortOptions[sort.substring(1)] = -1;
    } else {
      sortOptions[sort] = 1;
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

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findBySlug(slug: string) {
    const movie = await this.movieModel
      .findOne({ slug })
      .populate('category')
      .populate('country')
      .populate('actor_refs')
      .exec();
    if (!movie) throw new NotFoundException(`Phim với slug ${slug} không tồn tại`);
    return movie;
  }

  async findById(id: string) {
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
    return movie.save();
  }

  async update(id: string, dto: UpdateMovieDto) {
    const movie = await this.movieModel.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!movie) throw new NotFoundException(`Phim với ID ${id} không tồn tại`);
    return movie;
  }

  async remove(id: string) {
    const movie = await this.movieModel.findByIdAndDelete(id).exec();
    if (!movie) throw new NotFoundException(`Phim với ID ${id} không tồn tại`);
    return { success: true, message: 'Đã xóa phim thành công' };
  }

  async search(keyword: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    const query = { name: { $regex: keyword, $options: 'i' } };

    const [items, total] = await Promise.all([
      this.movieModel
        .find(query)
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .populate('category')
        .populate('country')
        .exec(),
      this.movieModel.countDocuments(query).exec(),
    ]);

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getMovieTypes() {
    return this.movieModel.distinct('type').exec();
  }

  async getMovieYears() {
    const years = await this.movieModel.distinct('year').exec();
    return years.filter(y => y).sort((a, b) => b - a);
  }
}
