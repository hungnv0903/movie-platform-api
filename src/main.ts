import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Cho phép gọi API từ frontend (CORS)
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // Cookie parser để đọc cookie từ request
  app.use(cookieParser());

  // Bật validation tự động cho toàn bộ các DTO
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // Cấu hình Swagger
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

  const configService = app.get(ConfigService);
  const port = Number(configService.getOrThrow<string>('PORT'));
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
  console.log(`Swagger Docs is running on: http://localhost:${port}/api/docs`);
}
bootstrap();
