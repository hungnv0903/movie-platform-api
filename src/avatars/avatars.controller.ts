import { Controller, Post, Get, Put, Delete, Param, Query, Body, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { AvatarsService } from './avatars.service.js';
import { CreateTypeAvatarDto } from './dto/create-type-avatar.dto.js';
import { UpdateTypeAvatarDto } from './dto/update-type-avatar.dto.js';
import { CreateImgAvatarDto } from './dto/create-img-avatar.dto.js';
import { UpdateImgAvatarDto } from './dto/update-img-avatar.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RoleGuard } from '../auth/role.guard.js';

@ApiTags('avatars')
@Controller('avatars')
export class AvatarsController {
  constructor(private readonly avatarsService: AvatarsService) {}

  // TypeAvatar endpoints
  @Post('types')
  @ApiOperation({ summary: 'Tạo loại avatar mới (Admin)' })
  @ApiBody({ type: CreateTypeAvatarDto })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  createTypeAvatar(@Body() dto: CreateTypeAvatarDto) {
    return this.avatarsService.createTypeAvatar(dto);
  }

  @Get('types')
  @ApiOperation({ summary: 'Lấy danh sách loại avatar' })
  @ApiQuery({ name: 'is_public', required: false, type: Boolean })
  findAllTypeAvatars(@Query('is_public') isPublic?: string) {
    return this.avatarsService.findAllTypeAvatars(isPublic !== undefined ? isPublic === 'true' : undefined);
  }

  @Get('types/:id')
  @ApiOperation({ summary: 'Lấy chi tiết loại avatar' })
  @ApiParam({ name: 'id', required: true })
  findTypeAvatarById(@Param('id') id: string) {
    return this.avatarsService.findTypeAvatarById(id);
  }

  @Put('types/:id')
  @ApiOperation({ summary: 'Cập nhật loại avatar (Admin)' })
  @ApiParam({ name: 'id', required: true })
  @ApiBody({ type: UpdateTypeAvatarDto })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  updateTypeAvatar(@Param('id') id: string, @Body() dto: UpdateTypeAvatarDto) {
    return this.avatarsService.updateTypeAvatar(id, dto);
  }

  @Delete('types/:id')
  @ApiOperation({ summary: 'Xóa loại avatar (Admin)' })
  @ApiParam({ name: 'id', required: true })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  removeTypeAvatar(@Param('id') id: string) {
    return this.avatarsService.removeTypeAvatar(id);
  }

  // ImgAvatar endpoints
  @Post('images')
  @ApiOperation({ summary: 'Tạo avatar mới (Admin)' })
  @ApiBody({ type: CreateImgAvatarDto })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  createImgAvatar(@Body() dto: CreateImgAvatarDto) {
    return this.avatarsService.createImgAvatar(dto);
  }

  @Get('images')
  @ApiOperation({ summary: 'Lấy danh sách avatar' })
  @ApiQuery({ name: 'type_avatar_id', required: false, type: String })
  @ApiQuery({ name: 'is_public', required: false, type: Boolean })
  findAllImgAvatars(@Query('type_avatar_id') typeAvatarId?: string, @Query('is_public') isPublic?: string) {
    return this.avatarsService.findAllImgAvatars(
      typeAvatarId,
      isPublic !== undefined ? isPublic === 'true' : undefined
    );
  }

  @Get('images/:id')
  @ApiOperation({ summary: 'Lấy chi tiết avatar' })
  @ApiParam({ name: 'id', required: true })
  findImgAvatarById(@Param('id') id: string) {
    return this.avatarsService.findImgAvatarById(id);
  }

  @Put('images/:id')
  @ApiOperation({ summary: 'Cập nhật avatar (Admin)' })
  @ApiParam({ name: 'id', required: true })
  @ApiBody({ type: UpdateImgAvatarDto })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  updateImgAvatar(@Param('id') id: string, @Body() dto: UpdateImgAvatarDto) {
    return this.avatarsService.updateImgAvatar(id, dto);
  }

  @Delete('images/:id')
  @ApiOperation({ summary: 'Xóa avatar (Admin)' })
  @ApiParam({ name: 'id', required: true })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RoleGuard)
  removeImgAvatar(@Param('id') id: string) {
    return this.avatarsService.removeImgAvatar(id);
  }

  @Get('random/:typeName')
  @ApiOperation({ summary: 'Lấy avatar ngẫu nhiên theo loại (dùng cho đăng ký user)' })
  @ApiParam({ name: 'typeName', required: true, description: 'Tên loại avatar (VD: Anime, Game, Movie)' })
  getRandomAvatar(@Param('typeName') typeName: string) {
    return this.avatarsService.getRandomAvatarByType(typeName);
  }
}