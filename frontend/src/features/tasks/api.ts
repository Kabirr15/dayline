import { z } from "zod";
import { request } from "../../lib/api-client";
export interface Task {
  id: number;
  title: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
  ownerId: number;
}
export const titleSchema = z
  .string()
  .trim()
  .min(1, "Give your task a title.")
  .max(120, "Keep the title to 120 characters.");
export type TaskInput = { title: string; completed?: boolean };
export const tasksApi = {
  list: (signal?: AbortSignal) => request<Task[]>("/tasks", { signal }),
  one: (id: number, signal?: AbortSignal) =>
    request<Task>(`/tasks/${id}`, { signal }),
  create: (input: TaskInput) =>
    request<Task>("/tasks", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: Partial<TaskInput>) =>
    request<Task>(`/tasks/${id}`, {
      method: "PATCH",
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
  return tasks
    .filter(
      (task) =>
        (status === "all" || task.completed === (status === "completed")) &&
        task.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "oldest"
          ? a.id - b.id
          : b.id - a.id,
    );
}
