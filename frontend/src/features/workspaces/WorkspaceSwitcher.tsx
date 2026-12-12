import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Modal } from "../../components/Modal";
import { ApiError } from "../../lib/api-client";
import { resumeTaskKey, taskListKey } from "../tasks/api";
import { workspaceKey, workspacesApi, type Workspace } from "./api";

export function WorkspaceSwitcher({
  workspaces,
  active,
  select,
}: {
  workspaces: Workspace[];
  active: Workspace;
  select: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState<Workspace | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [error, setError] = useState("");
  const client = useQueryClient();
  const create = useMutation({
    mutationFn: workspacesApi.create,
    onSuccess: (workspace) => {
      client.setQueryData<Workspace[]>(workspaceKey, (previous) => [
        ...(previous ?? []),
        workspace,
      ]);
      void client.invalidateQueries({ queryKey: workspaceKey });
      select(workspace.id);
      setOpen(false);
    },
    onError: (failure) => {
      setError(
        failure instanceof ApiError && failure.status === 409
          ? "You already have a workspace with that name."
          : failure.message,
      );
    },
  });
  const remove = useMutation({
    mutationFn: workspacesApi.remove,
    onSuccess: ({ id, personalId, movedTasks }) => {
      client.setQueryData<Workspace[]>(workspaceKey, (previous) =>
        previous?.filter((workspace) => workspace.id !== id),
      );
      select(personalId);
      setDeleting(null);
      client.removeQueries({ queryKey: taskListKey(id) });
      void client.invalidateQueries({ queryKey: resumeTaskKey });
      void client.invalidateQueries({ queryKey: taskListKey(personalId) });
      void client.invalidateQueries({ queryKey: ["task"] });
      void client.invalidateQueries({ queryKey: workspaceKey });
      setAnnouncement(
        movedTasks
          ? `Workspace deleted. ${movedTasks} ${movedTasks === 1 ? "task moved" : "tasks moved"} to Personal.`
          : "Workspace deleted.",
      );
      requestAnimationFrame(() =>
        document.getElementById("workspace-select")?.focus(),
      );
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(
      new FormData(event.currentTarget).get("name") ?? "",
    ).trim();
    if (!name || Array.from(name).length > 48 || /\p{Cc}/u.test(name)) {
      setError("Enter a workspace name from 1 to 48 characters.");
      return;
    }
    setError("");
    create.mutate(name);
  }

  return (
    <div className="workspace-switcher">
      <label htmlFor="workspace-select" className="sr-only">
        Workspace
      </label>
      <select
        id="workspace-select"
        value={active.id}
        onChange={(event) => select(Number(event.target.value))}
      >
        {workspaces.map((workspace) => (
          <option key={workspace.id} value={workspace.id}>
            {workspace.name}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="icon-button"
        aria-label="New workspace"
        title="New workspace"
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
      {!active.isDefault && (
        <button
          type="button"
          className="icon-button workspace-delete"
          aria-label="Delete workspace"
          title="Delete workspace"
          onClick={() => {
            remove.reset();
            setDeleting(active);
          }}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      )}
      {announcement && (
        <span className="sr-only" role="status">
          {announcement}
        </span>
      )}
      {open && (
        <Modal
          title="New workspace"
          close={() => setOpen(false)}
          busy={create.isPending}
        >
          <form onSubmit={submit}>
            <label htmlFor="workspace-name">Workspace name</label>
            <input
              id="workspace-name"
              name="name"
              placeholder="e.g. Study"
              aria-invalid={!!error}
              aria-describedby={error ? "workspace-error" : undefined}
              disabled={create.isPending}
            />
            {error && (
              <p className="field-error" id="workspace-error" role="alert">
                {error}
              </p>
            )}
            <div className="dialog-actions">
              <button
                type="button"
                className="secondary"
                disabled={create.isPending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button className="primary" disabled={create.isPending}>
                {create.isPending ? "Creating…" : "Create workspace"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal
          title="Delete workspace?"
          close={() => setDeleting(null)}
          busy={remove.isPending}
        >
          <p>
            Deleting <strong>{deleting.name}</strong> moves its tasks to{" "}
            <strong>Personal</strong>.
          </p>
          {remove.error && (
            <p className="form-error" role="alert">
              {remove.error.message}
            </p>
          )}
          <div className="dialog-actions">
            <button
              type="button"
              className="secondary"
              data-initial-focus
              disabled={remove.isPending}
              onClick={() => setDeleting(null)}
            >
              Keep workspace
            </button>
            <button
              type="button"
              className="danger"
              disabled={remove.isPending}
              onClick={() => remove.mutate(deleting.id)}
            >
              {remove.isPending ? "Deleting…" : "Delete workspace"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
