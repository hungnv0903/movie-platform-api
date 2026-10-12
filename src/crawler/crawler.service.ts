import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model } from 'mongoose';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { Actor } from '../schemas/actor.schema.js';
import { CrawlerHistory } from '../schemas/crawler-history.schema.js';
import { CrawlerHistoryService } from '../crawler-history/crawler-history.service.js';
import { Category } from '../schemas/category.schema.js';
import { Country } from '../schemas/country.schema.js';
import { TmdbService } from '../tmdb/tmdb.service.js';
import { slugify } from '../utils/slugify.js';
import axios from 'axios';

interface PhimApiListItem {
  slug?: string;
}

interface PhimApiTaxonomyItem {
  name: string;
  slug: string;
  description?: string;
}

export interface SyncMovieResult {
  slug: string;
  synced: boolean;
  message?: string;
}

export interface SyncRecentMoviesResult {
  message: string;
  page: number;
  total: number;
  synced: number;
  failed: number;
  results: SyncMovieResult[];
}

export interface SyncTaxonomyResult {
  message: string;
  categories: { synced: number; failed: number };
  countries: { synced: number; failed: number };
}

const CONCURRENCY_LIMIT = 5;
const RETRY_COUNT = 3;
const RETRY_DELAY_MS = 1000;
const MOVIE_DETAIL_TTL_SECONDS = 600; // 10 minutes
const RECENT_MOVIES_CACHE_TTL_SECONDS = 600; // 10 minutes

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable()
export class CrawlerService {
  private readonly logger = new Logger(CrawlerService.name);
  private startupSyncTriggered = false;

  constructor(
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
    @InjectModel(Actor.name) private actorModel: Model<Actor>,
    @InjectModel(Category.name) private categoryModel: Model<Category>,
    @InjectModel(Country.name) private countryModel: Model<Country>,
    private configService: ConfigService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private crawlerHistoryService: CrawlerHistoryService,
    private tmdbService: TmdbService,
  ) {}

