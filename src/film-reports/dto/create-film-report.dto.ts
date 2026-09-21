import { IsString, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateFilmReportDto {
  @ApiProperty({ example: '64f1a2b3c4d5e6f7a8b9c0d1' })
  @IsString()
  movie_id: string;

  @ApiPropertyOptional({ example: 'tap-1' })
  @IsOptional()
  @IsString()
  episode_slug?: string;

  @ApiProperty({ example: 'link_die', enum: ['link_die', 'sai_phim', 'sai_tap', 'sai_phu_de', 'khac'] })
  @IsString()
  @IsIn(['link_die', 'sai_phim', 'sai_tap', 'sai_phu_de', 'khac'])
  issue_type: string;

  @ApiPropertyOptional({ example: 'Link tập 1 bị die, không xem được' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'ngoi-truong-xac-song' })
  @IsOptional()
  @IsString()
  movie_slug?: string;
}