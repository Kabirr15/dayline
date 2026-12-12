import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard, CurrentUser } from '../auth/guards/jwt-auth.guard';
import type { User } from '../users/user.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { SaveFocusCheckpointDto } from './dto/save-focus-checkpoint.dto';
import { TaskIdPipe } from './task-id.pipe';
import { TasksService } from './tasks.service';
import { Task } from './entities/task.entity';

@ApiTags('tasks')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiBadRequestResponse()
@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @ApiQuery({ name: 'workspaceId', type: Number, required: false })
  @ApiOkResponse({ type: [Task] })
  getAll(
    @CurrentUser() user: User,
    @Query('workspaceId', new ParseIntPipe({ optional: true }))
    workspaceId?: number,
  ) {
    return this.tasks.getAll(user.id, workspaceId);
  }

  @Get('resume')
  async resumeTask(@CurrentUser() user: User) {
    return { task: await this.tasks.findResumeTask(user.id) };
  }

  @Get(':id')
  @ApiOkResponse({ type: Task })
  @ApiNotFoundResponse()
  getOne(@CurrentUser() user: User, @Param('id', TaskIdPipe) id: number) {
    return this.tasks.getOne(user.id, id);
  }

  @Post()
  @ApiQuery({ name: 'workspaceId', type: Number, required: false })
  @ApiCreatedResponse({ type: Task })
  create(
    @CurrentUser() user: User,
    @Body() body: CreateTaskDto,
    @Query('workspaceId', new ParseIntPipe({ optional: true }))
    workspaceId?: number,
  ) {
    return this.tasks.create(user.id, body, workspaceId);
  }

  @Get(':id/focus-checkpoints')
  focusHistory(@CurrentUser() user: User, @Param('id', TaskIdPipe) id: number) {
    return this.tasks.focusHistory(user.id, id);
  }

  @Post(':id/focus-checkpoints')
  @ApiCreatedResponse({ type: Task })
  saveFocusCheckpoint(
    @CurrentUser() user: User,
    @Param('id', TaskIdPipe) id: number,
    @Body() body: SaveFocusCheckpointDto,
  ) {
    return this.tasks.saveFocusCheckpoint(user.id, id, body);
  }

  @Patch(':id')
  @ApiOkResponse({ type: Task })
  @ApiNotFoundResponse()
  update(
    @CurrentUser() user: User,
    @Param('id', TaskIdPipe) id: number,
    @Body() body: UpdateTaskDto,
  ) {
    return this.tasks.update(user.id, id, body);
  }

  @Delete(':id')
  @ApiOkResponse({ type: Task })
  @ApiNotFoundResponse()
  remove(@CurrentUser() user: User, @Param('id', TaskIdPipe) id: number) {
    return this.tasks.remove(user.id, id);
  }
}
