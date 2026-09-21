import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { FilmReport } from '../schemas/film-report.schema.js';
import { CreateFilmReportDto } from './dto/create-film-report.dto.js';

@Injectable()
export class FilmReportsService {
  constructor(@InjectModel(FilmReport.name) private filmReportModel: Model<FilmReport>) {}

  private toObjectId(id: string): Types.ObjectId {
    return new Types.ObjectId(id);
  }

  async create(userId: string | undefined, dto: CreateFilmReportDto) {
    const report = new this.filmReportModel({
      user_id: userId as any,
      movie_id: dto.movie_id as any,
      episode_slug: dto.episode_slug,
      issue_type: dto.issue_type,
      description: dto.description,
      movie_slug: dto.movie_slug,
      status: 'pending',
    });
    return report.save();
  }

  async findAll(status?: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    const query = status ? { status } : {};

    const [items, total] = await Promise.all([
      this.filmReportModel
        .find(query as any)
        .populate('user_id', 'username email')
        .populate('movie_id', 'name slug poster_url')
        .skip(skip)
        .limit(limit)
        .sort({ createdAt: -1 })
        .exec(),
      this.filmReportModel.countDocuments(query as any).exec(),
    ]);

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findByMovie(movieId: string) {
    return this.filmReportModel
      .find({ movie_id: movieId as any })
      .populate('user_id', 'username')
      .sort({ createdAt: -1 })
      .exec();
  }

  async updateStatus(id: string, status: 'pending' | 'resolved' | 'ignored') {
    const report = await this.filmReportModel.findByIdAndUpdate(id, { status }, { new: true }).exec();
    if (!report) {
      throw new NotFoundException('Không tìm thấy báo cáo');
    }
    return report;
  }

  async remove(id: string, userId?: string) {
    const query: any = { _id: id as any };
    if (userId) {
      query.user_id = userId as any;
    }
    const report = await this.filmReportModel.findOneAndDelete(query).exec();
    if (!report) {
      throw new NotFoundException('Không tìm thấy báo cáo hoặc bạn không có quyền xóa');
    }
    return { message: 'Xóa báo cáo thành công' };
  }
}