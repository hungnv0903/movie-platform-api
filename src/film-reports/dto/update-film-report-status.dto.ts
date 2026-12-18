import { IsIn, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateFilmReportStatusDto {
  @ApiProperty({ example: 'resolved', enum: ['pending', 'resolved', 'ignored'] })
  @IsString()
  @IsIn(['pending', 'resolved', 'ignored'])
  status: 'pending' | 'resolved' | 'ignored';
}
