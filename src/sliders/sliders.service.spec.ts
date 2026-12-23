import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { SlidersService } from './sliders.service.js';

function makeQuery(result: unknown) {
  return {
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    lean: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(result),
  };
}

describe('SlidersService', () => {
  it('defaults to latest public movies when no slider setting exists', async () => {
    const latest = [
      { _id: new Types.ObjectId(), name: 'Latest 1', is_public: true },
      { _id: new Types.ObjectId(), name: 'Latest 2', is_public: true },
    ];
    const sliderModel = { findOne: vi.fn().mockReturnValue(makeQuery(null)) };
    const movieModel = { find: vi.fn().mockReturnValue(makeQuery(latest)) };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    const res = await service.getHomeSlider();

    expect(res.mode).toBe('latest');
    expect(res.limit).toBe(6);
    expect(res.movies).toEqual(latest);
  });

  it('returns manually selected movies in the configured order', async () => {
    const idA = new Types.ObjectId();
    const idB = new Types.ObjectId();
    const sliderModel = {
      findOne: vi.fn().mockReturnValue(
        makeQuery({ mode: 'manual', limit: 6, movie_ids: [idB, idA] }),
      ),
    };
    const movieModel = {
      find: vi.fn().mockReturnValue(
        makeQuery([
          { _id: idA, name: 'Movie A', is_public: true },
          { _id: idB, name: 'Movie B', is_public: true },
        ]),
      ),
    };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    const res = await service.getHomeSlider();

    expect(res.mode).toBe('manual');
    expect(res.movies.map((m) => (m as { name: string }).name)).toEqual(['Movie B', 'Movie A']);
    expect(res.last_refreshed_at).toBeNull();
    expect(res.next_refresh_at).toBeNull();
  });

  it('falls back to latest movies if manual selection returns empty', async () => {
    const idA = new Types.ObjectId();
    const fallbackLatest = [{ _id: new Types.ObjectId(), name: 'Fallback', is_public: true }];
    const sliderModel = {
      findOne: vi.fn().mockReturnValue(makeQuery({ mode: 'manual', limit: 6, movie_ids: [idA] })),
    };
    const movieModel = {
      find: vi
        .fn()
        .mockReturnValueOnce(makeQuery([]))
        .mockReturnValueOnce(makeQuery(fallbackLatest)),
    };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    const res = await service.getHomeSlider();

    expect(res.movies).toEqual(fallbackLatest);
  });

  it('rejects invalid movie IDs in updateHomeSlider', async () => {
    const sliderModel = {
      findOne: vi.fn().mockReturnValue(makeQuery(null)),
      findOneAndUpdate: vi.fn(),
    };
    const movieModel = { find: vi.fn() };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    await expect(
      service.updateHomeSlider({ mode: 'manual', movie_ids: ['not-an-object-id'] }),
    ).rejects.toThrow(BadRequestException);
    expect(sliderModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('deduplicates movie_ids while preserving order on updateHomeSlider', async () => {
    const idA = new Types.ObjectId().toString();
    const idB = new Types.ObjectId().toString();
    const findOneAndUpdate = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });
    const sliderModel = {
      findOne: vi
        .fn()
        .mockReturnValueOnce(makeQuery(null))
        .mockReturnValueOnce(makeQuery({ mode: 'manual', limit: 4, movie_ids: [idA, idB] })),
      findOneAndUpdate,
    };
    const movieModel = {
      find: vi.fn().mockReturnValue(
        makeQuery([
          { _id: idA, name: 'A', is_public: true },
          { _id: idB, name: 'B', is_public: true },
        ]),
      ),
    };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    const res = await service.updateHomeSlider({
      mode: 'manual',
      limit: 4,
      movie_ids: [idA, idB, idA],
    });

    expect(findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(res.movie_ids).toEqual([idA, idB]);
  });

  it('syncs HD backdrop URLs from TMDB and skips already-populated movies unless forced', async () => {
    const idA = new Types.ObjectId();
    const idB = new Types.ObjectId();
    const findByIdAndUpdate = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });
    const sliderModel = {
      findOne: vi
        .fn()
        .mockReturnValue(makeQuery({ mode: 'manual', limit: 6, movie_ids: [idA, idB] })),
    };
    const movieModel = {
      find: vi.fn().mockReturnValue(
        makeQuery([
          { _id: idA, name: 'Movie A', slug: 'movie-a', origin_name: 'A', year: 2026, type: 'single', backdrop_url: 'https://image.tmdb.org/t/p/w1280/existing.jpg' },
          { _id: idB, name: 'Movie B', slug: 'movie-b', origin_name: 'B', year: 2026, type: 'series' },
        ]),
      ),
      findByIdAndUpdate,
    };
    const tmdbService = {
      searchMovieBackdrop: vi.fn().mockResolvedValue({
        backdropUrl: 'https://image.tmdb.org/t/p/w1280/new.jpg',
        mediaType: 'tv',
      }),
    };

    const service = new SlidersService(
      sliderModel as never,
      movieModel as never,
      tmdbService as never,
    );
    const res = await service.syncHomeSliderBackdrops(false);

    expect(res.totalChecked).toBe(2);
    expect(res.skipped).toBe(1);
    expect(res.updated).toBe(1);
    expect(res.notFound).toBe(0);
    expect(tmdbService.searchMovieBackdrop).toHaveBeenCalledTimes(1);
    expect(findByIdAndUpdate).toHaveBeenCalledTimes(1);
  });

  it('reuses stored latest snapshot while within refresh_interval_hours (48h)', async () => {
    const idA = new Types.ObjectId();
    const idB = new Types.ObjectId();
    const recentRefresh = new Date(Date.now() - 12 * 3600_000); // 12h ago < 48h
    const findOneAndUpdate = vi.fn();
    const sliderModel = {
      findOne: vi.fn().mockReturnValue(
        makeQuery({
          mode: 'latest',
          limit: 6,
          refresh_interval_hours: 48,
          last_refreshed_at: recentRefresh,
          snapshot_movie_ids: [idB, idA],
        }),
      ),
      findOneAndUpdate,
    };
    const movieModel = {
      find: vi.fn().mockReturnValue(
        makeQuery([
          { _id: idA, name: 'Snap A', is_public: true },
          { _id: idB, name: 'Snap B', is_public: true },
        ]),
      ),
    };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    const res = await service.getHomeSlider();

    expect(res.refresh_interval_hours).toBe(48);
    expect(res.movies.map((m) => (m as { name: string }).name)).toEqual(['Snap B', 'Snap A']);
    expect(res.next_refresh_at).toBeTruthy();
    expect(findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('refreshes and persists snapshot when last_refreshed_at exceeded 48h', async () => {
    const oldId = new Types.ObjectId();
    const freshMovie = { _id: new Types.ObjectId(), name: 'Fresh Movie', is_public: true };
    const staleRefresh = new Date(Date.now() - 50 * 3600_000); // 50h ago > 48h
    const findOneAndUpdate = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });
    const sliderModel = {
      findOne: vi.fn().mockReturnValue(
        makeQuery({
          mode: 'latest',
          limit: 6,
          refresh_interval_hours: 48,
          last_refreshed_at: staleRefresh,
          snapshot_movie_ids: [oldId],
        }),
      ),
      findOneAndUpdate,
    };
    const movieModel = {
      find: vi.fn().mockReturnValue(makeQuery([freshMovie])),
    };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    const res = await service.getHomeSlider();

    expect(res.movies).toEqual([freshMovie]);
    expect(findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { key: 'home' },
      expect.objectContaining({
        $set: expect.objectContaining({
          snapshot_movie_ids: [freshMovie._id],
        }),
      }),
      expect.any(Object),
    );
  });

  it('supports manual refreshLatestSnapshot for admin', async () => {
    const freshMovie = { _id: new Types.ObjectId(), name: 'Now Fresh', is_public: true };
    const findOneAndUpdate = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });
    const sliderModel = {
      findOne: vi
        .fn()
        .mockReturnValueOnce(makeQuery({ mode: 'latest', limit: 6, refresh_interval_hours: 48 }))
        .mockReturnValueOnce(
          makeQuery({
            mode: 'latest',
            limit: 6,
            refresh_interval_hours: 48,
            last_refreshed_at: new Date(),
            snapshot_movie_ids: [freshMovie._id],
          }),
        ),
      findOneAndUpdate,
    };
    const movieModel = {
      find: vi.fn().mockReturnValue(makeQuery([freshMovie])),
    };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    const res = await service.refreshLatestSnapshot();

    expect(findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(res.last_refreshed_at).toBeTruthy();
    expect(res.next_refresh_at).toBeTruthy();
  });

  it('rejects refreshLatestSnapshot when slider mode is manual', async () => {
    const findOneAndUpdate = vi.fn();
    const sliderModel = {
      findOne: vi.fn().mockReturnValue(
        makeQuery({ mode: 'manual', limit: 6, movie_ids: [new Types.ObjectId()], refresh_interval_hours: 48 }),
      ),
      findOneAndUpdate,
    };
    const movieModel = { find: vi.fn() };

    const service = new SlidersService(sliderModel as never, movieModel as never);
    await expect(service.refreshLatestSnapshot()).rejects.toThrow(BadRequestException);
    expect(findOneAndUpdate).not.toHaveBeenCalled();
  });
});
