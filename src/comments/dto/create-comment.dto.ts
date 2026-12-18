import { IsNotEmpty, IsString, IsOptional, IsNumber, IsMongoId, Min, Max } from 'class-validator';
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

  @ApiPropertyOptional({ example: '64f1a2b3c4d5e6f7a8b9c0d1', description: 'ID bình luận cha (tùy chọn)' })
  @IsOptional()
  @IsMongoId()
  parent_comment_id?: string;
}
