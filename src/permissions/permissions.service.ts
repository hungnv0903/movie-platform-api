import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role } from '../schemas/role.schema.js';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto.js';

export interface SystemPermissionGroup {
  resource: string;
  name: string;
  actions: { code: string; label: string }[];
}

@Injectable()
export class PermissionsService {
  constructor(
    @InjectModel(Role.name) private readonly roleModel: Model<Role>,
  ) {}

  async findAllRoles(): Promise<Role[]> {
    return this.roleModel.find().exec();
  }

  async findRoleById(id: string): Promise<Role> {
    const role = await this.roleModel.findById(id).exec();
    if (!role) {
      throw new NotFoundException(`Không tìm thấy vai trò với ID ${id}`);
    }
    return role;
  }

  async createRole(dto: CreateRoleDto): Promise<Role> {
    const existing = await this.roleModel.findOne({ name: dto.name.toLowerCase().trim() }).exec();
    if (existing) {
      throw new BadRequestException(`Vai trò "${dto.name}" đã tồn tại`);
    }

    const role = new this.roleModel({
      name: dto.name.toLowerCase().trim(),
      permissions: dto.permissions || [],
      is_active: dto.is_active !== undefined ? dto.is_active : true,
    });
    return role.save();
  }

  async updateRole(id: string, dto: UpdateRoleDto): Promise<Role> {
    const role = await this.findRoleById(id);

    if (dto.name && dto.name.toLowerCase().trim() !== role.name) {
      if (['admin', 'user'].includes(role.name)) {
        throw new BadRequestException(`Không được phép đổi tên vai trò hệ thống "${role.name}"`);
      }
      const existing = await this.roleModel.findOne({ name: dto.name.toLowerCase().trim() }).exec();
      if (existing) {
        throw new BadRequestException(`Vai trò "${dto.name}" đã tồn tại`);
      }
      role.name = dto.name.toLowerCase().trim();
    }

    if (dto.permissions !== undefined) {
      role.permissions = dto.permissions;
    }

    if (dto.is_active !== undefined) {
      if (role.name === 'admin' && !dto.is_active) {
        throw new BadRequestException('Không được vô hiệu hóa vai trò quản trị tối cao (admin)');
      }
      role.is_active = dto.is_active;
    }

    return role.save();
  }

  async removeRole(id: string): Promise<{ message: string }> {
    const role = await this.findRoleById(id);
    if (['admin', 'user'].includes(role.name)) {
      throw new BadRequestException(`Không thể xóa vai trò mặc định của hệ thống (${role.name})`);
    }

    await this.roleModel.findByIdAndDelete(id).exec();
    return { message: `Đã xóa vai trò "${role.name}" thành công` };
  }

  getAvailablePermissions(): SystemPermissionGroup[] {
    return [
      {
        resource: 'movie',
        name: 'Quản lý Phim',
        actions: [
          { code: 'movie:read', label: 'Xem danh sách & chi tiết phim' },
          { code: 'movie:create', label: 'Thêm phim mới' },
          { code: 'movie:update', label: 'Cập nhật thông tin phim' },
          { code: 'movie:delete', label: 'Xóa phim' },
          { code: 'movie:manage', label: 'Toàn quyền quản lý phim' },
        ],
      },
      {
        resource: 'category',
        name: 'Quản lý Thể loại',
        actions: [
          { code: 'category:read', label: 'Xem thể loại' },
          { code: 'category:create', label: 'Tạo thể loại' },
          { code: 'category:update', label: 'Cập nhật thể loại' },
          { code: 'category:delete', label: 'Xóa thể loại' },
        ],
      },
      {
        resource: 'country',
        name: 'Quản lý Quốc gia',
        actions: [
          { code: 'country:read', label: 'Xem quốc gia' },
          { code: 'country:create', label: 'Tạo quốc gia' },
          { code: 'country:update', label: 'Cập nhật quốc gia' },
          { code: 'country:delete', label: 'Xóa quốc gia' },
        ],
      },
      {
        resource: 'actor',
        name: 'Quản lý Diễn viên',
        actions: [
          { code: 'actor:read', label: 'Xem danh sách diễn viên' },
          { code: 'actor:create', label: 'Thêm diễn viên' },
          { code: 'actor:update', label: 'Cập nhật diễn viên' },
          { code: 'actor:delete', label: 'Xóa diễn viên' },
        ],
      },
      {
        resource: 'crawler',
        name: 'Hệ thống Cào Phim',
        actions: [
          { code: 'crawler:trigger', label: 'Kích hoạt cào phim thủ công' },
          { code: 'crawler:history', label: 'Xem lịch sử cào dữ liệu' },
          { code: 'crawler:manage', label: 'Toàn quyền cấu hình cào' },
        ],
      },
      {
        resource: 'user',
        name: 'Quản lý Người dùng',
        actions: [
          { code: 'user:read', label: 'Xem danh sách tài khoản' },
          { code: 'user:create', label: 'Tạo tài khoản quản trị/thành viên' },
          { code: 'user:update', label: 'Sửa thông tin tài khoản' },
          { code: 'user:delete', label: 'Khóa / xóa tài khoản' },
          { code: 'user:manage', label: 'Toàn quyền quản lý tài khoản' },
        ],
      },
      {
        resource: 'comment',
        name: 'Bình luận & Đánh giá',
        actions: [
          { code: 'comment:read', label: 'Xem bình luận' },
          { code: 'comment:create', label: 'Đăng bình luận' },
          { code: 'comment:delete', label: 'Xóa bình luận' },
          { code: 'comment:manage', label: 'Kiểm duyệt bình luận' },
        ],
      },
      {
        resource: 'report',
        name: 'Báo lỗi Phim',
        actions: [
          { code: 'report:read', label: 'Xem danh sách báo lỗi tập' },
          { code: 'report:update', label: 'Xử lý trạng thái báo lỗi' },
          { code: 'report:delete', label: 'Xóa báo cáo lỗi' },
        ],
      },
      {
        resource: 'cache',
        name: 'Quản lý Bộ nhớ đệm (Redis)',
        actions: [
          { code: 'cache:read', label: 'Xem thống kê & key cache' },
          { code: 'cache:delete', label: 'Xóa key cache chỉ định' },
          { code: 'cache:flush', label: 'Làm rỗng toàn bộ cache hệ thống' },
        ],
      },
      {
        resource: 'role',
        name: 'Phân quyền & Vai trò',
        actions: [
          { code: 'role:read', label: 'Xem danh sách vai trò' },
          { code: 'role:create', label: 'Tạo vai trò mới' },
          { code: 'role:update', label: 'Cập nhật quyền của vai trò' },
          { code: 'role:delete', label: 'Xóa vai trò' },
        ],
      },
    ];
  }
}
