import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { CommentsService } from './comments.service.js';

describe('CommentsService', () => {
  const validCommentId = '507f1f77bcf86cd799439031';
  const ownerId = '507f1f77bcf86cd799439032';
  const otherUserId = '507f1f77bcf86cd799439033';

  let commentModel: any;
  let movieModel: any;
  let service: CommentsService;

  beforeEach(() => {
    commentModel = {
      findById: vi.fn(),
      findByIdAndDelete: vi.fn(),
    };
    movieModel = {
      findOne: vi.fn(),
    };
    service = new CommentsService(commentModel, movieModel);
  });

  it('throws ForbiddenException when non-owner non-admin tries to remove a comment', async () => {
    commentModel.findById.mockResolvedValue({
      _id: validCommentId,
      user_id: { toString: () => ownerId },
    });

    await expect(service.remove(validCommentId, otherUserId, 'user')).rejects.toThrow(
      ForbiddenException,
    );
    expect(commentModel.findByIdAndDelete).not.toHaveBeenCalled();
  });

  it('allows the comment owner to remove their own comment', async () => {
    commentModel.findById.mockResolvedValue({
      _id: validCommentId,
      user_id: { toString: () => ownerId },
    });
    commentModel.findByIdAndDelete.mockResolvedValue({ _id: validCommentId });

    const result = await service.remove(validCommentId, ownerId, 'user');

    expect(commentModel.findByIdAndDelete).toHaveBeenCalledWith(validCommentId);
    expect(result).toEqual({ message: 'Xóa bình luận thành công' });
  });
});
