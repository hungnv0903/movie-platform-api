import { IsString, IsNumber, IsOptional, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRatingDto {
  @ApiProperty({ example: '64f1a2b3c4d5e6f7a8b9c0d1' })
  @IsString()
  movie_id: string;

  @ApiProperty({ example: 8, minimum: 1, maximum: 10 })
  @IsNumber()
  @Min(1)
  @Max(10)
  score: number;

  @ApiPropertyOptional({ example: 'Phim rất hay, diễn xuất xuất sắc' })
  @IsOptional()
  @IsString()
  content?: string;
}