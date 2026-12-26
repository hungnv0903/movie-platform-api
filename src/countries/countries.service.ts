import { Injectable, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Country } from '../schemas/country.schema.js';
import { CreateCountryDto, UpdateCountryDto } from './dto/country.dto.js';
import {
  safeCacheGet,
  safeCacheSet,
  safeCacheDel,
  getCacheVersion,
  bumpCacheVersion,
} from '../utils/cache.js';

const COUNTRIES_CACHE_NAMESPACE = 'countries';
const LEGACY_COUNTRIES_CACHE_KEY = 'countries:all';
const COUNTRIES_CACHE_TTL_SECONDS = 300;

@Injectable()
export class CountriesService {
  constructor(
    @InjectModel(Country.name) private countryModel: Model<Country>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  private async invalidateCache() {
    await Promise.all([
      bumpCacheVersion(this.cacheManager, COUNTRIES_CACHE_NAMESPACE),
      bumpCacheVersion(this.cacheManager, 'movies'),
      safeCacheDel(this.cacheManager, LEGACY_COUNTRIES_CACHE_KEY),
    ]);
  }

  async findAll(isPublic: boolean | 'all' = true) {
    const version = await getCacheVersion(this.cacheManager, COUNTRIES_CACHE_NAMESPACE);
    const cacheKey = `countries:list:v${version}:${String(isPublic)}`;
    const cached = await safeCacheGet(this.cacheManager, cacheKey);
    if (cached) return cached;

    const filter: Record<string, unknown> =
      isPublic === 'all'
        ? {}
        : isPublic === false
          ? { is_public: false }
          : { is_public: { $ne: false } };

    const items = await this.countryModel.find(filter).sort({ name: 1 }).lean().exec();
    await safeCacheSet(this.cacheManager, cacheKey, items, COUNTRIES_CACHE_TTL_SECONDS);
    return items;
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID quốc gia không hợp lệ');
    }
    const item = await this.countryModel.findById(id).exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    return item;
  }

  async create(dto: CreateCountryDto) {
    const item = new this.countryModel(dto);
    const saved = await item.save();
    await this.invalidateCache();
    return saved;
  }

  async update(id: string, dto: UpdateCountryDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID quốc gia không hợp lệ');
    }
    const updatePayload: Record<string, unknown> = {};
    if (dto.name !== undefined) updatePayload.name = dto.name;
    if (dto.slug !== undefined) updatePayload.slug = dto.slug;
    if (dto.description !== undefined) updatePayload.description = dto.description;
    if (dto.is_public !== undefined) updatePayload.is_public = dto.is_public;

    const item = await this.countryModel
      .findByIdAndUpdate(id, { $set: updatePayload }, { returnDocument: 'after' })
      .lean()
      .exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    await this.invalidateCache();
    return item;
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID quốc gia không hợp lệ');
    }
    const item = await this.countryModel.findByIdAndDelete(id).exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    await this.invalidateCache();
    return { success: true, message: 'Đã xóa quốc gia thành công' };
  }
}

