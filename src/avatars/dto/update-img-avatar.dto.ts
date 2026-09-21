import { PartialType } from '@nestjs/swagger';
import { CreateImgAvatarDto } from './create-img-avatar.dto.js';

export class UpdateImgAvatarDto extends PartialType(CreateImgAvatarDto) {}