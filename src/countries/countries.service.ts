import { Injectable, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Model, Types } from 'mongoose';
import { Country } from '../schemas/country.schema.js';
import { CreateCountryDto, UpdateCountryDto } from './dto/country.dto.js';
import { safeCacheGet, safeCacheSet, safeCacheDel } from '../utils/cache.js';

const COUNTRIES_CACHE_KEY = 'countries:all';
const COUNTRIES_CACHE_TTL_SECONDS = 300;

@Injectable()
export class CountriesService {
  constructor(
    @InjectModel(Country.name) private countryModel: Model<Country>,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async findAll() {
    const cached = await safeCacheGet(this.cacheManager, COUNTRIES_CACHE_KEY);
    if (cached) return cached;
    const items = await this.countryModel.find().sort({ name: 1 }).exec();
    await safeCacheSet(this.cacheManager, COUNTRIES_CACHE_KEY, items, COUNTRIES_CACHE_TTL_SECONDS);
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
    await safeCacheDel(this.cacheManager, COUNTRIES_CACHE_KEY);
    return saved;
  }

  async update(id: string, dto: UpdateCountryDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID quốc gia không hợp lệ');
    }
    const item = await this.countryModel.findByIdAndUpdate(id, dto, { returnDocument: 'after' }).exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    await safeCacheDel(this.cacheManager, COUNTRIES_CACHE_KEY);
    return item;
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID quốc gia không hợp lệ');
    }
    const item = await this.countryModel.findByIdAndDelete(id).exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    await safeCacheDel(this.cacheManager, COUNTRIES_CACHE_KEY);
    return { success: true, message: 'Đã xóa quốc gia thành công' };
  }
}

