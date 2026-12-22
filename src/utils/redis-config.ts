import type { ConfigService } from '@nestjs/config';
import type { RedisClientOptions } from 'redis';

/**
 * Build node-redis v4 client options from either REDIS_URL (e.g. Upstash rediss://...)
 * or discrete REDIS_HOST / REDIS_PORT / REDIS_PASSWORD / REDIS_TLS env vars.
 */
export function buildRedisClientOptions(
  configService: Pick<ConfigService, 'get'>,
): RedisClientOptions {
  const redisUrl = configService.get<string>('REDIS_URL')?.trim();
  const tlsFlag = configService.get<string>('REDIS_TLS')?.trim().toLowerCase();

  if (redisUrl) {
    const useTls = tlsFlag === 'true' || tlsFlag === '1' || redisUrl.startsWith('rediss://');
    return {
      url: redisUrl,
      socket: {
        ...(useTls ? { tls: true as const } : {}),
        connectTimeout: 5000,
      },
    };
  }

  const host = configService.get<string>('REDIS_HOST')?.trim() || 'localhost';
  const port = Number(configService.get<string>('REDIS_PORT') || 6379);
  const password = configService.get<string>('REDIS_PASSWORD') || undefined;
  const username = configService.get<string>('REDIS_USERNAME')?.trim() || 'default';
  const useTls = tlsFlag === 'true' || tlsFlag === '1';

  return {
    socket: {
      host,
      port,
      ...(useTls ? { tls: true as const } : {}),
      connectTimeout: 5000,
    },
    ...(password ? { username, password } : {}),
  };
}
