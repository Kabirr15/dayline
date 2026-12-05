import { ApiProperty } from '@nestjs/swagger';

export class UserResponse {
  @ApiProperty()
  id!: number;
  @ApiProperty({ format: 'email' })
  email!: string;
  @ApiProperty()
  createdAt!: Date;
  @ApiProperty()
  updatedAt!: Date;
}

export class TokenResponse {
  @ApiProperty()
  accessToken!: string;
}
