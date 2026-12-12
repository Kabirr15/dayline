import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock3, History, RotateCcw, Waves } from "lucide-react";
import { Modal } from "../../components/Modal";
import { ErrorState, Loading } from "../../components/Feedback";
import { focusHistoryKey, tasksApi, type FocusCheckpoint, type Task } from "./api";
import { formatFocusTime } from "./focus-time";
import "./checkpoints.css";

const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

function CheckpointCard({ task, entries }: { task: Task; entries: FocusCheckpoint[] }) {
  const [showHistory, setShowHistory] = useState(false);
  const remaining = task.focusRemainingMs;

  return (
    <div className="checkpoint-card">
      <div className="checkpoint-flip">
        <div className="checkpoint-rotor" data-history={showHistory}>
          <div className="checkpoint-face checkpoint-summary" inert={showHistory} aria-hidden={showHistory}>
            <dl className="checkpoint-stats" aria-label="Focus stats">
              <div>
                <dt><Waves size={15} aria-hidden="true" /> Saved checkpoints</dt>
                <dd>{entries.length}</dd>
              </div>
              <div>
                <dt><Clock3 size={15} aria-hidden="true" /> Time left in Zen</dt>
                <dd>{remaining ? formatFocusTime(remaining) : <span>No saved time</span>}</dd>
              </div>
            </dl>
            {task.nextStep && (
              <div className="checkpoint-next">
                <h3>Next step</h3>
                <p>{task.nextStep}</p>
              </div>
            )}
          </div>
          <div className="checkpoint-face checkpoint-back" inert={!showHistory} aria-hidden={!showHistory}>
            <ol className="checkpoint-list" aria-label="Checkpoint history" tabIndex={0}>
              {[...entries].reverse().map((entry) => (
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
          </div>
        </div>
      </div>
      <div className="checkpoint-view-actions">
        <button className="checkpoint-view-toggle" type="button" onClick={() => setShowHistory(!showHistory)}>
          {showHistory ? <RotateCcw size={15} aria-hidden="true" /> : <History size={15} aria-hidden="true" />}
          {showHistory ? "View summary" : "View history"}
        </button>
      </div>
    </div>
  );
}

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
        <CheckpointCard task={task} entries={history.data} />
      )}
    </Modal>
  );
}
