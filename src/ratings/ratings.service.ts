import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Rating } from '../schemas/rating.schema.js';
import { CreateRatingDto } from './dto/create-rating.dto.js';

@Injectable()
export class RatingsService {
  constructor(@InjectModel(Rating.name) private ratingModel: Model<Rating>) {}

  private toObjectId(id: string): Types.ObjectId {
    return new Types.ObjectId(id);
  }

  async create(userId: string, dto: CreateRatingDto) {
    const existing = await this.ratingModel.findOne({
      user_id: userId as any,
      movie_id: dto.movie_id as any,
    }).exec();
    if (existing) {
      throw new ConflictException('Bạn đã đánh giá phim này rồi');
    }

    const rating = new this.ratingModel({
      user_id: userId as any,
      movie_id: dto.movie_id as any,
      score: dto.score,
      content: dto.content,
    });
    return rating.save();
  }

  async update(userId: string, movieId: string, score: number, content?: string) {
    const rating = await this.ratingModel
      .findOneAndUpdate(
        { user_id: userId as any, movie_id: movieId as any },
        { score, content },
        { new: true }
      )
      .exec();
    
    if (!rating) {
      throw new NotFoundException('Không tìm thấy đánh giá');
    }
    return rating;
  }

  async findByMovie(movieId: string) {
    return this.ratingModel
      .find({ movie_id: movieId as any })
      .populate('user_id', 'username avatar')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findByUser(userId: string) {
    return this.ratingModel
      .find({ user_id: userId as any })
      .populate('movie_id', 'name slug poster_url')
      .sort({ createdAt: -1 })
      .exec();
  }

  async getAverageRating(movieId: string) {
    const result = await this.ratingModel.aggregate([
      { $match: { movie_id: movieId as any } },
      { $group: { _id: '$movie_id', avgRating: { $avg: '$score' }, totalRatings: { $sum: 1 } } },
    ]);
    if (!result.length) return { avgRating: 0, totalRatings: 0 };
    return {
      avgRating: Math.round(result[0].avgRating * 10) / 10,
      totalRatings: result[0].totalRatings,
    };
  }

  async getUserRating(userId: string, movieId: string) {
    return this.ratingModel.findOne({ 
      user_id: userId as any, 
      movie_id: movieId as any 
    }).exec();
  }

  async remove(userId: string, movieId: string) {
    return this.ratingModel.findOneAndDelete({ 
      user_id: userId as any, 
      movie_id: movieId as any 
    }).exec();
  }
}