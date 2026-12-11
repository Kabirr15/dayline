import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

export class SaveFocusCheckpointDto {
  @IsUUID('4')
  attemptId!: string;

  @IsInt()
  @Min(0)
  @Max(86400000)
  remainingMs!: number;

  @IsBoolean()
  completed!: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 240)
  note?: string;
}
