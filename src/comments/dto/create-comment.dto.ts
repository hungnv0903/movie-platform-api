import { IsNotEmpty, IsString, IsOptional, IsNumber, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCommentDto {
  @ApiProperty({ example: 'ngoi-truong-xac-song', description: 'Slug của bộ phim' })
  @IsString()
  @IsNotEmpty()
  movie_slug: string;

  @ApiProperty({ example: 'Phim hay lắm, diễn xuất tốt!', description: 'Nội dung bình luận' })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({ example: 8, description: 'Điểm đánh giá từ 1 đến 10 (tùy chọn)' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  rating?: number;
}