  @Cron(CronExpression.EVERY_30_MINUTES)
  async handleCron() {
    const start = Date.now();
    this.logger.log('Running Movie Crawler Cronjob...');
    try {
      const result = await this.syncRecentMovies();
      const duration = Date.now() - start;
      this.logger.log(
        `Crawler Cronjob completed in ${duration}ms — synced: ${result.synced}, failed: ${result.failed}`,
      );
      await this.crawlerHistoryService.create({
        task_type: 'recent_movies',
        synced: result.synced,
        failed: result.failed,
        total: result.total,
        page: result.page,
        duration_ms: duration,
        message: result.message,
        is_success: result.failed === 0,
      });
    } catch (error) {
      const duration = Date.now() - start;
      const msg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Crawler Cronjob failed after ${duration}ms: ${msg}`);
    }
  }

  @Cron(CronExpression.EVERY_WEEK)
  async handleTaxonomyCron() {
    const start = Date.now();
    this.logger.log('Running Taxonomy Sync Cronjob...');
    try {
      const result = await this.syncTaxonomies();
      const duration = Date.now() - start;
      this.logger.log(
        `Taxonomy Cronjob completed in ${duration}ms — categories synced: ${result.categories.synced}, countries synced: ${result.countries.synced}`,
      );
      await this.crawlerHistoryService.create({
        task_type: 'taxonomies',
        synced: result.categories.synced + result.countries.synced,
        failed: result.categories.failed + result.countries.failed,
        duration_ms: duration,
        message: result.message,
        is_success: result.categories.failed === 0 && result.countries.failed === 0,
      });
    } catch (error) {
      const duration = Date.now() - start;
      const msg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Taxonomy Cronjob failed after ${duration}ms: ${msg}`);
    }
  }

  async syncRecentMovies(page: number = 1, force = false): Promise<SyncRecentMoviesResult> {
    const cacheKey = `crawler:recent:movies:${page}`;
    if (!force) {
      const cached = await this.cacheManager.get<SyncRecentMoviesResult>(cacheKey);
      if (cached) {
        this.logger.debug(`Cache HIT for ${cacheKey}`);
        return cached;
      }
    }

    const startTime = Date.now();
    try {
      const response = await this.retryRequest(
        () => axios.get(this.getPhimApiUrl(`/danh-sach/phim-moi-cap-nhat?page=${page}`)),
      );
      const items = response.data?.items as PhimApiListItem[] | undefined;
      const results: SyncMovieResult[] = [];

      if (items && Array.isArray(items)) {
        const batchedResults = await this.concurrentBatch(
          items.filter((item) => item.slug),
          (item) => this.syncMovieDetail(item.slug!),
          CONCURRENCY_LIMIT,
        );
        results.push(...batchedResults);
      }

      const syncResult: SyncRecentMoviesResult = {
        message: 'Đồng bộ phim mới hoàn tất',
        page,
        total: results.length,
        synced: results.filter((r) => r.synced).length,
        failed: results.filter((r) => !r.synced).length,
        results,
      };

      await this.cacheManager.set(cacheKey, syncResult, RECENT_MOVIES_CACHE_TTL_SECONDS);
      this.logger.debug(`Cache SET for ${cacheKey} (ttl: ${RECENT_MOVIES_CACHE_TTL_SECONDS}s)`);

      this.logger.log(`syncRecentMovies completed in ${Date.now() - startTime}ms — total: ${results.length}`);
      return syncResult;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Error fetching new movies: ${msg}`);
      return {
        message: 'Không thể lấy danh sách phim mới',
        page,
        total: 0,
        synced: 0,
        failed: 0,
        results: [],
      };
    }
  }

  async syncMovieDetail(slug: string): Promise<SyncMovieResult> {
    const cacheKey = `crawler:movie:${slug}`;
    const cached = await this.cacheManager.get<SyncMovieResult>(cacheKey);
    if (cached) {
      this.logger.debug(`Movie detail cache HIT for ${slug}`);
      return cached;
    }

    try {
      const response = await this.retryRequest(
        () => axios.get(this.getPhimApiUrl(`/phim/${slug}`)),
      );
      const data = response.data;

      if (data && data.status) {
        const movieData = data.movie;

        const catIds: any[] = [];
        for (const cat of (movieData.category || []) as PhimApiTaxonomyItem[]) {
          const category = await this.categoryModel.findOneAndUpdate(
            { slug: cat.slug },
            { name: cat.name, slug: cat.slug },
            { upsert: true, new: true },
          );
          catIds.push(category._id);
        }

        const countIds: any[] = [];
        for (const cnt of (movieData.country || []) as PhimApiTaxonomyItem[]) {
          const country = await this.countryModel.findOneAndUpdate(
            { slug: cnt.slug },
            { name: cnt.name, slug: cnt.slug },
            { upsert: true, new: true },
          );
          countIds.push(country._id);
        }

        // Đồng bộ danh sách diễn viên và cào ảnh từ TMDB
        const actorRefIds: any[] = [];
        if (Array.isArray(movieData.actor) && movieData.actor.length > 0) {
          for (const rawName of movieData.actor) {
            const cleanName = typeof rawName === 'string' ? rawName.trim() : '';
            if (!cleanName || cleanName === 'Đang cập nhật' || cleanName.length < 2) continue;
            try {
              const actorDoc = await this.syncOrCreateActorWithAvatar(cleanName);
              if (actorDoc) {
                actorRefIds.push(actorDoc._id);
              }
            } catch (actorErr) {
              this.logger.warn(`Lỗi đồng bộ diễn viên "${cleanName}": ${actorErr}`);
            }
          }
        }

        await this.movieModel.findOneAndUpdate(
          { slug: movieData.slug },
          {
            name: movieData.name,
            slug: movieData.slug,
            origin_name: movieData.origin_name,
            content: movieData.content,
            type: movieData.type,
            status: movieData.status,
            thumb_url: movieData.thumb_url,
            poster_url: movieData.poster_url,
            is_copyright: movieData.is_copyright,
            sub_docquyen: movieData.sub_docquyen,
            chieurap: movieData.chieurap,
            trailer_url: movieData.trailer_url,
            time: movieData.time,
            episode_current: movieData.episode_current,
            episode_total: movieData.episode_total,
            quality: movieData.quality,
            lang: movieData.lang,
            notify: movieData.notify,
            showtimes: movieData.showtimes,
            year: movieData.year,
            actor: movieData.actor,
            actor_refs: actorRefIds,
            director: movieData.director,
            category: catIds,
            country: countIds,
            episodes: data.episodes,
          },
          { upsert: true },
        );

        const result: SyncMovieResult = { slug, synced: true };
        await this.cacheManager.set(cacheKey, result, MOVIE_DETAIL_TTL_SECONDS);
        this.logger.debug(`Movie detail cache SET for ${slug} (ttl: ${MOVIE_DETAIL_TTL_SECONDS}s)`);
        return result;
      }

      return { slug, synced: false, message: 'API nguồn không trả về dữ liệu hợp lệ' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Error syncing movie ${slug}: ${message}`);
      return { slug, synced: false, message };
    }
  }

  async syncTaxonomies(): Promise<SyncTaxonomyResult> {
    let catSynced = 0, catFailed = 0, countSynced = 0, countFailed = 0;

    try {
      const catResponse = await this.retryRequest(
        () => axios.get(this.getPhimApiUrl('/the-loai')),
      );
      const categories = catResponse.data?.items as PhimApiTaxonomyItem[] | undefined;

      if (categories && Array.isArray(categories)) {
        const catResults = await this.concurrentBatch(
          categories,
          async (cat) => {
            try {
              await this.categoryModel.findOneAndUpdate(
                { slug: cat.slug },
                { name: cat.name, slug: cat.slug, description: cat.description },
                { upsert: true, new: true },
              );
              return true;
            } catch {
              return false;
            }
          },
          CONCURRENCY_LIMIT,
        );
        catSynced = catResults.filter(Boolean).length;
        catFailed = catResults.length - catSynced;
      }

      const countResponse = await this.retryRequest(
        () => axios.get(this.getPhimApiUrl('/quoc-gia')),
      );
      const countries = countResponse.data?.items as PhimApiTaxonomyItem[] | undefined;

      if (countries && Array.isArray(countries)) {
        const countResults = await this.concurrentBatch(
          countries,
          async (cnt) => {
            try {
              await this.countryModel.findOneAndUpdate(
                { slug: cnt.slug },
                { name: cnt.name, slug: cnt.slug, description: cnt.description },
                { upsert: true, new: true },
              );
              return true;
            } catch {
              return false;
            }
          },
          CONCURRENCY_LIMIT,
        );
        countSynced = countResults.filter(Boolean).length;
        countFailed = countResults.length - countSynced;
      }

      return {
        message: 'Đồng bộ thể loại và quốc gia hoàn tất',
        categories: { synced: catSynced, failed: catFailed },
        countries: { synced: countSynced, failed: countFailed },
      };
    } catch (error) {
      this.logger.error('Error syncing taxonomies', error);
      return {
        message: 'Không thể đồng bộ thể loại/quốc gia',
        categories: { synced: catSynced, failed: catFailed },
        countries: { synced: countSynced, failed: countFailed },
      };
    }
  }

  async checkAndSeedOnStartup(): Promise<void> {
    if (this.startupSyncTriggered) return;
    this.startupSyncTriggered = true;

    this.logger.log('Checking if database needs initial seed...');
    try {
      const count = await this.movieModel.countDocuments().exec();
      if (count === 0) {
        this.logger.log('Database empty — triggering initial full sync...');
        const startTime = Date.now();

        const [recentResult] = await Promise.all([
          this.syncRecentMovies(),
          this.syncTaxonomies(),
        ]);

        this.logger.log(
          `Initial seed completed in ${Date.now() - startTime}ms — movies synced: ${recentResult.synced}, taxonomies synced`,
        );
      } else {
        this.logger.log(`Database has ${count} movies — no seed needed`);
      }
    } catch (error) {
      this.logger.error('Error during startup seed check', error);
    }
  }

  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    retries: number = RETRY_COUNT,
  ): Promise<T> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        return await requestFn();
      } catch (error) {
        lastError = error;
        if (attempt < retries) {
          const backoff = RETRY_DELAY_MS * Math.pow(2, attempt - 1);
          this.logger.warn(
            `Request failed (attempt ${attempt}/${retries}), retrying in ${backoff}ms...`,
          );
          await delay(backoff);
        }
      }
    }

    throw lastError;
  }

  private async concurrentBatch<T, R>(
    items: T[],
    processor: (item: T) => Promise<R>,
    concurrency: number,
  ): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let index = 0;

    async function worker(): Promise<void> {
      while (index < items.length) {
        const currentIndex = index++;
        results[currentIndex] = await processor(items[currentIndex]);
      }
    }

    const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
    await Promise.all(workers);
    return results;
  }

  private getPhimApiUrl(path: string) {
    const baseUrl = this.configService.getOrThrow<string>('FILM_API_BASE_URL');
    return `${baseUrl.replace(/\/$/, '')}${path}`;
  }

  /**
   * Tìm hoặc tạo mới diễn viên, đồng thời cào ảnh từ TMDB nếu chưa có
   */
  async syncOrCreateActorWithAvatar(name: string): Promise<Actor | null> {
    const cleanName = name.trim();
    if (!cleanName) return null;

    const actorSlug = slugify(cleanName);
    let actor = await this.actorModel.findOne({
      $or: [{ slug: actorSlug }, { name: new RegExp(`^${cleanName}$`, 'i') }],
    });

    if (actor) {
      // Nếu diễn viên đã có trong hệ thống nhưng chưa có ảnh hoặc đang dùng placeholder, cào từ TMDB
      if (!actor.avatar || actor.avatar.includes('ui-avatars.com')) {
        try {
          const tmdb = await this.tmdbService.searchPerson(cleanName);
          if (tmdb?.avatarUrl) {
            actor.avatar = tmdb.avatarUrl;
            if ((!actor.bio || actor.bio.length < 20) && tmdb.bio) actor.bio = tmdb.bio;
            if (!actor.nationality && tmdb.nationality) actor.nationality = tmdb.nationality;
            if (!actor.birth_date && tmdb.birthday) actor.birth_date = tmdb.birthday;
            await actor.save();
          }
        } catch {
          // Bỏ qua lỗi TMDB nếu gặp sự cố mạng
        }
      }
      return actor;
    }

    // Nếu chưa có diễn viên -> cào ảnh từ TMDB và tạo mới
    let avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(cleanName)}&background=6d28d9&color=fff`;
    let bio = '';
    let nationality = '';
    let birthDate: Date | undefined;

    try {
      const tmdb = await this.tmdbService.searchPerson(cleanName);
      if (tmdb?.avatarUrl) {
        avatarUrl = tmdb.avatarUrl;
      }
      if (tmdb?.bio) bio = tmdb.bio;
      if (tmdb?.nationality) nationality = tmdb.nationality;
      if (tmdb?.birthday) birthDate = tmdb.birthday;
    } catch {
      // Dùng fallback placeholder
    }

    actor = await this.actorModel.create({
      name: cleanName,
      slug: actorSlug,
      avatar: avatarUrl,
      bio,
      nationality,
      birth_date: birthDate,
      is_public: true,
    });

    return actor;
  }
}
