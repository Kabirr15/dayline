import { Check, Pencil, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { tasksApi, taskListKey, priorityLabels, type Task } from "./api";
export function TaskRow({
  task,
  edit,
  remove,
  notify,
}: {
  task: Task;
  edit: () => void;
  remove: () => void;
  notify: (message: string) => void;
}) {
  const client = useQueryClient();
  const queryKey = taskListKey(task.workspaceId);
  const mutation = useMutation({
    mutationFn: () => tasksApi.update(task.id, { completed: !task.completed }),
    onSuccess: (updated) => {
      client.setQueryData<Task[]>(queryKey, (old) =>
        old?.map((item) => (item.id === task.id ? updated : item)),
      );
      void client.invalidateQueries({ queryKey });
      notify(
        updated.completed
          ? "One more thing, done."
          : "Task moved back to active.",
      );
    },
  });
  return (
    <li className={`task-row ${task.completed ? "is-complete" : ""}`}>
      <button
        className="completion-control"
        aria-label={`${task.completed ? "Mark active" : "Complete"}: ${task.title}`}
        aria-pressed={task.completed}
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        {task.completed && <Check size={15} />}
      </button>
      <div className="task-text">
        <button className="task-title" onClick={edit}>
          {task.title}
        </button>
        <span className="task-meta">
          <span className={"task-priority priority-" + task.priority}>
            <i className="priority-dot" aria-hidden="true" />
            {priorityLabels[task.priority]}
          </span>
          <span aria-hidden="true">·</span>
          {task.completed ? "Completed" : "Active"}
          <span>·</span>Added{" "}
          {new Date(task.createdAt).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
        </span>
        {mutation.error && (
          <p role="alert" className="field-error">
            {mutation.error.message}
          </p>
        )}
      </div>
      <div className="row-actions">
        <button
          className="icon-button"
          aria-label={`Edit: ${task.title}`}
          onClick={edit}
          disabled={mutation.isPending}
        >
          <Pencil size={16} />
        </button>
        <button
          className="icon-button delete-button"
          aria-label={`Delete: ${task.title}`}
          onClick={remove}
          disabled={mutation.isPending}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </li>
  );
}
