import { Injectable, NotFoundException, BadRequestException, Optional } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { FilmReport } from '../schemas/film-report.schema.js';
import { Movie } from '../schemas/movie.schema.js';
import { CreateFilmReportDto } from './dto/create-film-report.dto.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class FilmReportsService {
  constructor(
    @InjectModel(FilmReport.name) private filmReportModel: Model<FilmReport>,
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {}

  private async resolveMovieObjectId(idOrSlug: string): Promise<Types.ObjectId | null> {
    if (!idOrSlug) return null;
    if (Types.ObjectId.isValid(idOrSlug)) {
      return new Types.ObjectId(idOrSlug);
    }
    const movie = await this.movieModel.findOne({ slug: idOrSlug }).select('_id slug').lean().exec();
    if (movie) return new Types.ObjectId((movie as any)._id);
    return null;
  }

  async create(userId: string | undefined, dto: CreateFilmReportDto) {
    let movieObjectId = await this.resolveMovieObjectId(dto.movie_id || dto.movie_slug || '');
    if (!movieObjectId && dto.movie_slug) {
      movieObjectId = await this.resolveMovieObjectId(dto.movie_slug);
    }
    if (!movieObjectId) {
      throw new NotFoundException('Không tìm thấy phim');
    }
    const userObjectId = userId && Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : undefined;

    const report = new this.filmReportModel({
      user_id: userObjectId,
      movie_id: movieObjectId,
      episode_slug: dto.episode_slug,
      issue_type: dto.issue_type,
      description: dto.description,
      movie_slug: dto.movie_slug,
      status: 'pending',
    });
    return report.save();
  }

  async findAll(status?: string, page: number = 1, limit: number = 20) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (safePage - 1) * safeLimit;
    const query = status ? { status } : {};

    const [items, total] = await Promise.all([
      this.filmReportModel
        .find(query as any)
        .populate('user_id', 'username email')
        .populate('movie_id', 'name slug poster_url')
        .skip(skip)
        .limit(safeLimit)
        .sort({ createdAt: -1 })
        .exec(),
      this.filmReportModel.countDocuments(query as any).exec(),
    ]);

    return {
      items,
      total,
      page: safePage,
      totalPages: Math.ceil(total / safeLimit),
    };
  }

  async findByMovie(movieId: string) {
    const movieObjectId = await this.resolveMovieObjectId(movieId);
    if (!movieObjectId) return [];

    return this.filmReportModel
      .find({ movie_id: movieObjectId as any })
      .populate('user_id', 'username')
      .sort({ createdAt: -1 })
      .exec();
  }

  async updateStatus(id: string, status: 'pending' | 'resolved' | 'ignored') {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID báo cáo không hợp lệ');
    }
    const report = await this.filmReportModel
      .findByIdAndUpdate(id, { status }, { returnDocument: 'after', runValidators: true })
      .exec();
    if (!report) {
      throw new NotFoundException('Không tìm thấy báo cáo');
    }
    if (
      this.notificationsService &&
      report.user_id &&
      (status === 'resolved' || status === 'ignored')
    ) {
      const label = status === 'resolved' ? 'đã được xử lý' : 'đã được xem xét và đóng';
      await this.notificationsService.createSafe({
        userId: String(report.user_id),
        type: 'report_update',
        title: `Báo lỗi tập phim ${label}`,
        message: `Cảm ơn bạn đã báo lỗi (${report.episode_slug || 'tập phim'}). Trạng thái hiện tại: ${status === 'resolved' ? 'Đã khắc phục' : 'Đã đóng'}.`,
        link: report.movie_slug ? `/phim/${report.movie_slug}` : undefined,
      });
    }
    return report;
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID báo cáo không hợp lệ');
    }
    const report = await this.filmReportModel.findByIdAndDelete(id).exec();
    if (!report) {
      throw new NotFoundException('Không tìm thấy báo cáo');
    }
    return { message: 'Xóa báo cáo thành công' };
  }
}