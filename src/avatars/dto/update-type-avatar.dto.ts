import { PartialType } from '@nestjs/swagger';
import { CreateTypeAvatarDto } from './create-type-avatar.dto.js';

export class UpdateTypeAvatarDto extends PartialType(CreateTypeAvatarDto) {}