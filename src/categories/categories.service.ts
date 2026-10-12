import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Category } from '../schemas/category.schema.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(@InjectModel(Category.name) private categoryModel: Model<Category>) {}

  async findAll() {
    return this.categoryModel.find().sort({ name: 1 }).exec();
  }

  async findById(id: string) {
    const item = await this.categoryModel.findById(id).exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    return item;
  }

  async create(dto: CreateCategoryDto) {
    const item = new this.categoryModel(dto);
    return item.save();
  }

  async update(id: string, dto: UpdateCategoryDto) {
    const item = await this.categoryModel.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    return item;
  }

  async remove(id: string) {
    const item = await this.categoryModel.findByIdAndDelete(id).exec();
    if (!item) throw new NotFoundException(`Thể loại với ID ${id} không tồn tại`);
    return { success: true, message: 'Đã xóa thể loại thành công' };
  }
}

