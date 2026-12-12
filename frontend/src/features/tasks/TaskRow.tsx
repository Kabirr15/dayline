import { useState } from "react";
import { Check, History, Pencil, Trash2, Waves } from "lucide-react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { resumeTaskKey, tasksApi, taskListKey, priorityLabels, type Task } from "./api";
import { FocusTimeline } from "./FocusTimeline";
import { formatFocusTime } from "./focus-time";
export function TaskRow({
  task,
  showResumeDetails,
  edit,
  remove,
  notify,
}: {
  task: Task;
  showResumeDetails: boolean;
  edit: () => void;
  remove: () => void;
  notify: (message: string) => void;
}) {
  const zenLabel = task.focusRemainingMs ? "Resume in Zen" : "Lock in";
  const [showCheckpoints, setShowCheckpoints] = useState(false);
  const client = useQueryClient();
  const queryKey = taskListKey(task.workspaceId);
  const mutation = useMutation({
    mutationFn: () => tasksApi.update(task.id, { completed: !task.completed }),
    onSuccess: (updated) => {
      client.setQueryData<Task[]>(queryKey, (old) =>
        old?.map((item) => (item.id === task.id ? updated : item)),
      );
      void client.invalidateQueries({ queryKey: resumeTaskKey });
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
        {showResumeDetails && !task.completed && task.nextStep && (
          <p className="task-next-step"><strong>Next step</strong> {task.nextStep}</p>
        )}
        <div className="task-focus-meta">
          {showResumeDetails && !task.completed && !!task.focusRemainingMs && (
            <span className="checkpoint-time">{formatFocusTime(task.focusRemainingMs)} left</span>
          )}
          <button
            type="button"
            className="task-checkpoint-button"
            aria-haspopup="dialog"
            onClick={() => setShowCheckpoints(true)}
          >
            <History size={14} aria-hidden="true" />
            Checkpoints
          </button>
        </div>
        {showCheckpoints && (
          <FocusTimeline task={task} close={() => setShowCheckpoints(false)} />
        )}
        {mutation.error && (
          <p role="alert" className="field-error">
            {mutation.error.message}
          </p>
        )}
      </div>
      <div className="row-actions">
        {!task.completed && (
          <Link
            className="task-zen-link"
            to={`/zen?task=${task.id}`}
            aria-label={`${zenLabel}: ${task.title}`}
          >
            <Waves size={16} />
            <span>{zenLabel}</span>
          </Link>
        )}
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
