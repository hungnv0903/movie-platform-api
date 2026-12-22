import { afterEach, describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const BASE_ENV: Record<string, string> = {
  MONGODB_URI: 'mongodb://localhost:27017/techfilm',
  JWT_SECRET: 'dev-secret',
  JWT_ACCESS_TOKEN_EXPIRES_IN: '15m',
  JWT_REFRESH_TOKEN_EXPIRES_IN: '7d',
  FILM_API_BASE_URL: 'https://phimapi.com',
  TMDB_API_KEY: 'test-tmdb-key',
  TMDB_BASE_URL: 'https://api.themoviedb.org/3',
  TMDB_IMAGE_BASE_URL: 'https://image.tmdb.org/t/p/w500',
  ADMIN_USERNAME: 'admin',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'StrongPassword!123',
  ADMIN_ROLE: 'admin',
};

const PROD_ENV: Record<string, string> = {
  ...BASE_ENV,
  NODE_ENV: 'production',
  CORS_ORIGINS: 'https://techfilm.example.com,https://admin.techfilm.example.com',
  JWT_SECRET: 'a'.repeat(40),
  JWT_REFRESH_SECRET: 'b'.repeat(40),
  REDIS_PASSWORD: 'redis-strong-password',
};

describe('validateEnv', () => {
  const snapshot = { ...process.env };

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in snapshot)) {
        delete process.env[key];
      }
    }
    Object.assign(process.env, snapshot);
  });

  function setEnv(vars: Record<string, string>) {
    for (const key of Object.keys(process.env)) {
      delete process.env[key];
    }
    Object.assign(process.env, vars);
  }

  it('passes in development with base required vars', () => {
    setEnv({ ...BASE_ENV, NODE_ENV: 'development' });
    expect(validateEnv()).toBe(true);
  });

  it('fails in production when CORS_ORIGINS, JWT_REFRESH_SECRET, or Redis config are missing', () => {
    setEnv({ ...BASE_ENV, NODE_ENV: 'production' });
    expect(() => validateEnv()).toThrow(/CORS_ORIGINS/);
    expect(() => validateEnv()).toThrow(/JWT_REFRESH_SECRET/);

    const envNoRedis: Record<string, string> = { ...PROD_ENV };
    delete envNoRedis.REDIS_PASSWORD;
    delete envNoRedis.REDIS_URL;
    setEnv(envNoRedis);
    expect(() => validateEnv()).toThrow(/REDIS_URL or REDIS_PASSWORD/);
  });

  it('fails in production when secrets are weak, reused, or wildcard CORS is used', () => {
    setEnv({
      ...PROD_ENV,
      JWT_SECRET: 'short',
      JWT_REFRESH_SECRET: 'short',
      REDIS_PASSWORD: 'weak',
      CORS_ORIGINS: '*',
    });
    expect(() => validateEnv()).toThrow(/JWT_SECRET must be at least 32/);
    expect(() => validateEnv()).toThrow(/JWT_REFRESH_SECRET must differ/);
    expect(() => validateEnv()).toThrow(/REDIS_PASSWORD must be at least 12/);
    expect(() => validateEnv()).toThrow(/CORS_ORIGINS/);
  });

  it('fails in production when placeholder values remain', () => {
    setEnv({ ...PROD_ENV, REDIS_PASSWORD: '<your-redis-password>' });
    expect(() => validateEnv()).toThrow(/placeholder/);
  });

  it('passes in production with strong distinct secrets and explicit CORS origins', () => {
    setEnv(PROD_ENV);
    expect(validateEnv()).toBe(true);
  });

  it('allows omitting ADMIN_* vars when SKIP_STARTUP_SEED=true', () => {
    const envWithoutAdmin: Record<string, string> = { ...PROD_ENV, SKIP_STARTUP_SEED: 'true' };
    delete envWithoutAdmin.ADMIN_USERNAME;
    delete envWithoutAdmin.ADMIN_EMAIL;
    delete envWithoutAdmin.ADMIN_PASSWORD;
    delete envWithoutAdmin.ADMIN_ROLE;
    setEnv(envWithoutAdmin);
    expect(validateEnv()).toBe(true);
  });

  it('requires https FRONTEND_URL and BACKEND_PUBLIC_URL in production when OAuth is enabled', () => {
    setEnv({
      ...PROD_ENV,
      GOOGLE_CLIENT_ID: 'google-id',
      GOOGLE_CLIENT_SECRET: 'google-secret',
    });
    expect(() => validateEnv()).toThrow(/FRONTEND_URL/);
    expect(() => validateEnv()).toThrow(/BACKEND_PUBLIC_URL/);

    setEnv({
      ...PROD_ENV,
      GOOGLE_CLIENT_ID: 'google-id',
      GOOGLE_CLIENT_SECRET: 'google-secret',
      FRONTEND_URL: 'https://techfilm.example.com',
      BACKEND_PUBLIC_URL: 'https://api.techfilm.example.com',
    });
    expect(validateEnv()).toBe(true);
  });

  it('accepts rediss:// REDIS_URL without REDIS_PASSWORD in production (Upstash)', () => {
    const envWithUrl: Record<string, string> = {
      ...PROD_ENV,
      REDIS_URL: 'rediss://default:secret@example.upstash.io:6379',
    };
    delete envWithUrl.REDIS_PASSWORD;
    setEnv(envWithUrl);
    expect(validateEnv()).toBe(true);
  });
});
