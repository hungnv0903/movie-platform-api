import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { PlaylistsService } from './playlists.service.js';

describe('PlaylistsService', () => {
  const validPlaylistId = '507f1f77bcf86cd799439011';
  const validUserId = '507f1f77bcf86cd799439012';
  let playlistModel: any;
  let service: PlaylistsService;

  beforeEach(() => {
    playlistModel = {
      findOne: vi.fn(),
      findOneAndUpdate: vi.fn(),
      findOneAndDelete: vi.fn(),
      find: vi.fn(),
    };
    service = new PlaylistsService(playlistModel);
  });

  it('builds proper $or query shape with { user_id } and { is_public: true } in findById', async () => {
    const exec = vi.fn().mockResolvedValue({ _id: validPlaylistId, name: 'Favorites' });
    const populate = vi.fn().mockReturnValue({ exec });
    playlistModel.findOne.mockReturnValue({ populate });

    const res = await service.findById(validPlaylistId, validUserId);

    expect(res).toEqual({ _id: validPlaylistId, name: 'Favorites' });
    const queryArg = playlistModel.findOne.mock.calls[0][0];
    expect(queryArg._id).toEqual(new Types.ObjectId(validPlaylistId));
    expect(queryArg.$or).toEqual([
      { user_id: new Types.ObjectId(validUserId) },
      { is_public: true },
    ]);
  });

  it('throws BadRequestException on invalid playlist ObjectId', async () => {
    await expect(service.findById('not-an-object-id', validUserId)).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.remove('bad-id', validUserId)).rejects.toThrow(BadRequestException);
    await expect(service.addMovie(validPlaylistId, validUserId, 'bad-movie-id')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws NotFoundException when playlist does not exist', async () => {
    const exec = vi.fn().mockResolvedValue(null);
    const populate = vi.fn().mockReturnValue({ exec });
    playlistModel.findOne.mockReturnValue({ populate });

    await expect(service.findById(validPlaylistId, validUserId)).rejects.toThrow(
      NotFoundException,
    );
  });
});
