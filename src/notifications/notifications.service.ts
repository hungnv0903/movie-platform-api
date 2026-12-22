import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Notification, NotificationType } from '../schemas/notification.schema.js';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
  ) {}

  async createSafe(input: CreateNotificationInput): Promise<void> {
    if (!input.userId || !Types.ObjectId.isValid(input.userId)) return;
    try {
      await this.notificationModel.create({
        user_id: new Types.ObjectId(input.userId),
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link,
        is_read: false,
      });
    } catch {
      // Never break primary user flows if notification write fails
    }
  }

  async findForUser(userId: string, page = 1, limit = 20) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('ID người dùng không hợp lệ');
    }
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
    const userObjId = new Types.ObjectId(userId);
    const query = { user_id: userObjId };

    const [items, total, unreadCount] = await Promise.all([
      this.notificationModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip((safePage - 1) * safeLimit)
        .limit(safeLimit)
        .lean()
        .exec(),
      this.notificationModel.countDocuments(query).exec(),
      this.notificationModel.countDocuments({ user_id: userObjId, is_read: false }).exec(),
    ]);

    return {
      items,
      total,
      unreadCount,
      page: safePage,
      totalPages: Math.ceil(total / safeLimit) || 1,
    };
  }

  async getUnreadCount(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('ID người dùng không hợp lệ');
    }
    const unreadCount = await this.notificationModel
      .countDocuments({ user_id: new Types.ObjectId(userId), is_read: false })
      .exec();
    return { unreadCount };
  }

  async markRead(userId: string, id: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID thông báo không hợp lệ');
    }
    const item = await this.notificationModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), user_id: new Types.ObjectId(userId) },
        { $set: { is_read: true } },
        { returnDocument: 'after' },
      )
      .exec();
    if (!item) {
      throw new NotFoundException('Không tìm thấy thông báo');
    }
    return item;
  }

  async markAllRead(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new BadRequestException('ID người dùng không hợp lệ');
    }
    const res = await this.notificationModel
      .updateMany(
        { user_id: new Types.ObjectId(userId), is_read: false },
        { $set: { is_read: true } },
      )
      .exec();
    return { success: true, modifiedCount: res.modifiedCount };
  }

  async remove(userId: string, id: string) {
    if (!Types.ObjectId.isValid(userId) || !Types.ObjectId.isValid(id)) {
      throw new BadRequestException('ID thông báo không hợp lệ');
    }
    const item = await this.notificationModel
      .findOneAndDelete({ _id: new Types.ObjectId(id), user_id: new Types.ObjectId(userId) })
      .exec();
    if (!item) {
      throw new NotFoundException('Không tìm thấy thông báo');
    }
    return { success: true };
  }
}
