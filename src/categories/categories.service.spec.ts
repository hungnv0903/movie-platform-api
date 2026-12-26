import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Types } from 'mongoose';
import { CategoriesService } from './categories.service.js';

function createFindChain(items: unknown[] = []) {
  return {
    sort: vi.fn().mockReturnThis(),
    lean: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(items),
  };
}

describe('CategoriesService', () => {
  let categoryModel: any;
  let cacheManager: any;
  let service: CategoriesService;

  beforeEach(() => {
    categoryModel = {
      find: vi.fn(),
      findByIdAndUpdate: vi.fn(),
    };
    cacheManager = {
      get: vi.fn().mockResolvedValue(undefined),
      set: vi.fn().mockResolvedValue(undefined),
      del: vi.fn().mockResolvedValue(undefined),
    };
    service = new CategoriesService(categoryModel, cacheManager);
  });

  it('defaults to filtering out hidden categories (is_public !== false)', async () => {
    const chain = createFindChain([{ _id: '1', name: 'Hành Động', slug: 'hanh-dong', is_public: true }]);
    categoryModel.find.mockReturnValue(chain);

    const res = await service.findAll();

    expect(categoryModel.find).toHaveBeenCalledWith({ is_public: { $ne: false } });
    expect(res).toHaveLength(1);
  });

  it('returns all categories when is_public is "all"', async () => {
    const chain = createFindChain([
      { _id: '1', name: 'Hành Động', is_public: true },
      { _id: '2', name: 'Phim 18+', is_public: false },
    ]);
    categoryModel.find.mockReturnValue(chain);

    const res = await service.findAll('all');

    expect(categoryModel.find).toHaveBeenCalledWith({});
    expect(res).toHaveLength(2);
  });

  it('updates is_public using explicit $set and invalidates cache', async () => {
    const id = new Types.ObjectId().toString();
    categoryModel.findByIdAndUpdate.mockReturnValue({
      lean: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue({ _id: id, name: 'Phim 18+', is_public: false }),
    });

    const updated = await service.update(id, { is_public: false });

    expect(categoryModel.findByIdAndUpdate).toHaveBeenCalledWith(
      id,
      { $set: { is_public: false } },
      { returnDocument: 'after' },
    );
    expect(updated.is_public).toBe(false);
    expect(cacheManager.set).toHaveBeenCalledWith('cache:categories:version', 2, expect.any(Number));
    expect(cacheManager.set).toHaveBeenCalledWith('cache:movies:version', 2, expect.any(Number));
  });
});
