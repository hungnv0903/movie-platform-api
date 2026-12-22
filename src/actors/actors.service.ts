import { Injectable, NotFoundException, BadRequestException, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Actor } from '../schemas/actor.schema.js';
import { Movie } from '../schemas/movie.schema.js';
import { CreateActorDto } from './dto/create-actor.dto.js';
import { UpdateActorDto } from './dto/update-actor.dto.js';
import { TmdbService } from '../tmdb/tmdb.service.js';
import { escapeRegex } from '../utils/regex.js';
import {
  safeCacheGet,
  safeCacheSet,
  safeCacheDel,
  getCacheVersion,
  bumpCacheVersion,
} from '../utils/cache.js';

const ACTORS_CACHE_TTL_SECONDS = 300;
const TMDB_RECHECK_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class ActorsService {
  private readonly logger = new Logger(ActorsService.name);

  constructor(
    @InjectModel(Actor.name) private actorModel: Model<Actor>,
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
    private tmdbService: TmdbService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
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
    const saved = await actor.save();
    await bumpCacheVersion(this.cacheManager, 'actors');
    return saved;
  }

  async findAll(page: number = 1, limit: number = 20, isPublic?: boolean, keyword?: string) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const skip = (safePage - 1) * safeLimit;

    const version = await getCacheVersion(this.cacheManager, 'actors');
    const cacheKey = `actors:list:v${version}:${JSON.stringify({
      page: safePage,
      limit: safeLimit,
      isPublic,
      keyword,
    })}`;
    const cached = await safeCacheGet(this.cacheManager, cacheKey);
    if (cached) return cached;

    const query: any = {};
    if (isPublic !== undefined) {
      query.is_public = isPublic;
    }
    if (keyword && keyword.trim()) {
      const regex = new RegExp(escapeRegex(keyword.trim()), 'i');
      query.$or = [{ name: regex }, { slug: regex }, { nationality: regex }];
    }

    const [items, total] = await Promise.all([
      this.actorModel.find(query).skip(skip).limit(safeLimit).sort({ createdAt: -1 }).exec(),
      this.actorModel.countDocuments(query).exec(),
    ]);

    const result = {
      items,
      total,
      page: safePage,
      totalPages: Math.ceil(total / safeLimit),
    };
    await safeCacheSet(this.cacheManager, cacheKey, result, ACTORS_CACHE_TTL_SECONDS);
    return result;
  }

  async findBySlug(slug: string) {
    const cacheKey = `actors:slug:${slug}`;
    const cached = await safeCacheGet(this.cacheManager, cacheKey);
    if (cached) return cached;

    const actor = await this.actorModel.findOne({ slug }).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    await safeCacheSet(this.cacheManager, cacheKey, actor, ACTORS_CACHE_TTL_SECONDS);
    return actor;
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID diễn viên không hợp lệ');
    }
    const actor = await this.actorModel.findById(id).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return actor;
  }

  async update(id: string, dto: UpdateActorDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID diễn viên không hợp lệ');
    }
    const actor = await this.actorModel.findByIdAndUpdate(id, dto, { returnDocument: 'after' }).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    if (actor.slug) await safeCacheDel(this.cacheManager, `actors:slug:${actor.slug}`);
    await bumpCacheVersion(this.cacheManager, 'actors');
    return actor;
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID diễn viên không hợp lệ');
    }
    const actor = await this.actorModel.findByIdAndDelete(id).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    if (actor.slug) await safeCacheDel(this.cacheManager, `actors:slug:${actor.slug}`);
    await bumpCacheVersion(this.cacheManager, 'actors');
    return { message: 'Xóa diễn viên thành công' };
  }

  async getMoviesByActor(actorId: string) {
    if (!Types.ObjectId.isValid(actorId)) {
      throw new BadRequestException('ID diễn viên không hợp lệ');
    }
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
    if (!Types.ObjectId.isValid(actorId)) {
      throw new BadRequestException('ID diễn viên không hợp lệ');
    }
    const actor = await this.actorModel.findById(actorId).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }

    const tmdbData = await this.tmdbService.searchPerson(actor.name);
    actor.tmdb_checked_at = new Date();
    if (!tmdbData || !tmdbData.avatarUrl) {
      await actor.save();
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
    if (actor.slug) await safeCacheDel(this.cacheManager, `actors:slug:${actor.slug}`);
    await bumpCacheVersion(this.cacheManager, 'actors');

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
    const sevenDaysAgo = new Date(Date.now() - TMDB_RECHECK_INTERVAL_MS);
    const filter: any = force
      ? {}
      : {
          $and: [
            {
              $or: [
                { avatar: { $exists: false } },
                { avatar: '' },
                { avatar: { $regex: 'ui-avatars\\.com' } },
              ],
            },
            {
              $or: [
                { tmdb_checked_at: { $exists: false } },
                { tmdb_checked_at: null },
                { tmdb_checked_at: { $lt: sevenDaysAgo } },
              ],
            },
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
        actor.tmdb_checked_at = new Date();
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
          if (actor.slug) await safeCacheDel(this.cacheManager, `actors:slug:${actor.slug}`);
          updated++;
        } else {
          await actor.save();
          skipped++;
        }
      } catch {
        failed++;
      }
      // Nghỉ 100ms giữa các request để an toàn API
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    if (updated > 0) {
      await bumpCacheVersion(this.cacheManager, 'actors');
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