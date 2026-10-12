import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Country } from '../schemas/country.schema.js';
import { CreateCountryDto, UpdateCountryDto } from './dto/country.dto.js';

@Injectable()
export class CountriesService {
  constructor(@InjectModel(Country.name) private countryModel: Model<Country>) {}

  async findAll() {
    return this.countryModel.find().sort({ name: 1 }).exec();
  }

  async findById(id: string) {
    const item = await this.countryModel.findById(id).exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    return item;
  }

  async create(dto: CreateCountryDto) {
    const item = new this.countryModel(dto);
    return item.save();
  }

  async update(id: string, dto: UpdateCountryDto) {
    const item = await this.countryModel.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    return item;
  }

  async remove(id: string) {
    const item = await this.countryModel.findByIdAndDelete(id).exec();
    if (!item) throw new NotFoundException(`Quốc gia với ID ${id} không tồn tại`);
    return { success: true, message: 'Đã xóa quốc gia thành công' };
  }
}

