import { Injectable, Logger, OnModuleDestroy, BadGatewayException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

type AdminRedisClient = ReturnType<typeof createClient>;

export interface CacheInfo {
  connected: boolean;
  redis_version: string;
  uptime_seconds: number;
  used_memory: number;
  used_memory_human: string;
  maxmemory: number;
  maxmemory_human: string;
  db_size: number;
  keyspace_hits: number;
  keyspace_misses: number;
  hit_rate: number;
}

export interface CacheKeyItem {
  key: string;
  ttl: number; // -1: không hết hạn, -2: không tồn tại
  type: string;
}

@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private client: AdminRedisClient | null = null;

  constructor(private readonly configService: ConfigService) {}

  private createClientInstance(): AdminRedisClient {
    const host = this.configService.get<string>('REDIS_HOST') || 'localhost';
    const port = Number(this.configService.get<string>('REDIS_PORT') || 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD') || undefined;

    const client = createClient({
      socket: {
        host,
        port,
        connectTimeout: 5000,
      },
      ...(password ? { username: 'default', password } : {}),
    });
    client.on('error', (error) => {
      this.logger.error(`Redis admin client error: ${error.message}`);
    });
    return client;
  }

  private async getClient(): Promise<AdminRedisClient> {
    if (!this.client) {
      this.client = this.createClientInstance();
    }
    if (!this.client.isOpen) {
      try {
        await this.client.connect();
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`Không thể kết nối Redis: ${message}`);
        throw new BadGatewayException(`Không thể kết nối Redis: ${message}`);
      }
    }
    return this.client;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client?.isOpen) {
      await this.client.quit().catch(() => undefined);
    }
  }

  async getInfo(): Promise<CacheInfo> {
    const client = await this.getClient();
    try {
      const [info, dbSize] = await Promise.all([client.info(), client.dbSize()]);
      const parsed: Record<string, string> = {};
      for (const line of info.split('\n')) {
        const idx = line.indexOf(':');
        if (idx > 0) {
          parsed[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
        }
      }
      const hits = Number(parsed['keyspace_hits'] || 0);
      const misses = Number(parsed['keyspace_misses'] || 0);
      const total = hits + misses;
      return {
        connected: true,
        redis_version: parsed['redis_version'] || '',
        uptime_seconds: Number(parsed['uptime_in_seconds'] || 0),
        used_memory: Number(parsed['used_memory'] || 0),
        used_memory_human: parsed['used_memory_human'] || '0B',
        maxmemory: Number(parsed['maxmemory'] || 0),
        maxmemory_human: parsed['maxmemory_human'] || '0B',
        db_size: dbSize,
        keyspace_hits: hits,
        keyspace_misses: misses,
        hit_rate: total > 0 ? Math.round((hits / total) * 10000) / 100 : 100,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Lỗi khi đọc thông tin Redis: ${message}`);
      throw new BadGatewayException(`Lỗi khi đọc thông tin Redis: ${message}`);
    }
  }

  async getKeys(pattern: string = '*', limit: number = 100): Promise<CacheKeyItem[]> {
    const client = await this.getClient();
    try {
      const parsedLimit = Number.isFinite(limit) ? Math.trunc(limit) : 100;
      const capped = Math.min(Math.max(parsedLimit, 1), 500);
      const keys: string[] = [];
      let cursor = 0;
      do {
        const result = await client.scan(cursor, { MATCH: pattern, COUNT: 200 });
        cursor = result.cursor;
        keys.push(...result.keys);
      } while (cursor !== 0 && keys.length < capped);

      const targetKeys = keys.slice(0, capped);
      if (targetKeys.length === 0) {
        return [];
      }

      const pipeline = client.multi();
      for (const key of targetKeys) {
        pipeline.ttl(key);
        pipeline.type(key);
      }
      const replies = await pipeline.execAsPipeline();

      return targetKeys.map((key, index) => {
        const ttlReply = replies?.[index * 2];
        const typeReply = replies?.[index * 2 + 1];
        return {
          key,
          ttl: typeof ttlReply === 'number' ? ttlReply : -2,
          type: typeof typeReply === 'string' ? typeReply : '',
        };
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Lỗi khi liệt kê key cache: ${message}`);
      throw new BadGatewayException(`Lỗi khi liệt kê key cache: ${message}`);
    }
  }

  async deleteKeys(keys: string[]): Promise<{ deleted: number }> {
    if (!keys || keys.length === 0) {
      return { deleted: 0 };
    }
    const client = await this.getClient();
    try {
      const deleted = await client.del(keys);
      this.logger.warn(`Đã xóa ${deleted} key cache theo yêu cầu admin`);
      return { deleted };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Lỗi khi xóa key cache: ${message}`);
      throw new BadGatewayException(`Lỗi khi xóa key cache: ${message}`);
    }
  }

  async flushAll(): Promise<{ flushed: boolean; message: string }> {
    const client = await this.getClient();
    try {
      await client.flushDb();
      this.logger.warn('Redis cache đã được flush toàn bộ (FLUSHDB) bởi admin');
      return { flushed: true, message: 'Đã xóa toàn bộ cache' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Lỗi khi flush cache: ${message}`);
      throw new BadGatewayException(`Lỗi khi flush cache: ${message}`);
    }
  }
}