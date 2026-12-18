import { IsNumber, IsOptional, IsString, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRatingDto {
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
