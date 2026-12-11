import { useQuery } from "@tanstack/react-query";
import { Modal } from "../../components/Modal";
import { ErrorState, Loading } from "../../components/Feedback";
import { focusHistoryKey, tasksApi, type Task } from "./api";
import { formatFocusTime } from "./focus-time";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

export function FocusTimeline({ task, close }: { task: Task; close: () => void }) {
  const history = useQuery({
    queryKey: focusHistoryKey(task.id),
    queryFn: ({ signal }) => tasksApi.focusHistory(task.id, signal),
  });

  return (
    <Modal title="Checkpoints" close={close}>
      <p className="checkpoint-task">{task.title}</p>
      {history.isPending ? (
        <Loading />
      ) : history.isError ? (
        <ErrorState error={history.error} retry={() => void history.refetch()} />
      ) : history.data.length === 0 ? (
        <p className="checkpoint-empty">No checkpoints saved yet.</p>
      ) : (
        <ol className="checkpoint-list" aria-label="Checkpoint history" tabIndex={0}>
          {[...history.data].reverse().map((entry) => (
            <li key={entry.id}>
              <p>{entry.note || (entry.completed ? "Task completed" : "Progress saved")}</p>
              <div className="checkpoint-meta">
                <time dateTime={entry.createdAt}>{dateFormat.format(new Date(entry.createdAt))}</time>
                {entry.remainingMs > 0 && (
                  <span className="checkpoint-time">{formatFocusTime(entry.remainingMs)} left</span>
                )}
                {entry.note && entry.completed && <span>Task completed</span>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
