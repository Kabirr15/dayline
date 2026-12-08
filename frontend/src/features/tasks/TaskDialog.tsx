import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Modal } from "../../components/Modal";
import { ErrorState, Loading } from "../../components/Feedback";
import { tasksApi, titleSchema, type Task } from "./api";
export function TaskDialog({
  task,
  remove = false,
  close,
  notify,
}: {
  task?: Task;
  remove?: boolean;
  close: () => void;
  notify: (message: string) => void;
}) {
  const client = useQueryClient();
  const [error, setError] = useState("");
  const detail = useQuery({
    queryKey: ["task", task?.id],
    queryFn: ({ signal }) => tasksApi.one(task!.id, signal),
    enabled: !!task && !remove,
  });
  const mutation = useMutation({
    mutationFn: (title: string) =>
      remove
        ? tasksApi.remove(task!.id)
        : task
          ? tasksApi.update(task.id, { title })
          : tasksApi.create({ title }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["tasks"] });
      if (task) client.removeQueries({ queryKey: ["task", task.id] });
      notify(
        remove
          ? "Task deleted."
          : task
            ? "Changes saved."
            : "A new step, ready when you are.",
      );
      close();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = titleSchema.safeParse(
      new FormData(event.currentTarget).get("title"),
    );
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    setError("");
    mutation.mutate(result.data);
  }
  return (
    <Modal
      title={
        remove
          ? "Delete this task?"
          : task
            ? "A little fine-tuning."
            : "What’s on your mind?"
      }
      close={close}
      busy={mutation.isPending}
    >
      {remove ? (
        <>
          <p className="muted">
            “{task?.title}” will be permanently deleted. This can’t be undone.
          </p>
          {mutation.error && (
            <p role="alert" className="form-error">
              {mutation.error.message}
            </p>
          )}
          <div className="dialog-actions">
            <button
              data-initial-focus
              autoFocus
              className="secondary"
              onClick={close}
              disabled={mutation.isPending}
            >
              Keep task
            </button>
            <button
              className="danger"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate("")}
            >
              {mutation.isPending ? "Deleting…" : "Delete task"}
            </button>
          </div>
        </>
      ) : task && detail.isPending ? (
        <Loading />
      ) : detail.isError ? (
        <ErrorState error={detail.error} retry={() => void detail.refetch()} />
      ) : (
        <form onSubmit={submit}>
          <p className="muted">
            Give it a name. Make it a little more manageable.
          </p>
          <label htmlFor="task-title">Task title</label>
          <input
            autoFocus
            id="task-title"
            name="title"
            defaultValue={detail.data?.title ?? ""}
            placeholder="What would you like to get done?"
            maxLength={120}
            aria-invalid={!!error}
            aria-describedby="title-help"
          />
          <p id="title-help" className={error ? "field-error" : "field-hint"}>
            {error || "Keep it simple. Up to 120 characters."}
          </p>
          {detail.data && (
            <p className="field-hint">
              Created {new Date(detail.data.createdAt).toLocaleDateString()} ·
              Updated {new Date(detail.data.updatedAt).toLocaleDateString()}
            </p>
          )}
          {mutation.error && (
            <p role="alert" className="form-error">
              {mutation.error.message}
            </p>
          )}
          <div className="dialog-actions">
            <button
              type="button"
              className="secondary"
              onClick={close}
              disabled={mutation.isPending}
            >
              Cancel
            </button>
            <button className="primary" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Saving…"
                : task
                  ? "Save changes"
                  : "Create task"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
