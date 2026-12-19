import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  IsNumber,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EpisodeDataDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  slug: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  filename?: string;

  @ApiProperty()
  @IsString()
  link_embed: string;

  @ApiProperty()
  @IsString()
  link_m3u8: string;
}

export class ServerEpisodeDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  server_name: string;

  @ApiProperty({ type: [EpisodeDataDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EpisodeDataDto)
  server_data: EpisodeDataDto[];
}

export class CreateMovieDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  slug: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  origin_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  thumb_url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  poster_url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  backdrop_url?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  galleries?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_public?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_copyright?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sub_docquyen?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  chieurap?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  trailer_url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  time?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  episode_current?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  episode_total?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  quality?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lang?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notify?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  showtimes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  year?: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  actor?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  actor_refs?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  director?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  category?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  country?: string[];

  @ApiPropertyOptional({ type: [ServerEpisodeDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ServerEpisodeDto)
  episodes?: ServerEpisodeDto[];
}
