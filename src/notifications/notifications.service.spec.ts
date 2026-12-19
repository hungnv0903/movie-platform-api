import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { NotificationsService } from './notifications.service.js';

function makeQuery(result: unknown) {
  return {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(result),
  };
}

describe('NotificationsService', () => {
  it('lists notifications with total and unread count', async () => {
    const userId = new Types.ObjectId().toString();
    const items = [{ _id: new Types.ObjectId(), title: 'Reply', is_read: false }];
    const model = {
      find: vi.fn().mockReturnValue(makeQuery(items)),
      countDocuments: vi
        .fn()
        .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(3) })
        .mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(2) }),
    };

    const service = new NotificationsService(model as never);
    const res = await service.findForUser(userId, 1, 10);

    expect(res.items).toEqual(items);
    expect(res.total).toBe(3);
    expect(res.unreadCount).toBe(2);
  });

  it('rejects invalid ids in markRead and throws NotFoundException when missing', async () => {
    const userId = new Types.ObjectId().toString();
    const model = {
      findOneAndUpdate: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(null) }),
    };

    const service = new NotificationsService(model as never);
    await expect(service.markRead(userId, 'bad-id')).rejects.toThrow(BadRequestException);
    await expect(service.markRead(userId, new Types.ObjectId().toString())).rejects.toThrow(
      NotFoundException,
    );
  });

  it('marks all unread notifications as read', async () => {
    const userId = new Types.ObjectId().toString();
    const model = {
      updateMany: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue({ modifiedCount: 4 }) }),
    };

    const service = new NotificationsService(model as never);
    const res = await service.markAllRead(userId);

    expect(res).toEqual({ success: true, modifiedCount: 4 });
  });

  it('createSafe ignores invalid userIds and swallows write errors', async () => {
    const create = vi.fn().mockRejectedValue(new Error('DB down'));
    const service = new NotificationsService({ create } as never);

    await service.createSafe({ userId: 'invalid', type: 'system', title: 'T', message: 'M' });
    expect(create).not.toHaveBeenCalled();

    await service.createSafe({
      userId: new Types.ObjectId().toString(),
      type: 'comment_reply',
      title: 'T',
      message: 'M',
    });
    expect(create).toHaveBeenCalledTimes(1);
  });
});
