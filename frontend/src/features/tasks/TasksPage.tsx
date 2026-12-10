import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Check,
  CircleCheck,
  Plus,
  Search,
  Sunrise,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { User } from "../auth/api";
import { tasksApi, selectTasks, type Task } from "./api";
import { TaskRow } from "./TaskRow";
import { TaskDialog } from "./TaskDialog";
import { ErrorState, Loading } from "../../components/Feedback";
export function TasksPage({ view = "overview" }: { view?: string }) {
  const user = useOutletContext<User>();
  const reduced = useReducedMotion();
  const query = useQuery({
    queryKey: ["tasks"],
    queryFn: ({ signal }) => tasksApi.list(signal),
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [dialog, setDialog] = useState<{
    task?: Task;
    remove?: boolean;
  } | null>(null);
  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  const tasks = query.data ?? [];
  const complete = tasks.filter((task) => task.completed).length;
  const active = tasks.length - complete;
  const percent = tasks.length
    ? Math.round((complete / tasks.length) * 100)
    : 0;
  const status = view === "active" || view === "completed" ? view : filter;
  const visible = selectTasks(tasks, status, search, sort);
  const heading =
    view === "overview"
      ? user.nickname
        ? `Hello, ${user.nickname}.`
        : "Hello there."
      : view === "active"
        ? "Room to move forward."
        : view === "completed"
          ? "Look how far you’ve come."
          : "Everything, in one place.";
  return (
    <>
      <section className="page-heading">
        <div>
          <div className="date-label">
            <Sunrise size={17} />
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </div>
          <h1>{heading}</h1>
          <p className="muted">
            {view === "overview"
              ? "A clear mind starts with a little order. Let’s find your focus."
              : view === "completed"
                ? "Every finished task is a small win worth keeping."
                : "Big ideas or small errands. Give them a place."}
          </p>
        </div>
        <button className="primary" onClick={() => setDialog({})}>
          <Plus size={18} />
          New task
        </button>
      </section>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          {view === "overview" && (
            <section className="overview-grid" aria-label="Task overview">
              <div className="stats-panel">
                <div className="section-kicker">
                  THE BIG PICTURE <ArrowUpRight size={17} />
                </div>
                <div className="stats">
                  <div>
                    <strong>{tasks.length.toString().padStart(2, "0")}</strong>
                    <span>Total tasks</span>
                  </div>
                  <div>
                    <strong>{active.toString().padStart(2, "0")}</strong>
                    <span>In progress</span>
                  </div>
                  <div>
                    <strong className="green-text">
                      {complete.toString().padStart(2, "0")}
                    </strong>
                    <span>Completed</span>
                  </div>
                </div>
                <div className="stats-footer">
                  <span className="status-dot" />
                  Your workspace, at a glance.
                </div>
              </div>
              <div className="progress-panel">
                <div>
                  <span className="section-kicker">MAKING PROGRESS</span>
                  <h2>
                    {percent === 100 && tasks.length
                      ? "A clean slate."
                      : "One step at a time."}
                  </h2>
                  <p>
                    {tasks.length
                      ? `${complete} of ${tasks.length} tasks completed.`
                      : "Your first task is a fresh start."}
                  </p>
                </div>
                <div
                  className="progress-ring"
                  role="progressbar"
                  aria-label="Tasks completed"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx="50" cy="50" r="42" />
                    <motion.circle
                      cx="50"
                      cy="50"
                      r="42"
                      strokeDasharray="264"
                      initial={false}
                      animate={{ strokeDashoffset: 264 * (1 - percent / 100) }}
                      transition={{ duration: reduced ? 0 : 0.25 }}
                    />
                  </svg>
                  <span>
                    {percent}
                    <small>%</small>
                  </span>
                </div>
              </div>
            </section>
          )}
          <section className="task-section" aria-labelledby="task-list-heading">
            <div className="list-heading">
              <div>
                <h2 id="task-list-heading">
                  {view === "overview"
                    ? "Your tasks"
                    : view === "active"
                      ? "Active tasks"
                      : view === "completed"
                        ? "Completed tasks"
                        : "All tasks"}
                  <span className="count">{visible.length}</span>
                </h2>
                <p className="muted">
                  {view === "completed"
                    ? "A little evidence of your effort."
                    : "A little less in your head. A little more getting done."}
                </p>
              </div>
            </div>
            <div className="task-toolbar">
              {view !== "active" && view !== "completed" && (
                <div className="filter-tabs" aria-label="Filter tasks">
                  {["all", "active", "completed"].map((item) => (
                    <button
                      key={item}
                      aria-pressed={filter === item}
                      onClick={() => setFilter(item)}
                    >
                      {item === "all"
                        ? "All tasks"
                        : item === "active"
                          ? "Active"
                          : "Completed"}
                    </button>
                  ))}
                </div>
              )}
              <div className="search-sort">
                <div className="search-field">
                  <Search size={16} />
                  <input
                    aria-label="Search tasks"
                    placeholder="Search tasks…"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                  {search && (
                    <button
                      className="icon-button"
                      aria-label="Clear search"
                      onClick={() => setSearch("")}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <select
                  aria-label="Sort tasks"
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title A–Z</option>
                </select>
              </div>
            </div>
            {visible.length ? (
              <ul className="task-list">
                {visible.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    edit={() => setDialog({ task })}
                    remove={() => setDialog({ task, remove: true })}
                    notify={setToast}
                  />
                ))}
              </ul>
            ) : (
              <div className="empty-state">
                <span className="empty-icon">
                  <CircleCheck size={28} strokeWidth={1.3} />
                </span>
                <h3>
                  {search
                    ? "Nothing by that name."
                    : tasks.length
                      ? "A little breathing room."
                      : "A fresh start awaits."}
                </h3>
                <p>
                  {search
                    ? "Try a different word or clear your search."
                    : tasks.length
                      ? "No tasks in this view. You’re free to focus on what’s next."
                      : "That thing on your mind? Give it a home here."}
                </p>
                {search ? (
                  <button className="secondary" onClick={() => setSearch("")}>
                    Clear search
                  </button>
                ) : (
                  <button className="secondary" onClick={() => setDialog({})}>
                    <Plus size={16} />
                    Create a task
                  </button>
                )}
              </div>
            )}
            <button className="add-task-row" onClick={() => setDialog({})}>
              <Plus size={17} />
              Add a little intention to your day
            </button>
            <div className="list-footer">
              <span>
                {active} active · {complete} completed
              </span>
              <span>One thing at a time.</span>
            </div>
          </section>
        </>
      )}
      {dialog && (
        <TaskDialog
          {...dialog}
          close={() => setDialog(null)}
          notify={setToast}
        />
      )}
      <div className={`toast ${toast ? "visible" : ""}`} role="status">
        {toast && (
          <>
            <Check size={17} />
            {toast}
            <button
              aria-label="Dismiss notification"
              className="icon-button"
              onClick={() => setToast("")}
            >
              <X size={15} />
            </button>
          </>
        )}
      </div>
    </>
  );
}
