import { IsString, IsNumber, IsOptional, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateWatchHistoryDto {
  @ApiProperty({ example: '64f1a2b3c4d5e6f7a8b9c0d1' })
  @IsString()
  movie_id: string;

  @ApiProperty({ example: 'tap-1' })
  @IsString()
  episode_slug: string;

  @ApiPropertyOptional({ example: 'Vietsub' })
  @IsOptional()
  @IsString()
  server_name?: string;

  @ApiProperty({ example: 1200 })
  @IsNumber()
  @Min(0)
  progress_seconds: number;

  @ApiProperty({ example: 7200 })
  @IsNumber()
  @Min(0)
  total_duration: number;

  @ApiPropertyOptional({ example: 'ngoi-truong-xac-song' })
  @IsOptional()
  @IsString()
  movie_slug?: string;
}