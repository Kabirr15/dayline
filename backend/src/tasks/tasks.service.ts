import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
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
      changes.priority === undefined
    ) {
      return this.getOne(ownerId, id);
    }
    const result = await this.tasks
      .createQueryBuilder()
      .update()
      .set(changes)
      .where({ id, ownerId })
      .returning('*')
      .execute();
    return this.requireReturnedTask((result.raw as Task[])[0]);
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
