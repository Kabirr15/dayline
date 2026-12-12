import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Pause, Play, Waves, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import type { WorkspaceContext } from "../../components/Layout";
import { focusHistoryKey, resumeTaskKey, tasksApi, taskListKey, type Task, type FocusCheckpointInput } from "../tasks/api";
import { formatFocusTime } from "../tasks/focus-time";
import "./zen.css";

function millisecondsUntil(deadline: number) {
  return Math.max(0, deadline - Date.now());
}

function PondVideo({ moving }: { moving: boolean }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current!;
    const sync = () => {
      if (moving && !document.hidden) void element.play().catch(() => {});
      else element.pause();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [moving]);

  return (
    <video
      ref={video}
      muted
      playsInline
      loop
      preload="none"
      poster="/zen/pond.webp"
      src="/zen/pond.webm"
      aria-hidden="true"
    />
  );
}

export function ZenPage() {
  const { workspace, selectWorkspace } = useOutletContext<WorkspaceContext>();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const tasks = useQuery({
    queryKey: taskListKey(workspace.id),
    queryFn: ({ signal }) => tasksApi.list(workspace.id, signal),
  });
  const activeTasks = tasks.data?.filter((task) => !task.completed) ?? [];
  const requestedTask = params.get("task");
  const listedTask = activeTasks.find((task) => String(task.id) === requestedTask);
  const taskDetail = useQuery({
    queryKey: ["task", listedTask?.id],
    queryFn: ({ signal }) => tasksApi.one(listedTask!.id, signal),
    enabled: !!listedTask,
  });
  const detail = taskDetail.data;
  const selectedTask = detail && !taskDetail.isError && !detail.completed && detail.workspaceId === workspace.id
    ? detail
    : undefined;
  const loadingTask = !!requestedTask && (tasks.isPending || (!!listedTask && taskDetail.isFetching));
  const unavailableTask = !!requestedTask && !loadingTask && !selectedTask;
  const ready = !loadingTask && !unavailableTask;
  const enter = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const pausedTime = useRef(0);
  const attemptId = useRef("");
  const [resetTaskId, setResetTaskId] = useState<number>();
  const savedTime = selectedTask?.focusRemainingMs;
  const resetting = !!selectedTask && resetTaskId === selectedTask.id;
  const resuming = !!savedTime && !resetting;
  const [minutes, setMinutes] = useState("25");
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [active, setActive] = useState(false);
  const [sessionTask, setSessionTask] = useState<Task>();
  const [checkpointTime, setCheckpointTime] = useState<number | null>(null);
  const [nextStep, setNextStep] = useState("");
  const wrapTitle = useRef<HTMLHeadingElement>(null);
  const wrapping = active && !!sessionTask && (checkpointTime !== null || remaining === 0);

  useEffect(() => {
    if (wrapping) wrapTitle.current?.focus();
  }, [wrapping]);

  const saveOutcome = useMutation({
    mutationFn: ({ taskId, input }: { taskId: number; input: FocusCheckpointInput }) =>
      tasksApi.saveFocusCheckpoint(taskId, input),
    onSuccess: async (updated) => {
      const queryKey = taskListKey(updated.workspaceId);
      client.setQueryData<Task[]>(queryKey, (previous) =>
        previous?.map((task) => task.id === updated.id ? updated : task),
      );
      void client.invalidateQueries({ queryKey });
      client.setQueryData(["task", updated.id], updated);
      void client.invalidateQueries({ queryKey: focusHistoryKey(updated.id) });
      void client.invalidateQueries({ queryKey: resumeTaskKey });
      await closeSession();
      selectWorkspace(updated.workspaceId);
      navigate("/");
    },
  });
  const [moving, setMoving] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const left = Math.ceil(millisecondsUntil(deadline) / 1000);
      setRemaining(left);
      if (left === 0) setDeadline(null);
    };
    const interval = window.setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMoving(!preference.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  function start() {
    if (loadingTask || unavailableTask) return;
    const duration = resuming && savedTime ? savedTime : Number(minutes) * 60000;
    setResetTaskId(undefined);
    if (selectedTask) attemptId.current = crypto.randomUUID();
    pausedTime.current = 0;
    setSessionTask(selectedTask);
    setNextStep("");
    setCheckpointTime(null);
    saveOutcome.reset();
    setRemaining(Math.ceil(duration / 1000));
    setDeadline(Date.now() + duration);
    setActive(true);
    dialog.current?.showModal();
    void scene.current?.requestFullscreen?.().catch(() => {});
  }

  function toggleTimer() {
    if (deadline === null) {
      setDeadline(Date.now() + pausedTime.current);
    } else {
      pausedTime.current = millisecondsUntil(deadline);
      setRemaining(Math.ceil(pausedTime.current / 1000));
      setDeadline(null);
    }
  }

  function leave() {
    if (saveOutcome.isPending) return;
    if (sessionTask && !wrapping) {
      const left = deadline === null ? pausedTime.current : millisecondsUntil(deadline);
      setCheckpointTime(left);
      setDeadline(null);
      return;
    }
    void closeSession();
  }

  async function closeSession() {
    if (document.fullscreenElement === scene.current) {
      await document.exitFullscreen().catch(() => {});
    }
    dialog.current?.close();
    enter.current?.focus();
    setDeadline(null);
    setActive(false);
    setSessionTask(undefined);
  }

  function saveCheckpoint(completed: boolean) {
    if (!sessionTask) return;
    saveOutcome.mutate({
      taskId: sessionTask.id,
      input: {
        attemptId: attemptId.current,
        remainingMs: checkpointTime ?? 0,
        completed,
        note: nextStep.trim() || undefined,
      },
    });
  }

  const time = formatFocusTime(remaining * 1000);

  const pondControl = (
    <button
      type="button"
      onClick={() => setMoving(!moving)}
      aria-pressed={moving}
      title={moving ? "Pause pond animation" : "Play pond animation"}
      aria-label={moving ? "Pause pond animation" : "Play pond animation"}
    >
      <Waves />
    </button>
  );

  return (
    <>
      <section className="zen-entry" aria-labelledby="zen-title">
        {!active && <PondVideo moving={moving} />}
        <div className="zen-controls">{pondControl}</div>
        <div className="zen-intro">
          <h1 id="zen-title">Zen</h1>
          <p>Start a timer and lock-in on one task by the pond.</p>
          <form onSubmit={(event) => { event.preventDefault(); start(); }}>
            <label htmlFor="zen-task">Task</label>
            <div className="zen-task-picker">
              <select
                id="zen-task"
                className="zen-task-select"
                value={listedTask?.id ?? ""}
                onChange={(event) => {
                  setResetTaskId(undefined);
                  setParams(
                    {
                      ...(params.has("workspace") ? { workspace: String(workspace.id) } : {}),
                      ...(event.target.value ? { task: event.target.value } : {}),
                    },
                    { replace: true },
                  );
                }}
              >
                <option value="">Focus without a task</option>
                {activeTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}{task.focusRemainingMs ? ` · ${formatFocusTime(task.focusRemainingMs)} left` : ""}
                  </option>
                ))}
              </select>
              <ChevronDown size={17} aria-hidden="true" />
            </div>
            {loadingTask && <p className="zen-task-message" role="status">Checking for a saved timer…</p>}
            {unavailableTask && (
              <p className="zen-task-message" role="status">
                This task’s timer couldn’t be loaded.{" "}
                {listedTask && taskDetail.isError && (
                  <button type="button" onClick={() => void taskDetail.refetch()}>Try again</button>
                )}
                <button type="button" onClick={() => setParams({}, { replace: true })}>
                  Focus without a task
                </button>
              </p>
            )}
            {selectedTask?.nextStep && (
              <p className="zen-next-step"><strong>Next step</strong> {selectedTask.nextStep}</p>
            )}
            {savedTime && (
              <p className="zen-saved-time">
                <strong>{formatFocusTime(savedTime)} {resetting ? "saved" : "remaining"}</strong>
                <button
                  type="button"
                  onClick={() => setResetTaskId(resetting ? undefined : selectedTask?.id)}
                >
                  {resetting ? "Keep saved timer" : "Reset timer"}
                </button>
              </p>
            )}
            {ready && !resuming && <label htmlFor="zen-minutes">Focus duration in minutes</label>}
            <div className="zen-start">
              {ready && !resuming && (
                <input
                  id="zen-minutes" type="number" min="1" max="1440" step="1" required
                  value={minutes} onChange={(event) => setMinutes(event.target.value)}
                />
              )}
              {ready && (
                <button ref={enter} className="primary">
                  {resuming ? "Resume in Zen" : resetting || selectedTask?.nextStep ? "Start new timer" : "Enter Zen"}
                  <ArrowUpRight size={17} />
                </button>
              )}
            </div>
          </form>
        </div>
      </section>
      <dialog
        className="zen-dialog"
        ref={dialog}
        aria-label="Zen focus session"
        onCancel={(event) => { event.preventDefault(); leave(); }}
      >
        <div ref={scene} className="zen-scene">
          {active && <PondVideo moving={moving} />}
          <div className="zen-controls">
            {pondControl}
            {!wrapping && remaining > 0 && (
              <button onClick={toggleTimer} title={deadline === null ? "Resume timer" : "Pause timer"} aria-label={deadline === null ? "Resume timer" : "Pause timer"}>
                {deadline === null ? <Play /> : <Pause />}
              </button>
            )}
            {!wrapping && <button onClick={leave} aria-label="Leave Zen"><X /></button>}
          </div>
          {wrapping && sessionTask ? (
            <form
              className="zen-wrap"
              aria-labelledby="zen-wrap-title"
              onSubmit={(event) => {
                event.preventDefault();
                saveCheckpoint(false);
              }}
            >
              <h2 id="zen-wrap-title" ref={wrapTitle} tabIndex={-1}>Where will you pick up?</h2>
              <p className="zen-wrap-task">
                {sessionTask.title}
                {checkpointTime !== null && checkpointTime > 0 && (
                  <span> · {formatFocusTime(checkpointTime)} left</span>
                )}
              </p>
              <label htmlFor="zen-next-step">Next step</label>
              <textarea
                id="zen-next-step"
                rows={3}
                maxLength={240}
                placeholder="e.g. Open the draft and write the first paragraph"
                value={nextStep}
                disabled={saveOutcome.isPending}
                onChange={(event) => setNextStep(event.target.value)}
              />
              {saveOutcome.error && <p role="alert">{saveOutcome.error.message}</p>}
              <div className="zen-wrap-actions">
                <button className="primary" disabled={saveOutcome.isPending}>
                  Save checkpoint
                </button>
                <button
                  type="button"
                  className="zen-wrap-secondary"
                  disabled={saveOutcome.isPending}
                  onClick={() => saveCheckpoint(true)}
                >
                  Mark task done
                </button>
                <button
                  type="button"
                  className="zen-wrap-secondary"
                  disabled={saveOutcome.isPending}
                  onClick={() => void closeSession()}
                >
                  Leave without saving
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="zen-clock" role="timer" aria-label={time}>{time}</div>
              {active && sessionTask && <p className="zen-finished zen-session-task">{sessionTask.title}</p>}
              {active && !sessionTask && remaining === 0 && (
                <p role="status" className="zen-finished">Session complete</p>
              )}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
