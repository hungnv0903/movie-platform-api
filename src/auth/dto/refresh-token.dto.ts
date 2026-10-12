import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Refresh token (tùy chọn nếu đã có trong cookie)',
    required: false,
  })
  @IsString()
  @IsOptional()
  refresh_token?: string;
}

