import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Comment } from '../schemas/comment.schema.js';
import { Movie } from '../schemas/movie.schema.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { escapeRegex } from '../utils/regex.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class CommentsService {
  constructor(
    @InjectModel(Comment.name) private commentModel: Model<Comment>,
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  // Lấy tất cả bình luận cho Admin (phân trang, lọc theo phim, trạng thái, tìm kiếm)
  async findAll(options: {
    page?: number;
    limit?: number;
    movie_slug?: string;
    is_approved?: boolean;
    search?: string;
  }) {
    const { movie_slug, is_approved, search } = options;
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
    const query: any = {};
    if (movie_slug) {
      query.movie_slug = movie_slug;
    }
    if (is_approved !== undefined) {
      query.is_approved = is_approved;
    }
    if (search && search.trim()) {
      query.content = { $regex: escapeRegex(search.trim()), $options: 'i' };
    }

    const total = await this.commentModel.countDocuments(query);
    const items = await this.commentModel
      .find(query)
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

  // Lấy tất cả bình luận của 1 phim theo slug (chỉ lấy đã duyệt)
  async findByMovieSlug(movie_slug: string) {
    return this.commentModel
      .find({ movie_slug, is_approved: true })
      .populate('user_id', 'username avatar name')
      .sort({ createdAt: -1 })
      .exec();
  }

  // Tạo bình luận mới (user phải đăng nhập)
  async create(userId: string, dto: CreateCommentDto) {
    let movie_id = null;
    if (dto.movie_slug) {
      const movie = await this.movieModel.findOne({ slug: dto.movie_slug }).select('_id').lean().exec();
      if (movie) movie_id = (movie as any)._id;
    }

    let parent_comment_id: Types.ObjectId | null = null;
    if (dto.parent_comment_id) {
      if (!Types.ObjectId.isValid(dto.parent_comment_id)) {
        throw new BadRequestException('parent_comment_id không hợp lệ');
      }
      parent_comment_id = new Types.ObjectId(dto.parent_comment_id);
    }

    const newComment = new this.commentModel({
      movie_slug: dto.movie_slug,
      movie_id,
      user_id: userId,
      content: dto.content,
      rating: dto.rating,
      parent_comment_id,
      is_approved: true,
    });
    await newComment.save();

    const populated = await this.commentModel
      .findById(newComment._id)
      .populate('user_id', 'username avatar name')
      .populate('movie_id', 'name slug poster_url thumb_url')
      .exec();

    if (parent_comment_id && this.notificationsService) {
      const parent = await this.commentModel
        .findById(parent_comment_id)
        .select('user_id movie_slug')
        .lean()
        .exec();
      const parentOwnerId = parent?.user_id ? String(parent.user_id) : '';
      if (parentOwnerId && parentOwnerId !== String(userId)) {
        const replierName =
          (populated?.user_id as { name?: string; username?: string } | undefined)?.name ||
          (populated?.user_id as { username?: string } | undefined)?.username ||
          'Ai đó';
        const movieName =
          (populated?.movie_id as { name?: string } | undefined)?.name || dto.movie_slug;
        await this.notificationsService.createSafe({
          userId: parentOwnerId,
          type: 'comment_reply',
          title: `${replierName} đã trả lời bình luận của bạn`,
          message: `Trong phim "${movieName}": ${dto.content.slice(0, 120)}`,
          link: dto.movie_slug ? `/phim/${dto.movie_slug}` : undefined,
        });
      }
    }

    return populated;
  }

  // Thích / bỏ thích bình luận
  async toggleLike(commentId: string) {
    if (!Types.ObjectId.isValid(commentId)) {
      throw new BadRequestException('ID bình luận không hợp lệ');
    }
    const comment = await this.commentModel.findById(commentId);
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại');
    }
    comment.up_votes = (comment.up_votes || 0) + 1;
    await comment.save();
    return { success: true, up_votes: comment.up_votes };
  }

  // Cập nhật trạng thái duyệt / ẩn bình luận (Admin)
  async updateStatus(commentId: string, is_approved: boolean) {
    if (!Types.ObjectId.isValid(commentId)) {
      throw new BadRequestException('ID bình luận không hợp lệ');
    }
    const comment = await this.commentModel.findById(commentId);
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại');
    }
    comment.is_approved = is_approved;
    await comment.save();
    return comment;
  }

  // Xóa bình luận (Admin hoặc chủ sở hữu)
  async remove(commentId: string, userId: string, role?: string) {
    if (!Types.ObjectId.isValid(commentId)) {
      throw new BadRequestException('ID bình luận không hợp lệ');
    }
    const comment = await this.commentModel.findById(commentId);
    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại');
    }
    if (role !== 'admin' && comment.user_id.toString() !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa bình luận này');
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
