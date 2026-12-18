import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import { CrawlerService } from './crawler.service.js';

vi.mock('axios');

describe('CrawlerService', () => {
  let movieModel: any;
  let actorModel: any;
  let categoryModel: any;
  let countryModel: any;
  let configService: any;
  let cacheManager: any;
  let crawlerHistoryService: any;
  let tmdbService: any;
  let service: CrawlerService;

  beforeEach(() => {
    vi.clearAllMocks();
    movieModel = { findOneAndUpdate: vi.fn(), countDocuments: vi.fn() };
    actorModel = { findOne: vi.fn(), create: vi.fn() };
    categoryModel = { findOneAndUpdate: vi.fn() };
    countryModel = { findOneAndUpdate: vi.fn() };
    configService = {
      getOrThrow: vi.fn().mockReturnValue('https://phimapi.example.com'),
    };
    cacheManager = {
      get: vi.fn().mockResolvedValue(undefined),
      set: vi.fn().mockResolvedValue(undefined),
      del: vi.fn().mockResolvedValue(undefined),
    };
    crawlerHistoryService = {
      create: vi.fn().mockResolvedValue({}),
    };
    tmdbService = {
      searchPerson: vi.fn().mockResolvedValue(null),
    };

    service = new CrawlerService(
      movieModel,
      actorModel,
      categoryModel,
      countryModel,
      configService,
      cacheManager,
      crawlerHistoryService,
      tmdbService,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('skips overlapping syncRecentMovies call via concurrency lock', async () => {
    let resolveRequest!: (value: any) => void;
    const deferred = new Promise((resolve) => {
      resolveRequest = resolve;
    });
    vi.mocked(axios.get).mockReturnValueOnce(deferred as any);

    const firstCall = service.syncRecentMovies(1, true);
    const secondResult = await service.syncRecentMovies(1, true);

    expect(secondResult.synced).toBe(0);
    expect(secondResult.failed).toBe(0);
    expect(secondResult.total).toBe(0);
    expect(secondResult.message).toContain('đang chạy');

    resolveRequest({ data: { items: [] } });
    const firstResult = await firstCall;
    expect(firstResult.is_success).toBe(true);
    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);
  });

  it('records failed: 1 and is_success: false on top-level failure instead of false success', async () => {
    vi.useFakeTimers();
    vi.mocked(axios.get).mockRejectedValue(new Error('Network down'));

    const promise = service.syncRecentMovies(1, true);
    await vi.runAllTimersAsync();
    const result = await promise;

    expect(result.failed).toBe(1);
    expect(result.synced).toBe(0);
    expect(result.is_success).toBe(false);
    expect(result.message).toContain('Network down');
  });
});
