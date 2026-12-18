import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MoviesService } from './movies.service.js';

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

  it('caps limit to 100 in findAll', async () => {
    const chain = createFindChain([]);
    movieModel.find.mockReturnValue(chain);

    await service.findAll({ limit: 999 });

    expect(chain.limit).toHaveBeenCalledWith(100);
  });
});
