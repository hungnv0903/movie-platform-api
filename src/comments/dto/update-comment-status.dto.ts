import { IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateCommentStatusDto {
  @ApiProperty({ example: true, description: 'Trạng thái duyệt bình luận' })
  @IsBoolean()
  is_approved: boolean;
}
