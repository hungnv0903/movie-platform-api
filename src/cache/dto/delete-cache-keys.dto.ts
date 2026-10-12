import { ArrayNotEmpty, IsArray, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeleteCacheKeysDto {
  @ApiProperty({ example: ['crawler:recent:movies:1', 'crawler:movie:ngoi-truong-xac-song'] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @MaxLength(2000, { each: true })
  keys: string[];
}