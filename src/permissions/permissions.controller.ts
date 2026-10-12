import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { PermissionsService } from './permissions.service.js';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';

@ApiTags('permissions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RoleGuard)
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get('roles')
  @ApiOperation({ summary: 'Lấy danh sách tất cả các vai trò / nhóm quyền (Admin)' })
  findAllRoles() {
    return this.permissionsService.findAllRoles();
  }

  @Get('roles/:id')
  @ApiOperation({ summary: 'Lấy chi tiết vai trò theo ID (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của vai trò' })
  findRoleById(@Param('id') id: string) {
    return this.permissionsService.findRoleById(id);
  }

  @Post('roles')
  @ApiOperation({ summary: 'Tạo vai trò mới (Admin)' })
  @ApiBody({ type: CreateRoleDto })
  createRole(@Body() dto: CreateRoleDto) {
    return this.permissionsService.createRole(dto);
  }

  @Put('roles/:id')
  @ApiOperation({ summary: 'Cập nhật thông tin và danh sách quyền của vai trò (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của vai trò' })
  @ApiBody({ type: UpdateRoleDto })
  updateRole(@Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.permissionsService.updateRole(id, dto);
  }

  @Delete('roles/:id')
  @ApiOperation({ summary: 'Xóa vai trò (Admin)' })
  @ApiParam({ name: 'id', required: true, description: 'ID của vai trò' })
  removeRole(@Param('id') id: string) {
    return this.permissionsService.removeRole(id);
  }

  @Get('available-list')
  @ApiOperation({ summary: 'Lấy danh sách tất cả các mã quyền có sẵn trong hệ thống (Admin)' })
  getAvailablePermissions() {
    return this.permissionsService.getAvailablePermissions();
  }
}
