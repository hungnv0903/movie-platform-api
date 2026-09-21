import { PartialType } from '@nestjs/swagger';
import { CreatePlaylistDto } from './create-playlist.dto.js';

export class UpdatePlaylistDto extends PartialType(CreatePlaylistDto) {}