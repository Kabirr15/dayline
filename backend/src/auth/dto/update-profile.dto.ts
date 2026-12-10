import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches, ValidateIf } from 'class-validator';

export class UpdateProfileDto {
  @ApiProperty({ type: String, minLength: 1, maxLength: 40, nullable: true })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @ValidateIf((_object, value: unknown) => value !== null)
  @IsString()
  @Length(1, 40)
  @Matches(/^[^\p{Cc}]+$/u, { message: 'Nickname must be on one line' })
  nickname!: string | null;
}
