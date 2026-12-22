import { z } from "zod";
import { request } from "../../lib/api-client";
export const taskPriorities = ["high", "medium", "low"] as const;
export const prioritySchema = z.enum(taskPriorities);
export type TaskPriority = z.infer<typeof prioritySchema>;
export const priorityLabels: Record<TaskPriority, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};
export interface Task {
  id: number;
  title: string;
  nextStep: string | null;
  focusRemainingMs: number | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
  ownerId: number;
  workspaceId: number;
  priority: TaskPriority;
}
export const titleSchema = z
  .string()
  .trim()
  .min(1, "Give your task a title.")
  .max(120, "Keep the title to 120 characters.");
export type TaskInput = {
  title: string;
  completed?: boolean;
  priority?: TaskPriority;
};
export const resumeTaskKey = ["resume-task"] as const;
export const taskListKey = (workspaceId: number) =>
  ["tasks", workspaceId] as const;
export type TaskChanges = Partial<TaskInput> & { nextStep?: string };
export type FocusCheckpointInput = {
  attemptId: string;
  remainingMs: number;
  completed: boolean;
  note?: string;
};
export type FocusCheckpoint = {
  id: number;
  remainingMs: number;
  completed: boolean;
  note: string | null;
  createdAt: string;
};
export const focusHistoryKey = (taskId: number) =>
  ["focus-checkpoints", taskId] as const;
const workspaceTasksPath = (workspaceId: number) =>
  `/tasks?workspaceId=${workspaceId}`;
export const tasksApi = {
  resume: (signal?: AbortSignal) =>
    request<{ task: Task | null }>("/tasks/resume", { signal }),
  list: (workspaceId: number, signal?: AbortSignal) =>
    request<Task[]>(workspaceTasksPath(workspaceId), { signal }),
  one: (id: number, signal?: AbortSignal) =>
    request<Task>(`/tasks/${id}`, { signal }),
  create: (workspaceId: number, input: TaskInput) =>
    request<Task>(workspaceTasksPath(workspaceId), {
      method: "POST",
      body: JSON.stringify(input),
    }),
  update: (id: number, input: TaskChanges) =>
    request<Task>(`/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  focusHistory: (id: number, signal?: AbortSignal) =>
    request<FocusCheckpoint[]>(`/tasks/${id}/focus-checkpoints`, { signal }),
  saveFocusCheckpoint: (id: number, input: FocusCheckpointInput) =>
    request<Task>(`/tasks/${id}/focus-checkpoints`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  remove: (id: number) => request<Task>(`/tasks/${id}`, { method: "DELETE" }),
};
export function selectTasks(
  tasks: Task[],
  status: string,
  search: string,
  sort: string,
) {
  const searchTerm = search.trim().toLocaleLowerCase();
  return tasks
    .filter(
      (task) =>
        (status === "all" || task.completed === (status === "completed")) &&
        (!searchTerm ||
          task.title.toLocaleLowerCase().includes(searchTerm) ||
          task.nextStep?.toLocaleLowerCase().includes(searchTerm)),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "oldest"
          ? a.id - b.id
          : sort === "priority"
            ? taskPriorities.indexOf(a.priority) -
                taskPriorities.indexOf(b.priority) || b.id - a.id
            : b.id - a.id,
    );
}
