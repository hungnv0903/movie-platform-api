import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Comment } from '../schemas/comment.schema.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';

@Injectable()
export class CommentsService {
  constructor(
    @InjectModel(Comment.name) private commentModel: Model<Comment>,
  ) {}

  // Lấy tất cả bình luận của 1 phim theo slug (chỉ lấy đã duyệt)
  async findByMovieSlug(movie_slug: string) {
    return this.commentModel
      .find({ movie_slug, is_approved: true })
      .populate('user_id', 'username avatar') // chỉ lấy username và avatar, ẩn password
      .sort({ createdAt: -1 })
      .exec();
  }

  // Tạo bình luận mới (user phải đăng nhập)
  async create(userId: string, dto: CreateCommentDto) {
    const newComment = new this.commentModel({
      movie_slug: dto.movie_slug,
      user_id: userId,
      content: dto.content,
      rating: dto.rating,
    });
    await newComment.save();

    return this.commentModel
      .findById(newComment._id)
      .populate('user_id', 'username avatar')
      .exec();
  }

  // Xóa bình luận (chỉ chủ sở hữu mới được xóa)
  async remove(commentId: string, userId: string) {
    const comment = await this.commentModel.findById(commentId);
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại');
    }
    if (comment.user_id.toString() !== userId) {
      throw new NotFoundException('Bạn không có quyền xóa bình luận này');
    }
    await this.commentModel.findByIdAndDelete(commentId);
    return { message: 'Xóa bình luận thành công' };
  }

  // Tính điểm trung bình của 1 phim
  async getAverageRating(movie_slug: string) {
    const result = await this.commentModel.aggregate([
      { $match: { movie_slug, is_approved: true, rating: { $exists: true } } },
      { $group: { _id: '$movie_slug', avgRating: { $avg: '$rating' }, totalRatings: { $sum: 1 } } },
    ]);
    if (!result.length) return { avgRating: 0, totalRatings: 0 };
    return {
      avgRating: Math.round(result[0].avgRating * 10) / 10,
      totalRatings: result[0].totalRatings,
    };
  }
}
