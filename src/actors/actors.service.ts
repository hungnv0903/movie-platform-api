import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Actor } from '../schemas/actor.schema.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { CreateActorDto } from './dto/create-actor.dto.js';
import { UpdateActorDto } from './dto/update-actor.dto.js';
import { TmdbService } from '../tmdb/tmdb.service.js';

@Injectable()
export class ActorsService {
  private readonly logger = new Logger(ActorsService.name);

  constructor(
    @InjectModel(Actor.name) private actorModel: Model<Actor>,
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
    private tmdbService: TmdbService,
  ) {}

  @Cron(CronExpression.EVERY_2_HOURS)
  async handleActorAvatarCron() {
    this.logger.log('Bắt đầu cronjob tự động quét và cào link ảnh diễn viên từ TMDB...');
    const result = await this.syncAllActorAvatars(50, false);
    this.logger.log(
      `Cronjob cào ảnh diễn viên hoàn tất: Đã kiểm tra ${result.totalChecked}, cập nhật thành công ${result.updated} ảnh từ TMDB.`,
    );
  }

  async create(dto: CreateActorDto) {
    const actor = new this.actorModel(dto);
    return actor.save();
  }

  async findAll(page: number = 1, limit: number = 20, isPublic?: boolean, keyword?: string) {
    const skip = (page - 1) * limit;
    const query: any = {};
    if (isPublic !== undefined) {
      query.is_public = isPublic;
    }
    if (keyword && keyword.trim()) {
      const regex = new RegExp(keyword.trim(), 'i');
      query.$or = [{ name: regex }, { slug: regex }, { nationality: regex }];
    }
    
    const [items, total] = await Promise.all([
      this.actorModel.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).exec(),
      this.actorModel.countDocuments(query).exec(),
    ]);

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findBySlug(slug: string) {
    const actor = await this.actorModel.findOne({ slug }).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return actor;
  }

  async findById(id: string) {
    const actor = await this.actorModel.findById(id).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return actor;
  }

  async update(id: string, dto: UpdateActorDto) {
    const actor = await this.actorModel.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return actor;
  }

  async remove(id: string) {
    const actor = await this.actorModel.findByIdAndDelete(id).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return { message: 'Xóa diễn viên thành công' };
  }

  async getMoviesByActor(actorId: string) {
    return this.movieModel
      .find({ actor_refs: new Types.ObjectId(actorId) } as any)
      .populate('category')
      .populate('country')
      .exec();
  }

  /**
   * Cào và cập nhật ảnh đại diện từ TMDB cho 1 diễn viên theo ID
   */
  async syncActorAvatar(actorId: string) {
    const actor = await this.actorModel.findById(actorId).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }

    const tmdbData = await this.tmdbService.searchPerson(actor.name);
    if (!tmdbData || !tmdbData.avatarUrl) {
      return {
        success: false,
        message: `Không tìm thấy ảnh của diễn viên "${actor.name}" trên TMDB`,
        actor,
      };
    }

    actor.avatar = tmdbData.avatarUrl;
    if ((!actor.bio || actor.bio.length < 20) && tmdbData.bio) {
      actor.bio = tmdbData.bio;
    }
    if (!actor.nationality && tmdbData.nationality) {
      actor.nationality = tmdbData.nationality;
    }
    if (tmdbData.birthday && !actor.birth_date) {
      actor.birth_date = tmdbData.birthday;
    }

    await actor.save();

    return {
      success: true,
      message: `Đã cập nhật ảnh TMDB cho diễn viên "${actor.name}"`,
      actor,
    };
  }

  /**
   * Cào và đồng bộ ảnh đại diện từ TMDB hàng loạt cho các diễn viên chưa có ảnh hoặc đang dùng placeholder
   */
  async syncAllActorAvatars(limit: number = 50, force: boolean = false) {
    const filter: any = force
      ? {}
      : {
          $or: [
            { avatar: { $exists: false } },
            { avatar: '' },
            { avatar: { $regex: 'ui-avatars\\.com' } },
          ],
        };

    const actors = await this.actorModel
      .find(filter)
      .limit(limit)
      .exec();

    let updated = 0;
    let skipped = 0;
    let failed = 0;

    for (const actor of actors) {
      try {
        const tmdbData = await this.tmdbService.searchPerson(actor.name);
        if (tmdbData?.avatarUrl) {
          actor.avatar = tmdbData.avatarUrl;
          if ((!actor.bio || actor.bio.length < 20) && tmdbData.bio) {
            actor.bio = tmdbData.bio;
          }
          if (!actor.nationality && tmdbData.nationality) {
            actor.nationality = tmdbData.nationality;
          }
          if (tmdbData.birthday && !actor.birth_date) {
            actor.birth_date = tmdbData.birthday;
          }
          await actor.save();
          updated++;
        } else {
          skipped++;
        }
      } catch {
        failed++;
      }
      // Nghỉ 100ms giữa các request để an toàn API
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    return {
      totalChecked: actors.length,
      updated,
      skipped,
      failed,
      message: `Đã hoàn tất đồng bộ TMDB: ${updated}/${actors.length} diễn viên đã được cập nhật ảnh đại diện.`,
    };
  }
}