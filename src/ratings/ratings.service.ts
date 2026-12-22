import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Rating } from '../schemas/rating.schema.js';
import { Movie } from '../schemas/movie.schema.js';
import { CreateRatingDto } from './dto/create-rating.dto.js';

@Injectable()
export class RatingsService {
  constructor(
    @InjectModel(Rating.name) private ratingModel: Model<Rating>,
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
  ) {}

  private async resolveMovieObjectId(idOrSlug: string): Promise<Types.ObjectId | null> {
    if (!idOrSlug) return null;
    if (Types.ObjectId.isValid(idOrSlug)) {
      return new Types.ObjectId(idOrSlug);
    }
    const movie = await this.movieModel.findOne({ slug: idOrSlug }).select('_id').lean().exec();
    if (movie) return new Types.ObjectId((movie as any)._id);
    return null;
  }

  async create(userId: string, dto: CreateRatingDto) {
    const movieObjectId = await this.resolveMovieObjectId(dto.movie_id);
    if (!movieObjectId) {
      throw new NotFoundException('Không tìm thấy bộ phim để đánh giá');
    }

    const userObjectId = new Types.ObjectId(userId);

    const existing: any = await this.ratingModel.findOne({
      user_id: userObjectId as any,
      movie_id: movieObjectId as any,
    } as any).exec();

    if (existing) {
      // If already rated, update score and content
      existing.score = dto.score;
      if (dto.content !== undefined) existing.content = dto.content;
      return existing.save();
    }

    const rating = new this.ratingModel({
      user_id: userObjectId as any,
      movie_id: movieObjectId as any,
      score: dto.score,
      content: dto.content,
    });
    return rating.save();
  }

  async update(userId: string, movieId: string, score: number, content?: string) {
    const movieObjectId = await this.resolveMovieObjectId(movieId);
    if (!movieObjectId) throw new NotFoundException('Không tìm thấy phim');
    const userObjectId = new Types.ObjectId(userId);

    const updateFields: { score: number; content?: string } = { score };
    if (content !== undefined) {
      updateFields.content = content;
    }

    const rating = await this.ratingModel
      .findOneAndUpdate(
        { user_id: userObjectId as any, movie_id: movieObjectId as any } as any,
        { $set: updateFields },
        { returnDocument: 'after', upsert: true, runValidators: true },
      )
      .exec();

    return rating;
  }

  async findByMovie(movieId: string) {
    const movieObjectId = await this.resolveMovieObjectId(movieId);
    if (!movieObjectId) return [];

    return this.ratingModel
      .find({ movie_id: movieObjectId as any } as any)
      .populate('user_id', 'username avatar name')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findByUser(userId: string) {
    const userObjectId = new Types.ObjectId(userId);
    return this.ratingModel
      .find({ user_id: userObjectId as any } as any)
      .populate('movie_id', 'name slug poster_url')
      .sort({ createdAt: -1 })
      .exec();
  }

  async getAverageRating(movieId: string) {
    const movieObjectId = await this.resolveMovieObjectId(movieId);
    if (!movieObjectId) return { avgRating: 0, totalRatings: 0 };

    const result = await this.ratingModel.aggregate([
      { $match: { movie_id: movieObjectId } },
      { $group: { _id: '$movie_id', avgRating: { $avg: '$score' }, totalRatings: { $sum: 1 } } },
    ]);
    if (!result.length) return { avgRating: 0, totalRatings: 0 };
    return {
      avgRating: Math.round(result[0].avgRating * 10) / 10,
      totalRatings: result[0].totalRatings,
    };
  }

  async getUserRating(userId: string, movieId: string) {
    const movieObjectId = await this.resolveMovieObjectId(movieId);
    if (!movieObjectId) return null;
    const userObjectId = new Types.ObjectId(userId);

    return this.ratingModel.findOne({ 
      user_id: userObjectId as any, 
      movie_id: movieObjectId as any, 
    } as any).exec();
  }

  async remove(userId: string, movieId: string) {
    const movieObjectId = await this.resolveMovieObjectId(movieId);
    if (!movieObjectId) return null;
    const userObjectId = new Types.ObjectId(userId);

    return this.ratingModel.findOneAndDelete({ 
      user_id: userObjectId as any, 
      movie_id: movieObjectId as any, 
    } as any).exec();
  }

  // Admin findAll ratings
  async findAll(options: { page?: number; limit?: number }) {
    const { page = 1, limit = 20 } = options;
    const total = await this.ratingModel.countDocuments();
    const items = await this.ratingModel
      .find()
      .populate('user_id', 'username avatar name email')
      .populate('movie_id', 'name slug poster_url thumb_url')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec();

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // Admin remove rating by id
  async removeById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID đánh giá không hợp lệ');
    }
    const rating = await this.ratingModel.findByIdAndDelete(id).exec();
    if (!rating) {
      throw new NotFoundException('Không tìm thấy đánh giá');
    }
    return { message: 'Xóa đánh giá thành công' };
  }
}