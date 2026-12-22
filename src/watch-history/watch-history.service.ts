import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { WatchHistory } from '../schemas/watch-history.schema.js';
import { Movie } from '../schemas/movie.schema.js';
import { UpdateWatchHistoryDto } from './dto/update-watch-history.dto.js';

@Injectable()
export class WatchHistoryService {
  constructor(
    @InjectModel(WatchHistory.name) private watchHistoryModel: Model<WatchHistory>,
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
  ) {}

  private toObjectId(id: string): Types.ObjectId {
    return new Types.ObjectId(id);
  }

  async updateProgress(userId: string, dto: UpdateWatchHistoryDto) {
    let movieObjectId: Types.ObjectId;
    let movieSlug = dto.movie_slug;

    if (Types.ObjectId.isValid(dto.movie_id)) {
      movieObjectId = this.toObjectId(dto.movie_id);
    } else {
      // Look up movie by slug if movie_id is not a valid ObjectId
      const movie = await this.movieModel.findOne({ slug: dto.movie_id }).select('_id slug').exec();
      if (movie) {
        movieObjectId = movie._id as Types.ObjectId;
        movieSlug = movie.slug;
      } else {
        throw new NotFoundException('Không tìm thấy phim');
      }
    }

    const progressPercent = dto.total_duration > 0 
      ? Math.min(100, Math.round((dto.progress_seconds / dto.total_duration) * 100))
      : 0;

    const updateData = {
      user_id: this.toObjectId(userId),
      movie_id: movieObjectId,
      episode_slug: dto.episode_slug,
      server_name: dto.server_name,
      progress_seconds: dto.progress_seconds,
      progress_percent: progressPercent,
      watched_at: new Date(),
      movie_slug: movieSlug,
    };

    const result = await this.watchHistoryModel.findOneAndUpdate(
      { user_id: userId as any, movie_id: movieObjectId as any, episode_slug: dto.episode_slug },
      updateData,
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    ).exec();

    return result;
  }

  async getFilmProgress(userId: string, movieIdOrSlug: string) {
    if (!Types.ObjectId.isValid(userId)) {
      return [];
    }
    let queryMovieId: Types.ObjectId | null = null;
    if (Types.ObjectId.isValid(movieIdOrSlug)) {
      queryMovieId = this.toObjectId(movieIdOrSlug);
    } else {
      const movie = await this.movieModel.findOne({ slug: movieIdOrSlug }).select('_id').exec();
      if (movie) {
        queryMovieId = movie._id as Types.ObjectId;
      }
    }

    if (!queryMovieId) {
      return [];
    }

    return this.watchHistoryModel
      .find({ user_id: this.toObjectId(userId) as any, movie_id: queryMovieId as any })
      .sort({ watched_at: -1 })
      .exec();
  }

  async getRecentWatched(userId: string, limit: number = 20) {
    if (!Types.ObjectId.isValid(userId)) {
      return [];
    }
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    const userObjId = this.toObjectId(userId);

    const grouped = await this.watchHistoryModel.aggregate([
      { $match: { user_id: userObjId } },
      { $sort: { watched_at: -1 } },
      {
        $group: {
          _id: '$movie_id',
          movie_slug: { $first: '$movie_slug' },
          latest_episode: { $first: '$episode_slug' },
          server_name: { $first: '$server_name' },
          progress_seconds: { $first: '$progress_seconds' },
          progress_percent: { $first: '$progress_percent' },
          total_duration: { $first: '$total_duration' },
          watched_at: { $first: '$watched_at' },
        },
      },
      { $sort: { watched_at: -1 } },
      { $limit: safeLimit },
      {
        $lookup: {
          from: 'movies',
          localField: '_id',
          foreignField: '_id',
          pipeline: [
            {
              $project: {
                name: 1,
                slug: 1,
                origin_name: 1,
                poster_url: 1,
                thumb_url: 1,
                episode_current: 1,
                episode_total: 1,
              },
            },
          ],
          as: 'movie_doc',
        },
      },
      {
        $unwind: {
          path: '$movie_doc',
          preserveNullAndEmptyArrays: true,
        },
      },
    ]);

    return grouped.map((entry: any) => ({
      movie: entry.movie_doc || entry._id,
      movie_slug: entry.movie_slug || entry.movie_doc?.slug,
      latest_episode: entry.latest_episode,
      server_name: entry.server_name,
      progress_seconds: entry.progress_seconds,
      progress_percent: entry.progress_percent,
      ...(entry.total_duration !== undefined && entry.total_duration !== null
        ? { total_duration: entry.total_duration }
        : {}),
      watched_at: entry.watched_at,
    }));
  }

  async remove(userId: string, movieIdOrSlug: string, episodeSlug?: string) {
    if (movieIdOrSlug === 'all') {
      return this.watchHistoryModel.deleteMany({ user_id: userId as any }).exec();
    }

    const query: any = { user_id: userId as any };
    if (Types.ObjectId.isValid(movieIdOrSlug)) {
      query.movie_id = new Types.ObjectId(movieIdOrSlug);
    } else {
      const movie = await this.movieModel.findOne({ slug: movieIdOrSlug }).select('_id').exec();
      if (movie) {
        query.movie_id = movie._id;
      } else {
        query.movie_slug = movieIdOrSlug;
      }
    }

    if (episodeSlug) {
      query.episode_slug = episodeSlug;
    }
    return this.watchHistoryModel.deleteMany(query).exec();
  }
}