import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MoviesService, shiftDateKey, formatDateKeyVN } from './movies.service.js';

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

  it('increments daily_view_stats bucket on incrementView', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T20:00:00Z')); // 2026-12-23 03:00 Asia/Ho_Chi_Minh

    const movieExec = vi.fn().mockResolvedValue({ slug: 'test-phim', view: 5 });
    movieModel.findOneAndUpdate = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ exec: movieExec }),
    });
    const dailyExec = vi.fn().mockResolvedValue({});
    const dailyViewStatModel: any = {
      findOneAndUpdate: vi.fn().mockReturnValue({ exec: dailyExec }),
    };
    const svc = new MoviesService(
      movieModel,
      categoryModel,
      countryModel,
      cacheManager,
      undefined,
      dailyViewStatModel,
    );

    const res = await svc.incrementView('test-phim');
    expect(res).toEqual({ slug: 'test-phim', view: 5 });
    expect(dailyViewStatModel.findOneAndUpdate).toHaveBeenCalledWith(
      { date: '2026-12-23' },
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

    await expect(
      svc.getViewStats({ from: '2026-12-25', to: '2026-12-20' }),
    ).rejects.toThrow('Ngày bắt đầu');
    await expect(
      svc.getViewStats({ from: '2024-01-01', to: '2026-12-23' }),
    ).rejects.toThrow('tối đa');
  });
});
