import { AddTaskNextStep1780000000005 } from './migrations/1780000000005-add-task-next-step';
import { AddFocusCheckpoints1780000000006 } from './migrations/1780000000006-add-focus-checkpoints';
import { FocusCheckpoint } from '../tasks/entities/focus-checkpoint.entity';
import { BrowserSession } from '../auth/browser-session.entity';
import { AddBrowserSessions1780000000007 } from './migrations/1780000000007-add-browser-sessions';
import { DataSourceOptions } from 'typeorm';
import { Task } from '../tasks/entities/task.entity';
import { User } from '../users/user.entity';
import { CreateTasks1780000000000 } from './migrations/1780000000000-create-tasks';
import { AddTaskOwners1780000000001 } from './migrations/1780000000001-add-task-owners';
import { AddUserNickname1780000000002 } from './migrations/1780000000002-add-user-nickname';
import { AddWorkspaces1780000000003 } from './migrations/1780000000003-add-workspaces';
import { Workspace } from '../workspaces/workspace.entity';
import { AddTaskPriority1780000000004 } from './migrations/1780000000004-add-task-priority';

export function databaseOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [Task, User, Workspace, FocusCheckpoint, BrowserSession],
    migrations: [
      CreateTasks1780000000000,
      AddTaskOwners1780000000001,
      AddUserNickname1780000000002,
      AddWorkspaces1780000000003,
      AddTaskPriority1780000000004,
      AddTaskNextStep1780000000005,
      AddFocusCheckpoints1780000000006,
      AddBrowserSessions1780000000007,
    ],
    synchronize: false,
  };
}
