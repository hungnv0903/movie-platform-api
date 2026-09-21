import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Playlist } from '../schemas/playlist.schema.js';
import { CreatePlaylistDto } from './dto/create-playlist.dto.js';
import { UpdatePlaylistDto } from './dto/update-playlist.dto.js';

@Injectable()
export class PlaylistsService {
  constructor(@InjectModel(Playlist.name) private playlistModel: Model<Playlist>) {}

  private toObjectId(id: string): Types.ObjectId {
    return new Types.ObjectId(id);
  }

  async create(userId: string, dto: CreatePlaylistDto) {
    const playlist = new this.playlistModel({
      user_id: this.toObjectId(userId),
      name: dto.name,
      description: dto.description,
      movies: dto.movies?.map(m => this.toObjectId(m)) || [],
      is_public: dto.is_public || false,
    });
    return playlist.save();
  }

  async findAll(userId: string, isPublic?: boolean) {
    const query: any = isPublic !== undefined ? { is_public: isPublic } : { user_id: userId as any };
    if (!isPublic) {
      query.user_id = userId as any;
    }
    return this.playlistModel
      .find(query as any)
      .populate('movies', 'name slug poster_url thumb_url')
      .sort({ createdAt: -1 })
      .exec();
  }

  async findById(id: string, userId?: string) {
    const query: any = { _id: id as any };
    if (userId) {
      query.$or = [userId as any, { is_public: true }];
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
    const playlist = await this.playlistModel
      .findOneAndUpdate({ _id: id as any, user_id: userId as any }, dto, { new: true })
      .populate('movies', 'name slug poster_url thumb_url')
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền sửa');
    }
    return playlist;
  }

  async addMovie(id: string, userId: string, movieId: string) {
    const playlist = await this.playlistModel
      .findOneAndUpdate(
        { _id: id as any, user_id: userId as any },
        { $addToSet: { movies: movieId as any } },
        { new: true }
      )
      .populate('movies', 'name slug poster_url thumb_url')
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền sửa');
    }
    return playlist;
  }

  async removeMovie(id: string, userId: string, movieId: string) {
    const playlist = await this.playlistModel
      .findOneAndUpdate(
        { _id: id as any, user_id: userId as any },
        { $pull: { movies: movieId as any } },
        { new: true }
      )
      .populate('movies', 'name slug poster_url thumb_url')
      .exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền sửa');
    }
    return playlist;
  }

  async remove(id: string, userId: string) {
    const playlist = await this.playlistModel.findOneAndDelete({ _id: id as any, user_id: userId as any }).exec();
    if (!playlist) {
      throw new NotFoundException('Không tìm thấy playlist hoặc bạn không có quyền xóa');
    }
    return { message: 'Xóa playlist thành công' };
  }
}