import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { WatchHistory } from '../schemas/watch-history.schema.js';
import { UpdateWatchHistoryDto } from './dto/update-watch-history.dto.js';

@Injectable()
export class WatchHistoryService {
  constructor(@InjectModel(WatchHistory.name) private watchHistoryModel: Model<WatchHistory>) {}

  private toObjectId(id: string): Types.ObjectId {
    return new Types.ObjectId(id);
  }

  async updateProgress(userId: string, dto: UpdateWatchHistoryDto) {
    const progressPercent = dto.total_duration > 0 
      ? Math.min(100, Math.round((dto.progress_seconds / dto.total_duration) * 100))
      : 0;

    const updateData = {
      user_id: this.toObjectId(userId),
      movie_id: this.toObjectId(dto.movie_id),
      episode_slug: dto.episode_slug,
      server_name: dto.server_name,
      progress_seconds: dto.progress_seconds,
      progress_percent: progressPercent,
      watched_at: new Date(),
      movie_slug: dto.movie_slug,
    };

    const result = await this.watchHistoryModel.findOneAndUpdate(
      { user_id: userId as any, movie_id: dto.movie_id as any, episode_slug: dto.episode_slug },
      updateData,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).exec();

    return result;
  }

  async getFilmProgress(userId: string, movieId: string) {
    return this.watchHistoryModel
      .find({ user_id: userId as any, movie_id: movieId as any })
      .sort({ watched_at: -1 })
      .exec();
  }

  async getRecentWatched(userId: string, limit: number = 20) {
    const histories = await this.watchHistoryModel
      .find({ user_id: userId as any })
      .sort({ watched_at: -1 })
      .limit(limit)
      .populate('movie_id', 'name slug poster_url thumb_url episode_current episode_total')
      .exec();

    // Group by movie to get latest episode for each
    const movieMap = new Map();
    for (const history of histories as any[]) {
      const movieId = history.movie_id?._id?.toString() || history.movie_id?.toString();
      if (!movieMap.has(movieId)) {
        movieMap.set(movieId, {
          movie: history.movie_id,
          latest_episode: history.episode_slug,
          progress_seconds: history.progress_seconds,
          progress_percent: history.progress_percent,
          watched_at: history.watched_at,
        });
      }
    }

    return Array.from(movieMap.values());
  }

  async remove(userId: string, movieId: string, episodeSlug?: string) {
    const query: any = { user_id: userId as any, movie_id: movieId as any };
    if (episodeSlug) {
      query.episode_slug = episodeSlug;
    }
    return this.watchHistoryModel.deleteMany(query).exec();
  }
}