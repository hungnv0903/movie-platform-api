import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  MoviesService,
  shiftDateKey,
  formatDateKeyVN,
  isSafeExternalHttpUrl,
} from './movies.service.js';

function createFindChain(items: any[] = []) {
  const chain: any = {
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(items),
  };
  return chain;
}

describe('MoviesService', () => {
  let movieModel: any;
  let categoryModel: any;
  let countryModel: any;
  let cacheManager: any;
  let service: MoviesService;

  beforeEach(() => {
    movieModel = {
      find: vi.fn(),
      countDocuments: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(0),
      }),
    };
    categoryModel = { findOne: vi.fn() };
    countryModel = { findOne: vi.fn() };
    cacheManager = {
      get: vi.fn().mockResolvedValue(undefined),
      set: vi.fn().mockResolvedValue(undefined),
      del: vi.fn().mockResolvedValue(undefined),
    };
    service = new MoviesService(movieModel, categoryModel, countryModel, cacheManager);
  });

  it('defaults to is_public: true in findAll query', async () => {
    const chain = createFindChain([]);
    movieModel.find.mockReturnValue(chain);

    await service.findAll();

    expect(movieModel.find).toHaveBeenCalledWith(expect.objectContaining({ is_public: true }));
  });

  it('omits is_public filter when is_public is "all"', async () => {
    const chain = createFindChain([]);
    movieModel.find.mockReturnValue(chain);

    await service.findAll({ is_public: 'all' });

    const queryArg = movieModel.find.mock.calls[0][0];
    expect(queryArg).not.toHaveProperty('is_public');
  });

  it('applies chieurap: true filter when specified', async () => {
    const chain = createFindChain([]);
    movieModel.find.mockReturnValue(chain);

    await service.findAll({ chieurap: true });

    expect(movieModel.find).toHaveBeenCalledWith(
      expect.objectContaining({ is_public: true, chieurap: true }),
    );
  });

  it('matches chieurap: true movies when filtering by Chiếu Rạp category ID or slug', async () => {
    const chieuRapId = '507f1f77bcf86cd799439022';
    const chain = createFindChain([]);
    movieModel.find.mockReturnValue(chain);
    categoryModel.findOne.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: chieuRapId,
          slug: 'chieu-rap',
          is_public: true,
        }),
      }),
    });

    await service.findAll({ category: chieuRapId, is_public: 'all' });

    const byIdQuery = movieModel.find.mock.calls[0][0];
    expect(byIdQuery.$and).toEqual([
      { $or: [{ chieurap: true }, { category: expect.anything() }] },
    ]);

    await service.findAll({ category: 'chieu-rap' });

    const bySlugQuery = movieModel.find.mock.calls[1][0];
    expect(bySlugQuery.$and).toEqual([
      { $or: [{ chieurap: true }, { category: chieuRapId }] },
    ]);
  });

  it('escapes regex metacharacters in keyword filter', async () => {
    const chain = createFindChain([]);
    movieModel.find.mockReturnValue(chain);

    await service.findAll({ keyword: 'Spider-Man (2024).*?' });

    const queryArg = movieModel.find.mock.calls[0][0];
    expect(queryArg.name).toEqual({
      $regex: 'Spider-Man \\(2024\\)\\.\\*\\?',
      $options: 'i',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('caps limit to 100 in findAll', async () => {
    const chain = createFindChain([]);
    movieModel.find.mockReturnValue(chain);

    await service.findAll({ limit: 999 });

    expect(chain.limit).toHaveBeenCalledWith(100);
  });

  it('increments daily_view_stats and daily_movie_view_stats buckets on incrementView', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T20:00:00Z')); // 2026-12-23 03:00 Asia/Ho_Chi_Minh

    const movieId = '507f1f77bcf86cd799439099';
    const movieExec = vi.fn().mockResolvedValue({ _id: movieId, slug: 'test-phim', view: 5 });
    movieModel.findOneAndUpdate = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ exec: movieExec }),
    });
    const dailyExec = vi.fn().mockResolvedValue({});
    const dailyViewStatModel: any = {
      findOneAndUpdate: vi.fn().mockReturnValue({ exec: dailyExec }),
    };
    const dailyMovieExec = vi.fn().mockResolvedValue({});
    const dailyMovieViewStatModel: any = {
      findOneAndUpdate: vi.fn().mockReturnValue({ exec: dailyMovieExec }),
    };
    const svc = new MoviesService(
      movieModel,
      categoryModel,
      countryModel,
      cacheManager,
      undefined,
      dailyViewStatModel,
      dailyMovieViewStatModel,
    );

    const res = await svc.incrementView('test-phim');
    expect(res).toEqual({ slug: 'test-phim', view: 5 });
    expect(dailyViewStatModel.findOneAndUpdate).toHaveBeenCalledWith(
      { date: '2026-12-23' },
      { $inc: { views: 1 } },
      { upsert: true },
    );
    expect(dailyMovieViewStatModel.findOneAndUpdate).toHaveBeenCalledWith(
      { date: '2026-12-23', movie_id: movieId },
      { $inc: { views: 1 } },
      { upsert: true },
    );
  });

  it('aggregates view stats for today, 7, 28, and 30 days accurately', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T20:00:00Z')); // todayKey = 2026-12-23

    const todayKey = formatDateKeyVN(new Date());
    expect(todayKey).toBe('2026-12-23');
    const docs = [
      { date: shiftDateKey(todayKey, 0), views: 10 },
      { date: shiftDateKey(todayKey, -3), views: 20 },
      { date: shiftDateKey(todayKey, -15), views: 30 },
      { date: shiftDateKey(todayKey, -29), views: 40 },
    ];
    movieModel.aggregate = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue([{ total: 500 }]),
    });
    const dailyViewStatModel: any = {
      find: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockReturnValue({
            exec: vi.fn().mockResolvedValue(docs),
          }),
        }),
      }),
      findOne: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            lean: vi.fn().mockReturnValue({
              exec: vi.fn().mockResolvedValue({ date: shiftDateKey(todayKey, -29) }),
            }),
          }),
        }),
      }),
    };
    const svc = new MoviesService(
      movieModel,
      categoryModel,
      countryModel,
      cacheManager,
      undefined,
      dailyViewStatModel,
    );

    const stats = await svc.getViewStats();
    expect(stats.range).toBe('7d');
    expect(stats.today).toBe(10);
    expect(stats.last7Days).toBe(30);
    expect(stats.last28Days).toBe(60);
    expect(stats.last30Days).toBe(100);
    expect(stats.totalAllTime).toBe(500);
    expect(stats.trackingSince).toBe('2026-11-24');
    expect(stats.daily).toHaveLength(30);
    expect(stats.total).toBe(30);
    expect(stats.granularity).toBe('day');
    expect(stats.peak?.views).toBe(20);
  });

  it('supports 24h simple comparison and custom date range validation', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T20:00:00Z')); // todayKey = 2026-12-23
    const todayKey = formatDateKeyVN(new Date());
    const yesterdayKey = shiftDateKey(todayKey, -1);

    movieModel.aggregate = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue([{ total: 100 }]),
    });
    const dailyViewStatModel: any = {
      find: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockReturnValue({
            exec: vi.fn().mockResolvedValue([
              { date: yesterdayKey, views: 12 },
              { date: todayKey, views: 18 },
            ]),
          }),
        }),
      }),
      findOne: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            lean: vi.fn().mockReturnValue({
              exec: vi.fn().mockResolvedValue({ date: yesterdayKey }),
            }),
          }),
        }),
      }),
    };
    const svc = new MoviesService(
      movieModel,
      categoryModel,
      countryModel,
      cacheManager,
      undefined,
      dailyViewStatModel,
    );

    const res24h = await svc.getViewStats({ range: '24h' });
    expect(res24h.range).toBe('24h');
    expect(res24h.total).toBe(18);
    expect(res24h.yesterday).toBe(12);
    expect(res24h.series).toHaveLength(2);
    expect(res24h.topMovies).toEqual([]);

    await expect(
      svc.getViewStats({ from: '2026-12-25', to: '2026-12-20' }),
    ).rejects.toThrow('Ngày bắt đầu');
    await expect(
      svc.getViewStats({ from: '2024-01-01', to: '2026-12-23' }),
    ).rejects.toThrow('tối đa');
  });

  it('aggregates topMovies for the selected period (24h uses today only)', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T20:00:00Z')); // todayKey = 2026-12-23

    const mockTop = [
      { _id: 'm1', name: 'Phim Hot 1', slug: 'phim-hot-1', views: 14, totalViews: 120 },
    ];
    movieModel.aggregate = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue([{ total: 120 }]),
    });
    const dailyViewStatModel: any = {
      find: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue([]) }),
        }),
      }),
      findOne: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({ date: '2026-12-23' }) }),
          }),
        }),
      }),
    };
    const dailyMovieViewStatModel: any = {
      aggregate: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(mockTop),
      }),
      findOne: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            lean: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({ date: '2026-12-23' }) }),
          }),
        }),
      }),
    };
    const svc = new MoviesService(
      movieModel,
      categoryModel,
      countryModel,
      cacheManager,
      undefined,
      dailyViewStatModel,
      dailyMovieViewStatModel,
    );

    const res24h = await svc.getViewStats({ range: '24h' });
    expect(res24h.topMovies).toEqual(mockTop);
    expect(res24h.topMoviesTrackingSince).toBe('2026-12-23');
    expect(dailyMovieViewStatModel.aggregate).toHaveBeenCalledWith(
      expect.arrayContaining([
        { $match: { date: { $gte: '2026-12-23', $lte: '2026-12-23' } } },
      ]),
    );

    const res7d = await svc.getViewStats({ range: '7d' });
    expect(res7d.topMovies).toEqual(mockTop);
    expect(dailyMovieViewStatModel.aggregate).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        { $match: { date: { $gte: '2026-12-17', $lte: '2026-12-23' } } },
      ]),
    );
  });

  it('validates external stream URLs against SSRF targets', () => {
    expect(isSafeExternalHttpUrl('https://s1.phim1280.tv/2026/video/index.m3u8')).toBe(true);
    expect(isSafeExternalHttpUrl('http://cdn.example.com/stream.m3u8')).toBe(true);
    expect(isSafeExternalHttpUrl('http://localhost:3000/secret')).toBe(false);
    expect(isSafeExternalHttpUrl('http://127.0.0.1/health')).toBe(false);
    expect(isSafeExternalHttpUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isSafeExternalHttpUrl('http://10.0.0.5/internal')).toBe(false);
    expect(isSafeExternalHttpUrl('file:///etc/passwd')).toBe(false);
    expect(isSafeExternalHttpUrl('not-a-url')).toBe(false);
  });

  it('checks sample episode m3u8 URLs and reports ok/broken counts', async () => {
    const validId = '507f1f77bcf86cd799439011';
    movieModel.findById = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockReturnValue({
          exec: vi.fn().mockResolvedValue({
            _id: validId,
            name: 'Phim Test',
            slug: 'phim-test',
            episodes: [
              {
                server_name: 'Vietsub #1',
                server_data: [
                  { name: 'Tập 1', slug: 'tap-1', link_m3u8: 'https://cdn.example.com/ok.m3u8' },
                  { name: 'Tập 2', slug: 'tap-2', link_m3u8: 'https://cdn.example.com/bad.m3u8' },
                  { name: 'Tập 3', slug: 'tap-3', link_m3u8: 'http://127.0.0.1/blocked.m3u8' },
                ],
              },
            ],
          }),
        }),
      }),
    });

    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, headers: new Headers() } as Response)
      .mockResolvedValueOnce({ ok: false, status: 404, headers: new Headers() } as Response);

    try {
      const res = await service.checkStreams(validId, 6);
      expect(res.totalEpisodes).toBe(3);
      expect(res.checked).toBe(3);
      expect(res.ok).toBe(1);
      expect(res.broken).toBe(2);
      expect(res.items[2].error).toContain('SSRF');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
