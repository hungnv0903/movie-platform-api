export function getRequiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const REQUIRED_ENV_VARS = [
  'MONGODB_URI',
  'JWT_SECRET',
  'JWT_ACCESS_TOKEN_EXPIRES_IN',
  'JWT_REFRESH_TOKEN_EXPIRES_IN',
  'FILM_API_BASE_URL',
  'TMDB_API_KEY',
  'TMDB_BASE_URL',
  'TMDB_IMAGE_BASE_URL',
];

const SEED_ADMIN_ENV_VARS = [
  'ADMIN_USERNAME',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD',
  'ADMIN_ROLE',
];

const PROD_REQUIRED_ENV_VARS = [
  'CORS_ORIGINS',
  'JWT_REFRESH_SECRET',
];

function isPlaceholder(value: string): boolean {
  const trimmed = value.trim();
  return /^<.*>$/.test(trimmed) || /^(changeme|replace[-_ ]me|your[-_ ].+)$/i.test(trimmed);
}

export function validateEnv() {
  const isProd = process.env.NODE_ENV === 'production';
  const skipStartupSeed = process.env.SKIP_STARTUP_SEED === 'true';
  const required = [
    ...REQUIRED_ENV_VARS,
    ...(skipStartupSeed ? [] : SEED_ADMIN_ENV_VARS),
    ...(isProd ? PROD_REQUIRED_ENV_VARS : []),
  ];

  const missing = required.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (isProd) {
    const errors: string[] = [];

    for (const name of required) {
      const value = process.env[name] ?? '';
      if (isPlaceholder(value)) {
        errors.push(`${name} must not use a placeholder value`);
      }
    }

    const jwtSecret = process.env.JWT_SECRET ?? '';
    const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET ?? '';
    if (jwtSecret.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters in production');
    }
    if (jwtRefreshSecret.length < 32) {
      errors.push('JWT_REFRESH_SECRET must be at least 32 characters in production');
    }
    if (jwtSecret && jwtRefreshSecret && jwtSecret === jwtRefreshSecret) {
      errors.push('JWT_REFRESH_SECRET must differ from JWT_SECRET in production');
    }

    const redisUrl = (process.env.REDIS_URL ?? '').trim();
    const redisPassword = process.env.REDIS_PASSWORD ?? '';
    if (redisUrl) {
      if (isPlaceholder(redisUrl)) {
        errors.push('REDIS_URL must not use a placeholder value');
      } else if (!/^rediss?:\/\//i.test(redisUrl)) {
        errors.push('REDIS_URL must start with redis:// or rediss://');
      }
    } else if (!redisPassword.trim()) {
      errors.push('Either REDIS_URL or REDIS_PASSWORD is required in production');
    } else if (isPlaceholder(redisPassword)) {
      errors.push('REDIS_PASSWORD must not use a placeholder value');
    } else if (redisPassword.length < 12) {
      errors.push('REDIS_PASSWORD must be at least 12 characters in production');
    }

    const origins = (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (origins.length === 0 || origins.includes('*')) {
      errors.push('CORS_ORIGINS must list explicit allowed origins (no wildcard "*")');
    }

    const oauthEnabled = Boolean(
      (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) ||
        (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) ||
        (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    );
    if (oauthEnabled) {
      for (const urlVar of ['FRONTEND_URL', 'BACKEND_PUBLIC_URL'] as const) {
        const val = (process.env[urlVar] ?? '').trim();
        if (!val || isPlaceholder(val)) {
          errors.push(`${urlVar} is required when OAuth is enabled in production`);
        } else if (!val.startsWith('https://')) {
          errors.push(`${urlVar} must use https:// in production when OAuth is enabled`);
        }
      }
    }

    if (errors.length > 0) {
      throw new Error(`Invalid production environment configuration: ${errors.join('; ')}`);
    }
  }

  return true;
}

export function parseDurationMs(value: string | undefined, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const trimmed = String(value).trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const match = trimmed.match(/^(\d+)\s*([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}
