import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';

export class UpdateTaskDto {
  @ValidateIf((_object, value) => value !== undefined)
  @ApiPropertyOptional({ minLength: 1, maxLength: 120 })
  @IsString()
  @Length(1, 120)
  @Matches(/\S/, { message: 'title must contain a non-whitespace character' })
  title?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @ApiPropertyOptional()
  @IsBoolean()
  completed?: boolean;
}
