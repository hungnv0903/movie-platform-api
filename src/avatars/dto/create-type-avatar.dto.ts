import { IsString, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTypeAvatarDto {
  @ApiProperty({ example: 'Anime' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Avatar phong cách anime' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;
}