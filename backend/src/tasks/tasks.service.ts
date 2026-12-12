import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { SaveFocusCheckpointDto } from './dto/save-focus-checkpoint.dto';
import { FocusCheckpoint } from './entities/focus-checkpoint.entity';
import { Task } from './entities/task.entity';
import { WorkspacesService } from '../workspaces/workspaces.service';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    private readonly workspaces: WorkspacesService,
  ) {}

  async getAll(ownerId: number, workspaceId?: number): Promise<Task[]> {
    const where =
      workspaceId === undefined
        ? { ownerId }
        : {
            ownerId,
            workspaceId: await this.workspaces.requireId(ownerId, workspaceId),
          };
    return this.tasks.find({ where, order: { id: 'ASC' } });
  }

  findResumeTask(ownerId: number) {
    return this.tasks
      .createQueryBuilder('task')
      .innerJoin(FocusCheckpoint, 'checkpoint', 'checkpoint.taskId = task.id')
      .where('task.ownerId = :ownerId', { ownerId })
      .andWhere('task.completed = false')
      .andWhere(
        '(task.focusRemainingMs IS NOT NULL OR task.nextStep IS NOT NULL)',
      )
      .orderBy('checkpoint.id', 'DESC')
      .limit(1)
      .getOne();
  }

  async getOne(ownerId: number, id: number): Promise<Task> {
    const task = await this.tasks.findOneBy({ id, ownerId });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async create(
    ownerId: number,
    { title, completed = false, priority = 'medium' }: CreateTaskDto,
    workspaceId?: number,
  ): Promise<Task> {
    const workspace = await this.workspaces.requireId(ownerId, workspaceId);
    try {
      return await this.tasks.save(
        this.tasks.create({
          ownerId,
          title,
          completed,
          priority,
          workspaceId: workspace,
        }),
      );
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { constraint?: string }).constraint ===
          'FK_tasks_workspace_owner'
      ) {
        throw new NotFoundException('Workspace not found');
      }
      throw error;
    }
  }

  async update(
    ownerId: number,
    id: number,
    changes: UpdateTaskDto,
  ): Promise<Task> {
    if (
      changes.title === undefined &&
      changes.completed === undefined &&
      changes.priority === undefined &&
      changes.nextStep === undefined
    ) {
      return this.getOne(ownerId, id);
    }
    const result = await this.tasks
      .createQueryBuilder()
      .update()
      .set(changes.completed ? { ...changes, focusRemainingMs: null } : changes)
      .where({ id, ownerId })
      .returning('*')
      .execute();
    return this.requireReturnedTask((result.raw as Task[])[0]);
  }

  async focusHistory(ownerId: number, id: number) {
    await this.getOne(ownerId, id);
    return this.tasks.manager.find(FocusCheckpoint, {
      where: { taskId: id },
      order: { id: 'DESC' },
    });
  }

  async saveFocusCheckpoint(
    ownerId: number,
    id: number,
    input: SaveFocusCheckpointDto,
  ): Promise<Task> {
    return this.tasks.manager.transaction(async (manager) => {
      const task = await manager.findOne(Task, {
        where: { id, ownerId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!task) throw new NotFoundException('Task not found');

      const existing = await manager.existsBy(FocusCheckpoint, {
        taskId: id,
        attemptId: input.attemptId,
      });
      if (existing) return task;
      if (task.completed)
        throw new ConflictException('This task is already complete');

      await manager.insert(FocusCheckpoint, {
        taskId: id,
        attemptId: input.attemptId,
        note: input.note ?? null,
        remainingMs: input.completed ? 0 : input.remainingMs,
        completed: input.completed,
      });
      task.nextStep = input.note ?? task.nextStep;
      task.focusRemainingMs =
        input.completed || input.remainingMs === 0 ? null : input.remainingMs;
      task.completed = input.completed;
      return manager.save(task);
    });
  }

  async remove(ownerId: number, id: number): Promise<Task> {
    const result = await this.tasks
      .createQueryBuilder()
      .delete()
      .where({ id, ownerId })
      .returning('*')
      .execute();
    return this.requireReturnedTask((result.raw as Task[])[0]);
  }

  private requireReturnedTask(task: Task | undefined): Task {
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }
}
