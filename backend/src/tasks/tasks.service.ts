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

  getAll(): Promise<Task[]> {
    return this.tasks.find({ order: { id: 'ASC' } });
  }

  async getOne(id: number): Promise<Task> {
    const task = await this.tasks.findOneBy({ id });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  create(title: string, completed = false): Promise<Task> {
    return this.tasks.save(this.tasks.create({ title, completed }));
  }

  async update(id: number, changes: UpdateTaskDto): Promise<Task> {
    if (changes.title === undefined && changes.completed === undefined) {
      return this.getOne(id);
    }
    const result = await this.tasks
      .createQueryBuilder()
      .update()
      .set(changes)
      .where({ id })
      .returning('*')
      .execute();
    return this.requireReturnedTask((result.raw as Task[])[0]);
  }

  async remove(id: number): Promise<Task> {
    const result = await this.tasks
      .createQueryBuilder()
      .delete()
      .where({ id })
      .returning('*')
      .execute();
    return this.requireReturnedTask((result.raw as Task[])[0]);
  }

  private requireReturnedTask(task: Task | undefined): Task {
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }
}
