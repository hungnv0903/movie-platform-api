import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Movie } from '../schemas/movie.schema.js';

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
      status = 'completed',
      year,
      sort = '-createdAt',
      keyword,
    } = options;

    const skip = (page - 1) * limit;
    const query: any = { status };

    if (category) {
      query.category = category;
    }

    if (country) {
      query.country = country;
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
    return this.movieModel
      .findOne({ slug })
      .populate('category')
      .populate('country')
      .populate('actor_refs')
      .exec();
  }

  async search(keyword: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    const query = { name: { $regex: keyword, $options: 'i' }, status: 'completed' };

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