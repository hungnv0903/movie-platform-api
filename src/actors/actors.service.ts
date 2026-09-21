import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Actor } from '../schemas/actor.schema.js';
import { Movie, MovieSchema } from '../schemas/movie.schema.js';
import { CreateActorDto } from './dto/create-actor.dto.js';
import { UpdateActorDto } from './dto/update-actor.dto.js';

@Injectable()
export class ActorsService {
  constructor(
    @InjectModel(Actor.name) private actorModel: Model<Actor>,
    @InjectModel(Movie.name) private movieModel: Model<Movie>,
  ) {}

  async create(dto: CreateActorDto) {
    const actor = new this.actorModel(dto);
    return actor.save();
  }

  async findAll(page: number = 1, limit: number = 20, isPublic?: boolean) {
    const skip = (page - 1) * limit;
    const query = isPublic !== undefined ? { is_public: isPublic } : {};
    
    const [items, total] = await Promise.all([
      this.actorModel.find(query).skip(skip).limit(limit).sort({ createdAt: -1 }).exec(),
      this.actorModel.countDocuments(query).exec(),
    ]);

    return {
      items,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findBySlug(slug: string) {
    const actor = await this.actorModel.findOne({ slug }).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return actor;
  }

  async findById(id: string) {
    const actor = await this.actorModel.findById(id).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return actor;
  }

  async update(id: string, dto: UpdateActorDto) {
    const actor = await this.actorModel.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return actor;
  }

  async remove(id: string) {
    const actor = await this.actorModel.findByIdAndDelete(id).exec();
    if (!actor) {
      throw new NotFoundException('Không tìm thấy diễn viên');
    }
    return { message: 'Xóa diễn viên thành công' };
  }

  async getMoviesByActor(actorId: string) {
    return this.movieModel
      .find({ actor_refs: new Types.ObjectId(actorId) } as any)
      .populate('category')
      .populate('country')
      .exec();
  }
}