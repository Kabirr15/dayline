import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';
import { CurrentUser, JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { User } from '../users/user.entity';
import { WorkspacesService } from './workspaces.service';

class CreateWorkspaceDto {
  @ApiProperty({ minLength: 1, maxLength: 48 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 48)
  @Matches(/^[^\p{Cc}]+$/u)
  name!: string;
}

@ApiTags('workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.workspaces.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: User, @Body() body: CreateWorkspaceDto) {
    return this.workspaces.create(user.id, body.name);
  }

  @Delete(':id')
  remove(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.workspaces.remove(user.id, id);
  }
}
