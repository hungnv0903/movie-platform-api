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

  it('rejects invalid category slug cleanly without calling phimapi', async () => {
    const result = await service.syncMoviesByCategory('../bad slug!', 1, 24, true);

    expect(result.is_success).toBe(false);
    expect(result.failed).toBe(1);
    expect(result.message).toContain('không hợp lệ');
    expect(vi.mocked(axios.get)).not.toHaveBeenCalled();
  });

  it('delegates chieu-rap category slug to syncCinemaMovies endpoint', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({ data: { data: { items: [] } } } as any);

    const result = await service.syncMoviesByCategory('chieu-rap', 2, 12, true);

    expect(result.is_success).toBe(true);
    expect(result.category).toBe('chieu-rap');
    expect(vi.mocked(axios.get)).toHaveBeenCalledWith(
      'https://phimapi.example.com/v1/api/danh-sach/phim-chieu-rap?page=2&limit=12',
      expect.any(Object),
    );
  });

  it('syncs movies by category slug and exposes pagination metadata', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        data: {
          items: [],
          params: { pagination: { totalItems: 79, totalPages: 4 } },
        },
      },
    } as any);

    const result = await service.syncMoviesByCategory('phim-18', 1, 24, true);

    expect(result.is_success).toBe(true);
    expect(result.category).toBe('phim-18');
    expect(result.totalItems).toBe(79);
    expect(result.totalPages).toBe(4);
    expect(vi.mocked(axios.get)).toHaveBeenCalledWith(
      'https://phimapi.example.com/v1/api/the-loai/phim-18?page=1&limit=24',
      expect.any(Object),
    );
  });

  it('skips overlapping syncMoviesByCategory call via concurrency lock', async () => {
    let resolveRequest!: (value: any) => void;
    const deferred = new Promise((resolve) => {
      resolveRequest = resolve;
    });
    vi.mocked(axios.get).mockReturnValueOnce(deferred as any);

    const firstCall = service.syncMoviesByCategory('hanh-dong', 1, 24, true);
    const secondResult = await service.syncMoviesByCategory('tinh-cam', 1, 24, true);

    expect(secondResult.synced).toBe(0);
    expect(secondResult.failed).toBe(0);
    expect(secondResult.message).toContain('đang chạy');

    resolveRequest({ data: { data: { items: [] } } });
    const firstResult = await firstCall;
    expect(firstResult.is_success).toBe(true);
    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid country slug cleanly without calling phimapi', async () => {
    const result = await service.syncMoviesByCountry('bad/slug!', 1, 24, true);

    expect(result.is_success).toBe(false);
    expect(result.failed).toBe(1);
    expect(result.message).toContain('không hợp lệ');
    expect(vi.mocked(axios.get)).not.toHaveBeenCalled();
  });

  it('syncs movies by country slug and exposes pagination metadata', async () => {
    vi.mocked(axios.get).mockResolvedValueOnce({
      data: {
        data: {
          items: [],
          params: { pagination: { totalItems: 2155, totalPages: 90 } },
        },
      },
    } as any);

    const result = await service.syncMoviesByCountry('han-quoc', 1, 24, true);

    expect(result.is_success).toBe(true);
    expect(result.country).toBe('han-quoc');
    expect(result.totalItems).toBe(2155);
    expect(result.totalPages).toBe(90);
    expect(vi.mocked(axios.get)).toHaveBeenCalledWith(
      'https://phimapi.example.com/v1/api/quoc-gia/han-quoc?page=1&limit=24',
      expect.any(Object),
    );
  });

  it('skips overlapping syncMoviesByCountry call via concurrency lock', async () => {
    let resolveRequest!: (value: any) => void;
    const deferred = new Promise((resolve) => {
      resolveRequest = resolve;
    });
    vi.mocked(axios.get).mockReturnValueOnce(deferred as any);

    const firstCall = service.syncMoviesByCountry('viet-nam', 1, 24, true);
    const secondResult = await service.syncMoviesByCountry('nhat-ban', 1, 24, true);

    expect(secondResult.synced).toBe(0);
    expect(secondResult.failed).toBe(0);
    expect(secondResult.message).toContain('đang chạy');

    resolveRequest({ data: { data: { items: [] } } });
    const firstResult = await firstCall;
    expect(firstResult.is_success).toBe(true);
    expect(vi.mocked(axios.get)).toHaveBeenCalledTimes(1);
  });
});
