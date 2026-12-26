import { Injectable, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Category } from '../schemas/category.schema.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';
import {
  safeCacheGet,
  safeCacheSet,
  safeCacheDel,
  getCacheVersion,
  bumpCacheVersion,
} from '../utils/cache.js';

const CATEGORIES_CACHE_NAMESPACE = 'categories';
const LEGACY_CATEGORIES_CACHE_KEY = 'categories:all';
const CATEGORIES_CACHE_TTL_SECONDS = 300;

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private categoryModel: Model<Category>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  private async invalidateCache() {
    await Promise.all([
      bumpCacheVersion(this.cacheManager, CATEGORIES_CACHE_NAMESPACE),
      bumpCacheVersion(this.cacheManager, 'movies'),
      safeCacheDel(this.cacheManager, LEGACY_CATEGORIES_CACHE_KEY),
    ]);
  }

  async findAll(isPublic: boolean | 'all' = true) {
    const version = await getCacheVersion(this.cacheManager, CATEGORIES_CACHE_NAMESPACE);
    const cacheKey = `categories:list:v${version}:${String(isPublic)}`;
    const cached = await safeCacheGet(this.cacheManager, cacheKey);
    if (cached) return cached;

    const filter: Record<string, unknown> =
      isPublic === 'all'
        ? {}
        : isPublic === false
          ? { is_public: false }
          : { is_public: { $ne: false } };

    const items = await this.categoryModel.find(filter).sort({ name: 1 }).lean().exec();
    await safeCacheSet(this.cacheManager, cacheKey, items, CATEGORIES_CACHE_TTL_SECONDS);
    return items;
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID thể loại không hợp lệ');
    }
    const item = await this.categoryModel.findById(id).exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    return item;
  }

  async create(dto: CreateCategoryDto) {
    const item = new this.categoryModel(dto);
    const saved = await item.save();
    await this.invalidateCache();
    return saved;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID thể loại không hợp lệ');
    }
    const updatePayload: Record<string, unknown> = {};
    if (dto.name !== undefined) updatePayload.name = dto.name;
    if (dto.slug !== undefined) updatePayload.slug = dto.slug;
    if (dto.description !== undefined) updatePayload.description = dto.description;
    if (dto.is_public !== undefined) updatePayload.is_public = dto.is_public;

    const item = await this.categoryModel
      .findByIdAndUpdate(id, { $set: updatePayload }, { returnDocument: 'after' })
      .lean()
      .exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    await this.invalidateCache();
    return item;
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID thể loại không hợp lệ');
    }
    const item = await this.categoryModel.findByIdAndDelete(id).exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    await this.invalidateCache();
    return { success: true, message: 'Đã xóa thể loại thành công' };
  }
}

