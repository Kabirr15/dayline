import { Injectable, NotFoundException } from '@nestjs/common';

export interface Task {
  id: number;
  title: string;
  completed: boolean;
}

@Injectable()
export class TasksService {
  private nextId = 3;

  private tasks: Task[] = [
    { id: 1, title: 'Learn NestJS', completed: false },
    { id: 2, title: 'Learn React', completed: false },
  ];

  getAll(): Task[] {
    return this.tasks;
  }

  getOne(id: number): Task {
    const task = this.tasks.find((task) => task.id === id);

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  create(title: string): Task {
    const task: Task = {
      id: this.nextId++,
      title,
      completed: false,
    };

    this.tasks.push(task);
    return task;
  }

  update(
    id: number,
    changes: { title?: string; completed?: boolean },
  ): Task {
    const task = this.getOne(id);

    if (changes.title !== undefined) {
      task.title = changes.title;
    }

    if (changes.completed !== undefined) {
      task.completed = changes.completed;
    }

    return task;
  }

  remove(id: number): Task {
    const task = this.getOne(id);

    this.tasks = this.tasks.filter((task) => task.id !== id);

    return task;
  }
}