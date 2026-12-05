import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Task } from './entities/task.entity';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
  ) {}

  getAll(ownerId: number): Promise<Task[]> {
    return this.tasks.find({ where: { ownerId }, order: { id: 'ASC' } });
  }

  async getOne(ownerId: number, id: number): Promise<Task> {
    const task = await this.tasks.findOneBy({ id, ownerId });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  create(ownerId: number, title: string, completed = false): Promise<Task> {
    return this.tasks.save(this.tasks.create({ ownerId, title, completed }));
  }

  async update(
    ownerId: number,
    id: number,
    changes: UpdateTaskDto,
  ): Promise<Task> {
    if (changes.title === undefined && changes.completed === undefined) {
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
