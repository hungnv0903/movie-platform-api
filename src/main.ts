import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { Request, Response, NextFunction } from 'express';
import { AppModule } from './app.module.js';
import { validateEnv } from './config/env.js';

async function bootstrap() {
  validateEnv();

  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const isProd = process.env.NODE_ENV === 'production';

  // Trust reverse proxy headers (Nginx/Caddy/Cloudflare) so ThrottlerGuard tracks real client IP
  const rawTrustProxy = process.env.TRUST_PROXY?.trim();
  if (rawTrustProxy === 'false' || rawTrustProxy === '0') {
    app.set('trust proxy', false);
  } else if (rawTrustProxy && /^\d+$/.test(rawTrustProxy)) {
    app.set('trust proxy', Number(rawTrustProxy));
  } else if (rawTrustProxy === 'true' || isProd) {
    app.set('trust proxy', 1);
  }
  const defaultDevOrigins = [
    'http://localhost:3001',
    'http://localhost:3005',
    'http://localhost:3000',
  ];
  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : isProd
      ? []
      : defaultDevOrigins;

  // Cho phép gọi API từ frontend (CORS)
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  });

  // Basic security headers middleware
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
  });

  // Cookie parser để đọc cookie từ request
  app.use(cookieParser());

  // Bật validation tự động cho toàn bộ các DTO
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const enableSwagger = !isProd || process.env.ENABLE_SWAGGER === 'true';
  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle('API Docs - Phim Mới (Motphimchill Clone)')
      .setDescription('Tài liệu API cho dự án website phim trực tuyến. Chứa các endpoint lấy danh sách phim, tìm kiếm, đăng nhập, và bình luận.')
      .setVersion('1.0')
      .addTag('movies', 'Các API liên quan đến Phim')
      .addTag('categories', 'Các API liên quan đến Thể loại')
      .addTag('countries', 'Các API liên quan đến Quốc gia')
      .addTag('auth', 'Các API Xác thực người dùng')
      .addTag('comments', 'Các API Bình luận & Đánh giá phim')
      .addBearerAuth() // Hỗ trợ test Token (JWT) trực tiếp trên giao diện
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const configService = app.get(ConfigService);
  const port = Number(configService.get<string>('PORT') || 3000);
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  if (enableSwagger) {
    console.log(`Swagger Docs is running on: http://localhost:${port}/api/docs`);
  }
}
void bootstrap();
