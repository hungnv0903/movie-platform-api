import { describe, expect, it } from 'vitest';
import { buildRedisClientOptions } from './redis-config.js';

function makeConfig(values: Record<string, string | undefined>) {
  return {
    get: <T = string>(key: string) => values[key] as T | undefined,
  };
}

describe('buildRedisClientOptions', () => {
  it('supports rediss:// REDIS_URL with TLS auto-enabled (Upstash)', () => {
    const opts = buildRedisClientOptions(
      makeConfig({ REDIS_URL: 'rediss://default:secret@example.upstash.io:6379' }),
    );
    expect(opts.url).toBe('rediss://default:secret@example.upstash.io:6379');
    expect((opts.socket as { tls?: boolean })?.tls).toBe(true);
  });

  it('supports discrete host/port/password with REDIS_TLS=true', () => {
    const opts = buildRedisClientOptions(
      makeConfig({
        REDIS_HOST: 'example.upstash.io',
        REDIS_PORT: '6379',
        REDIS_PASSWORD: 'strong-password',
        REDIS_TLS: 'true',
      }),
    );
    expect((opts.socket as { host?: string; port?: number; tls?: boolean })).toMatchObject({
      host: 'example.upstash.io',
      port: 6379,
      tls: true,
    });
    expect(opts.username).toBe('default');
    expect(opts.password).toBe('strong-password');
  });

  it('falls back to localhost:6379 without TLS for local dev', () => {
    const opts = buildRedisClientOptions(makeConfig({}));
    expect((opts.socket as { host?: string; port?: number; tls?: boolean })).toMatchObject({
      host: 'localhost',
      port: 6379,
    });
    expect((opts.socket as { tls?: boolean })?.tls).toBeUndefined();
    expect(opts.password).toBeUndefined();
  });
});
