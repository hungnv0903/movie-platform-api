import { IsString, IsArray, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRoleDto {
  @ApiProperty({ description: 'Tên vai trò / nhóm quyền', example: 'editor' })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Danh sách mã quyền (resource:action)',
    example: ['movie:read', 'movie:update', 'comment:manage'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];

  @ApiPropertyOptional({ description: 'Trạng thái kích hoạt', default: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateRoleDto {
  @ApiPropertyOptional({ description: 'Tên vai trò / nhóm quyền', example: 'editor' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Danh sách mã quyền (resource:action)',
    example: ['movie:read', 'movie:update'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];

  @ApiPropertyOptional({ description: 'Trạng thái kích hoạt' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
