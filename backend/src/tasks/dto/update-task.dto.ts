import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';
import { TASK_PRIORITIES, type TaskPriority } from '../task-priority';

export class UpdateTaskDto {
  @ValidateIf((_object, value) => value !== undefined)
  @ApiPropertyOptional({ minLength: 1, maxLength: 120 })
  @IsString()
  @Length(1, 120)
  @Matches(/\S/, { message: 'title must contain a non-whitespace character' })
  title?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ApiPropertyOptional({ minLength: 1, maxLength: 240 })
  @IsString()
  @Length(1, 240)
  nextStep?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @ApiPropertyOptional()
  @IsBoolean()
  completed?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @ApiPropertyOptional({ enum: TASK_PRIORITIES })
  @IsIn(TASK_PRIORITIES)
  priority?: TaskPriority;
}
