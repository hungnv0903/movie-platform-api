import { ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import type { SliderMode } from '../../schemas/slider-setting.schema.js';

export class UpdateSliderDto {
  @ApiPropertyOptional({ enum: ['latest', 'manual'], default: 'latest' })
  @IsOptional()
  @IsIn(['latest', 'manual'])
  mode?: SliderMode;

  @ApiPropertyOptional({ minimum: 1, maximum: 12, default: 6 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  limit?: number;

  @ApiPropertyOptional({ type: [String], description: 'Danh sách ID phim theo thứ tự hiển thị' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsString({ each: true })
  movie_ids?: string[];
}
