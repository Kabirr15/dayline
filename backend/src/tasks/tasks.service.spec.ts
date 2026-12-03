import { TasksService } from './tasks.service';

describe('TasksService', () => {
  let service: TasksService;

  beforeEach(() => {
    service = new TasksService();
  });

  it('should return all tasks', () => {
    expect(service.getAll()).toHaveLength(2);
  });

  it('should create a task', () => {
    const task = service.create('Learn Prisma');

    expect(task.title).toBe('Learn Prisma');
    expect(task.completed).toBe(false);
    expect(service.getAll()).toHaveLength(3);
  });

  it('should update a task', () => {
    const task = service.update(1, { completed: true });

    expect(task.completed).toBe(true);
  });

  it('should delete a task', () => {
    service.remove(1);

    expect(service.getAll()).toHaveLength(1);
  });

  it('should reject a nonexistent task', () => {
    expect(() => service.getOne(999)).toThrow();
  });
});