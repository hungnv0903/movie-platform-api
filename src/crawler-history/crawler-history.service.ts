import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CrawlerHistory } from '../schemas/crawler-history.schema.js';

@Injectable()
export class CrawlerHistoryService {
  constructor(
    @InjectModel(CrawlerHistory.name) private historyModel: Model<CrawlerHistory>,
  ) {}

  async create(data: Partial<CrawlerHistory>) {
    const doc = await this.historyModel.create(data);
    return doc;
  }

  async findAll(page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.historyModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      this.historyModel.countDocuments().exec(),
    ]);
    return { page, limit, total, totalPages: Math.ceil(total / limit), data };
  }

  async getDashboard() {
    const totalRuns = await this.historyModel.countDocuments().exec();
    const successful = await this.historyModel.countDocuments({ is_success: true }).exec();
    const failed = await this.historyModel.countDocuments({ is_success: false }).exec();
    const avgDuration = await this.historyModel.aggregate([
      { $match: { duration_ms: { $exists: true } } },
      { $group: { _id: null, avg: { $avg: '$duration_ms' }, max: { $max: '$duration_ms' } } },
    ]);
    return {
      totalRuns,
      successful,
      failed,
      avgDurationMs: avgDuration[0]?.avg ? Math.round(avgDuration[0].avg) : 0,
      maxDurationMs: avgDuration[0]?.max || 0,
    };
  }
}
