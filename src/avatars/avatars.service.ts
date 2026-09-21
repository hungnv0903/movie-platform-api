import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { TypeAvatar } from '../schemas/type-avatar.schema.js';
import { ImgAvatar } from '../schemas/img-avatar.schema.js';
import { CreateTypeAvatarDto } from './dto/create-type-avatar.dto.js';
import { UpdateTypeAvatarDto } from './dto/update-type-avatar.dto.js';
import { CreateImgAvatarDto } from './dto/create-img-avatar.dto.js';
import { UpdateImgAvatarDto } from './dto/update-img-avatar.dto.js';

@Injectable()
export class AvatarsService {
  constructor(
    @InjectModel(TypeAvatar.name) private typeAvatarModel: Model<TypeAvatar>,
    @InjectModel(ImgAvatar.name) private imgAvatarModel: Model<ImgAvatar>,
  ) {}

  private toObjectId(id: string): Types.ObjectId {
    return new Types.ObjectId(id);
  }

  // TypeAvatar methods
  async createTypeAvatar(dto: CreateTypeAvatarDto) {
    const typeAvatar = new this.typeAvatarModel(dto);
    return typeAvatar.save();
  }

  async findAllTypeAvatars(isPublic?: boolean) {
    const query = isPublic !== undefined ? { is_public: isPublic } : {};
    return this.typeAvatarModel.find(query).sort({ createdAt: -1 }).exec();
  }

  async findTypeAvatarById(id: string) {
    const typeAvatar = await this.typeAvatarModel.findById(id).exec();
    if (!typeAvatar) {
      throw new NotFoundException('Không tìm thấy loại avatar');
    }
    return typeAvatar;
  }

  async updateTypeAvatar(id: string, dto: UpdateTypeAvatarDto) {
    const typeAvatar = await this.typeAvatarModel.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!typeAvatar) {
      throw new NotFoundException('Không tìm thấy loại avatar');
    }
    return typeAvatar;
  }

  async removeTypeAvatar(id: string) {
    // Also remove all images in this type
    await this.imgAvatarModel.deleteMany({ type_avatar_id: id } as any).exec();
    const typeAvatar = await this.typeAvatarModel.findByIdAndDelete(id).exec();
    if (!typeAvatar) {
      throw new NotFoundException('Không tìm thấy loại avatar');
    }
    return { message: 'Xóa loại avatar và các ảnh liên quan thành công' };
  }

  // ImgAvatar methods
  async createImgAvatar(dto: CreateImgAvatarDto) {
    const imgAvatar = new this.imgAvatarModel({
      ...dto,
      type_avatar_id: dto.type_avatar_id as any,
    });
    return imgAvatar.save();
  }

  async findAllImgAvatars(typeAvatarId?: string, isPublic?: boolean) {
    const query: any = {};
    if (typeAvatarId) query.type_avatar_id = typeAvatarId as any;
    if (isPublic !== undefined) query.is_public = isPublic;
    return this.imgAvatarModel
      .find(query as any)
      .populate('type_avatar_id', 'name')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findImgAvatarById(id: string) {
    const imgAvatar = await this.imgAvatarModel.findById(id).populate('type_avatar_id', 'name').exec();
    if (!imgAvatar) {
      throw new NotFoundException('Không tìm thấy avatar');
    }
    return imgAvatar;
  }

  async updateImgAvatar(id: string, dto: UpdateImgAvatarDto) {
    const updateData: any = { ...dto };
    if (dto.type_avatar_id) {
      updateData.type_avatar_id = dto.type_avatar_id as any;
    }
    const imgAvatar = await this.imgAvatarModel.findByIdAndUpdate(id, updateData, { new: true })
      .populate('type_avatar_id', 'name')
      .exec();
    if (!imgAvatar) {
      throw new NotFoundException('Không tìm thấy avatar');
    }
    return imgAvatar;
  }

  async removeImgAvatar(id: string) {
    const imgAvatar = await this.imgAvatarModel.findByIdAndDelete(id).exec();
    if (!imgAvatar) {
      throw new NotFoundException('Không tìm thấy avatar');
    }
    return { message: 'Xóa avatar thành công' };
  }

  // Get random avatar by type for user registration
  async getRandomAvatarByType(typeName: string) {
    const typeAvatar = await this.typeAvatarModel.findOne({ name: typeName, is_public: true }).exec();
    if (!typeAvatar) return null;

    const count = await this.imgAvatarModel.countDocuments({ type_avatar_id: typeAvatar._id as any, is_public: true } as any);
    if (count === 0) return null;

    const random = Math.floor(Math.random() * count);
    return this.imgAvatarModel
      .findOne({ type_avatar_id: typeAvatar._id as any, is_public: true } as any)
      .skip(random)
      .exec();
  }
}