import { Injectable, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Category } from '../schemas/category.schema.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';
import { safeCacheGet, safeCacheSet, safeCacheDel } from '../utils/cache.js';

const CATEGORIES_CACHE_KEY = 'categories:all';
const CATEGORIES_CACHE_TTL_SECONDS = 300;

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private categoryModel: Model<Category>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async findAll() {
    const cached = await safeCacheGet(this.cacheManager, CATEGORIES_CACHE_KEY);
    if (cached) return cached;
    const items = await this.categoryModel.find().sort({ name: 1 }).exec();
    await safeCacheSet(this.cacheManager, CATEGORIES_CACHE_KEY, items, CATEGORIES_CACHE_TTL_SECONDS);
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
    await safeCacheDel(this.cacheManager, CATEGORIES_CACHE_KEY);
    return saved;
  }

  async update(id: string, dto: UpdateCategoryDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID thể loại không hợp lệ');
    }
    const item = await this.categoryModel.findByIdAndUpdate(id, dto, { returnDocument: 'after' }).exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    await safeCacheDel(this.cacheManager, CATEGORIES_CACHE_KEY);
    return item;
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID thể loại không hợp lệ');
    }
    const item = await this.categoryModel.findByIdAndDelete(id).exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    await safeCacheDel(this.cacheManager, CATEGORIES_CACHE_KEY);
    return { success: true, message: 'Đã xóa thể loại thành công' };
  }
}

