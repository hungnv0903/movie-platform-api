import { Injectable, NotFoundException, ConflictException, BadRequestException, Optional } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Model, Types, Document } from 'mongoose';
import type { Connection } from 'mongoose';
import { User } from '../schemas/user.schema.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { AdminUpdateUserDto } from './dto/admin-update-user.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { escapeRegex } from '../utils/regex.js';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    @Optional() @InjectConnection() private readonly connection?: Connection,
  ) {}

  async findAll(page: number = 1, limit: number = 20, search?: string) {
    const skip = (page - 1) * limit;
    const filter: any = {};
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { username: regex },
        { email: regex },
        { name: regex },
      ];
    }
    const [data, total] = await Promise.all([
      this.userModel.find(filter).skip(skip).limit(limit).select('-password').exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);
    return { page, limit, total, totalPages: Math.ceil(total / limit), data };
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('ID không hợp lệ');
    }
    const user = await this.userModel.findById(id).select('-password').exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    return user;
  }

  async create(dto: CreateUserDto) {
    const exists = await this.userModel.findOne({
      $or: [{ email: dto.email }, { username: dto.username }],
    });
    if (exists) {
      throw new ConflictException('Email hoặc tên đăng nhập đã tồn tại');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({
      username: dto.username,
      email: dto.email,
      password: hashedPassword,
      name: dto.name,
      role: dto.role || 'user',
    });

    const userObj = (user as Document & { toObject: () => Record<string, unknown> }).toObject();
    delete userObj.password;
    return userObj;
  }

  async update(id: string, dto: AdminUpdateUserDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('ID không hợp lệ');
    }

    const updateData: Record<string, unknown> = { ...dto };
    if (dto.password) {
      updateData.password = await bcrypt.hash(dto.password, 10);
    }

    const user = await this.userModel.findByIdAndUpdate(
      id,
      updateData,
      { returnDocument: 'after', runValidators: true },
    ).select('-password').exec();

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    return user;
  }

  async remove(id: string, requestingUserId: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('ID không hợp lệ');
    }
    if (id === requestingUserId) {
      throw new ConflictException('Không thể tự xóa tài khoản của mình');
    }

    const user = await this.userModel.findByIdAndDelete(id).exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    return { message: 'Xóa người dùng thành công' };
  }

  async getProfile(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new NotFoundException('ID không hợp lệ');
    }
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    const obj =
      typeof user.toObject === 'function'
        ? user.toObject()
        : (user as unknown as Record<string, unknown>);
    const hasPassword = Boolean(obj.password);
    delete obj.password;
    return { ...obj, has_password: hasPassword };
  }

  async updateProfile(userId: string, dto: UpdateUserDto) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new NotFoundException('ID không hợp lệ');
    }

    if (dto.username || dto.email) {
      const conflict = await this.userModel.findOne({
        _id: { $ne: new Types.ObjectId(userId) },
        $or: [
          ...(dto.username ? [{ username: dto.username }] : []),
          ...(dto.email ? [{ email: dto.email }] : []),
        ],
      });
      if (conflict) {
        throw new ConflictException('Email hoặc tên đăng nhập đã được sử dụng');
      }
    }

    const updateData: Record<string, unknown> = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.username !== undefined) updateData.username = dto.username;
    if (dto.email !== undefined) updateData.email = dto.email;
    if (dto.avatar !== undefined) updateData.avatar = dto.avatar;

    const user = await this.userModel.findByIdAndUpdate(
      userId,
      updateData,
      { returnDocument: 'after', runValidators: true },
    ).select('-password').exec();

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    return user;
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new NotFoundException('ID không hợp lệ');
    }
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    if (!user.password) {
      throw new BadRequestException(
        'Tài khoản này đăng nhập bằng mạng xã hội và chưa thiết lập mật khẩu cục bộ',
      );
    }

    const isMatch = await bcrypt.compare(dto.currentPassword, user.password);
    if (!isMatch) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }

    user.password = await bcrypt.hash(dto.newPassword, 10);
    await user.save();
    return { success: true, message: 'Đổi mật khẩu thành công' };
  }

  async toggleFavorite(userId: string, movieId: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(movieId)) {
      throw new BadRequestException('ID phim hoặc người dùng không hợp lệ');
    }

    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    const movieObjId = new Types.ObjectId(movieId);
    const existingIndex = (user.favorite_movies || []).findIndex(
      (id) => id.toString() === movieId
    );

    let isFavorite = false;
    if (existingIndex > -1) {
      user.favorite_movies.splice(existingIndex, 1);
      isFavorite = false;
    } else {
      if (!user.favorite_movies) user.favorite_movies = [];
      user.favorite_movies.unshift(movieObjId as any);
      isFavorite = true;
    }

    await user.save();
    return {
      success: true,
      is_favorite: isFavorite,
      favorites: (user.favorite_movies || []).map((id) => id.toString()),
    };
  }

  async getFavorites(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new NotFoundException('ID không hợp lệ');
    }
    const user = await this.userModel
      .findById(userId)
      .populate({
        path: 'favorite_movies',
        select: 'name slug origin_name thumb_url poster_url quality year episode_current type chieurap',
      })
      .exec();

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    return user.favorite_movies || [];
  }

  async deleteMyAccount(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('ID người dùng không hợp lệ');
    }
    const userObjId = new Types.ObjectId(userId);
    const user = await this.userModel.findByIdAndDelete(userObjId).exec();
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    if (this.connection) {
      const collections = ['playlists', 'ratings', 'watch_histories', 'notifications'];
      await Promise.allSettled(
        collections.map((name) =>
          this.connection!.collection(name).deleteMany({ user_id: userObjId }),
        ),
      );
    }

    return { success: true, message: 'Đã xóa tài khoản và dữ liệu cá nhân thành công' };
  }
}

