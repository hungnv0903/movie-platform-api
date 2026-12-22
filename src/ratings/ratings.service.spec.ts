import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RatingsService } from './ratings.service.js';

describe('RatingsService', () => {
  const validUserId = '507f1f77bcf86cd799439041';
  const validMovieId = '507f1f77bcf86cd799439042';

  let ratingModel: any;
  let movieModel: any;
  let service: RatingsService;

  beforeEach(() => {
    ratingModel = {
      findOneAndUpdate: vi.fn(),
    };
    movieModel = {
      findOne: vi.fn(),
    };
    service = new RatingsService(ratingModel, movieModel);
  });

  it('calls findOneAndUpdate with runValidators: true and includes content when provided', async () => {
    const savedDoc = { _id: 'r1', score: 9, content: 'Great movie!' };
    ratingModel.findOneAndUpdate.mockReturnValue({
      exec: vi.fn().mockResolvedValue(savedDoc),
    });

    const result = await service.update(validUserId, validMovieId, 9, 'Great movie!');

    expect(ratingModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.any(Object),
      { $set: { score: 9, content: 'Great movie!' } },
      { returnDocument: 'after', upsert: true, runValidators: true },
    );
    expect(result).toEqual(savedDoc);
  });

  it('omits content from $set when content is undefined', async () => {
    const savedDoc = { _id: 'r1', score: 8 };
    ratingModel.findOneAndUpdate.mockReturnValue({
      exec: vi.fn().mockResolvedValue(savedDoc),
    });

    await service.update(validUserId, validMovieId, 8);

    expect(ratingModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.any(Object),
      { $set: { score: 8 } },
      { returnDocument: 'after', upsert: true, runValidators: true },
    );
  });
});
