import { DataSourceOptions } from 'typeorm';
import { Task } from '../tasks/entities/task.entity';
import { CreateTasks1780000000000 } from './migrations/1780000000000-create-tasks';

export function databaseOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [Task],
    migrations: [CreateTasks1780000000000],
    synchronize: false,
  };
}
