import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { Task } from './entities/task.entity';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  const tasks = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };
  const service = new TasksService(tasks as unknown as Repository<Task>);

  beforeEach(() => jest.resetAllMocks());

  it('reads tasks ordered by id', async () => {
    tasks.find.mockResolvedValue([]);
    await expect(service.getAll(7)).resolves.toEqual([]);
    expect(tasks.find).toHaveBeenCalledWith({
      where: { ownerId: 7 },
      order: { id: 'ASC' },
    });
  });

  it('defaults new tasks to incomplete', async () => {
    const task = { ownerId: 7, title: 'Learn TypeORM', completed: false };
    tasks.create.mockReturnValue(task);
    tasks.save.mockResolvedValue(task);
    await expect(service.create(7, task.title)).resolves.toEqual(task);
    expect(tasks.create).toHaveBeenCalledWith(task);
    expect(tasks.save).toHaveBeenCalledWith(task);
  });

  it('rejects a missing task', async () => {
    tasks.findOneBy.mockResolvedValue(null);
    await expect(service.getOne(7, 999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
