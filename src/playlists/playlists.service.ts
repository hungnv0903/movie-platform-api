import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Playlist } from '../schemas/playlist.schema.js';
import { CreatePlaylistDto } from './dto/create-playlist.dto.js';
import { UpdatePlaylistDto } from './dto/update-playlist.dto.js';

@Injectable()
export class PlaylistsService {
  constructor(@InjectModel(Playlist.name) private playlistModel: Model<Playlist>) {}

  private toObjectId(id: string, label = 'ID'): Types.ObjectId {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException(`${label} không hợp lệ`);
    }
    return new Types.ObjectId(id);
  }

  async create(userId: string, dto: CreatePlaylistDto) {
    const playlist = new this.playlistModel({
      user_id: this.toObjectId(userId, 'user_id'),
      name: dto.name,
      description: dto.description,
      movies: dto.movies?.map((m) => this.toObjectId(m, 'movie_id')) || [],
      is_public: dto.is_public || false,
    });
    return playlist.save();
  }

  async findAll(userId: string, isPublic?: boolean) {
    const userObjId = this.toObjectId(userId, 'user_id');
    const query: any = isPublic !== undefined ? { is_public: isPublic } : { user_id: userObjId };
    if (!isPublic) {
      query.user_id = userObjId;
    }
    return this.playlistModel
      .find(query as any)
      .populate('movies', 'name slug poster_url thumb_url')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findById(id: string, userId?: string) {
    const playlistId = this.toObjectId(id, 'ID playlist');
    const query: any = { _id: playlistId };
    if (userId) {
      const userObjId = this.toObjectId(userId, 'user_id');
      query.$or = [{ user_id: userObjId }, { is_public: true }];
    }
    const playlist = await this.playlistModel
      .findOne(query as any)
      .populate('movies', 'name slug poster_url thumb_url episode_current episode_total')
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist');
    }
    return playlist;
  }

  async update(id: string, userId: string, dto: UpdatePlaylistDto) {
    const playlistId = this.toObjectId(id, 'ID playlist');
    const userObjId = this.toObjectId(userId, 'user_id');
    const updateData: any = { ...dto };
    if (dto.movies) {
      updateData.movies = dto.movies.map((m) => this.toObjectId(m, 'movie_id'));
    }
    const playlist = await this.playlistModel
      .findOneAndUpdate({ _id: playlistId, user_id: userObjId } as any, updateData, { returnDocument: 'after' })
      .populate('movies', 'name slug poster_url thumb_url')
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền sửa');
    }
    return playlist;
  }

  async addMovie(id: string, userId: string, movieId: string) {
    const playlistId = this.toObjectId(id, 'ID playlist');
    const userObjId = this.toObjectId(userId, 'user_id');
    const movieObjId = this.toObjectId(movieId, 'ID phim');
    const playlist = await this.playlistModel
      .findOneAndUpdate(
        { _id: playlistId, user_id: userObjId } as any,
        { $addToSet: { movies: movieObjId } },
        { returnDocument: 'after' },
      )
      .populate('movies', 'name slug poster_url thumb_url')
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền sửa');
    }
    return playlist;
  }

  async removeMovie(id: string, userId: string, movieId: string) {
    const playlistId = this.toObjectId(id, 'ID playlist');
    const userObjId = this.toObjectId(userId, 'user_id');
    const movieObjId = this.toObjectId(movieId, 'ID phim');
    const playlist = await this.playlistModel
      .findOneAndUpdate(
        { _id: playlistId, user_id: userObjId } as any,
        { $pull: { movies: movieObjId } },
        { returnDocument: 'after' },
      )
      .populate('movies', 'name slug poster_url thumb_url')
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền sửa');
    }
    return playlist;
  }

  async remove(id: string, userId: string) {
    const playlistId = this.toObjectId(id, 'ID playlist');
    const userObjId = this.toObjectId(userId, 'user_id');
    const playlist = await this.playlistModel
      .findOneAndDelete({ _id: playlistId, user_id: userObjId } as any)
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền xóa');
    }
    return { message: 'Xóa playlist thành công' };
  }
}