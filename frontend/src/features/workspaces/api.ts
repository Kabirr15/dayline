import { request } from "../../lib/api-client";

export interface Workspace {
  id: number;
  name: string;
  isDefault: boolean;
}

export const workspaceKey = ["workspaces"] as const;

export const workspacesApi = {
  list: (signal?: AbortSignal) =>
    request<Workspace[]>("/workspaces", { signal }),
  create: (name: string) =>
    request<Workspace>("/workspaces", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  remove: (id: number) =>
    request<{ id: number; personalId: number; movedTasks: number }>(
      `/workspaces/${id}`,
      { method: "DELETE" },
    ),
};
