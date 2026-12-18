import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WatchHistoryService } from './watch-history.service.js';

describe('WatchHistoryService', () => {
  const validUserId = '507f1f77bcf86cd799439011';
  let watchHistoryModel: any;
  let movieModel: any;
  let service: WatchHistoryService;

  beforeEach(() => {
    watchHistoryModel = {
      aggregate: vi.fn().mockResolvedValue([]),
      find: vi.fn(),
    };
    movieModel = {
      findOne: vi.fn(),
    };
    service = new WatchHistoryService(watchHistoryModel, movieModel);
  });

  it('places $group before $limit in getRecentWatched aggregation pipeline', async () => {
    await service.getRecentWatched(validUserId, 10);

    expect(watchHistoryModel.aggregate).toHaveBeenCalledTimes(1);
    const pipeline = watchHistoryModel.aggregate.mock.calls[0][0];
    const groupIndex = pipeline.findIndex((stage: any) => '$group' in stage);
    const limitIndex = pipeline.findIndex((stage: any) => '$limit' in stage);

    expect(groupIndex).toBeGreaterThan(-1);
    expect(limitIndex).toBeGreaterThan(-1);
    expect(groupIndex).toBeLessThan(limitIndex);
    expect(pipeline[limitIndex].$limit).toBe(10);
  });

  it('returns empty array from getFilmProgress when slug cannot be resolved', async () => {
    movieModel.findOne.mockReturnValue({
      select: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue(null),
      }),
    });

    const result = await service.getFilmProgress(validUserId, 'unknown-movie-slug');

    expect(result).toEqual([]);
    expect(watchHistoryModel.find).not.toHaveBeenCalled();
  });
});
