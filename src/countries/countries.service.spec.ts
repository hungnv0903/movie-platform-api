import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import { CountriesService } from './countries.service.js';

function createFindChain(items: unknown[] = []) {
  return {
    sort: vi.fn().mockReturnThis(),
    lean: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(items),
  };
}

describe('CountriesService', () => {
  let countryModel: any;
  let cacheManager: any;
  let service: CountriesService;

  beforeEach(() => {
    countryModel = {
      find: vi.fn(),
      findByIdAndUpdate: vi.fn(),
    };
    cacheManager = {
      get: vi.fn().mockResolvedValue(undefined),
      set: vi.fn().mockResolvedValue(undefined),
      del: vi.fn().mockResolvedValue(undefined),
    };
    service = new CountriesService(countryModel, cacheManager);
  });

  it('defaults to filtering out hidden countries (is_public !== false)', async () => {
    const chain = createFindChain([{ _id: '1', name: 'Việt Nam', slug: 'viet-nam', is_public: true }]);
    countryModel.find.mockReturnValue(chain);

    const res = await service.findAll();

    expect(countryModel.find).toHaveBeenCalledWith({ is_public: { $ne: false } });
    expect(res).toHaveLength(1);
  });

  it('returns all countries when is_public is "all"', async () => {
    const chain = createFindChain([
      { _id: '1', name: 'Việt Nam', is_public: true },
      { _id: '2', name: 'Ẩn', is_public: false },
    ]);
    countryModel.find.mockReturnValue(chain);

    const res = await service.findAll('all');

    expect(countryModel.find).toHaveBeenCalledWith({});
    expect(res).toHaveLength(2);
  });

  it('updates is_public using explicit $set and invalidates cache', async () => {
    const id = new Types.ObjectId().toString();
    countryModel.findByIdAndUpdate.mockReturnValue({
      lean: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue({ _id: id, name: 'Hàn Quốc', is_public: false }),
    });

    const updated = await service.update(id, { is_public: false });

    expect(countryModel.findByIdAndUpdate).toHaveBeenCalledWith(
      id,
      { $set: { is_public: false } },
      { returnDocument: 'after' },
    );
    expect(updated.is_public).toBe(false);
    expect(cacheManager.set).toHaveBeenCalledWith('cache:countries:version', 2, expect.any(Number));
    expect(cacheManager.set).toHaveBeenCalledWith('cache:movies:version', 2, expect.any(Number));
  });
});
