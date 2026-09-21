import { IsString, IsOptional, IsBoolean, IsArray } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePlaylistDto {
  @ApiProperty({ example: 'Phim hành động hay nhất' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Danh sách các phim hành động đánh giá cao' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: ['64f1a2b3c4d5e6f7a8b9c0d1', '64f1a2b3c4d5e6f7a8b9c0d2'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  movies?: string[];

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;
}