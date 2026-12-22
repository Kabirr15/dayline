import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, CircleCheck, Plus, Search, Sunrise, X } from "lucide-react";
import type { WorkspaceContext } from "../../components/Layout";
import { tasksApi, taskListKey, selectTasks, type Task } from "./api";
import { ResumeCard } from "./ResumeCard";
import { TaskRow } from "./TaskRow";
import { TaskDialog } from "./TaskDialog";
import { ErrorState, Loading } from "../../components/Feedback";
export function TasksPage({ view = "overview" }: { view?: string }) {
  const context = useOutletContext<WorkspaceContext>();
  return <WorkspaceTasks key={context.workspace.id} {...context} view={view} />;
}

function WorkspaceTasks({
  user,
  workspace,
  workspaces,
  resumeTask,
  view,
}: WorkspaceContext & { view: string }) {
  const query = useQuery({
    queryKey: taskListKey(workspace.id),
    queryFn: ({ signal }) => tasksApi.list(workspace.id, signal),
  });
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const searchTerm = search.trim();
  const clearSearch = () => {
    setSearch("");
    searchInput.current?.focus();
  };
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("priority");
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
  const visible = selectTasks(tasks, status, searchTerm, sort);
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
      <section className="page-heading tasks-page-heading">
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
        </div>
        <button className="primary" onClick={() => setDialog({})}>
          <Plus size={18} />
          New task
        </button>
      </section>
      {view === "overview" && resumeTask && <ResumeCard task={resumeTask} workspaces={workspaces} />}
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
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
              </div>
            </div>
            {view === "overview" && (
              <div
                className="overview-strip"
                role="group"
                aria-label="Task overview"
              >
                <dl className="overview-totals">
                  <div>
                    <dt>Total</dt>
                    <dd>{tasks.length}</dd>
                  </div>
                  <div>
                    <dt>Active</dt>
                    <dd>{active}</dd>
                  </div>
                  <div>
                    <dt>Done</dt>
                    <dd>{complete}</dd>
                  </div>
                </dl>
                <div className="overview-progress">
                  <span>{percent}% complete</span>
                  <progress
                    aria-label="Tasks completed"
                    value={percent}
                    max={100}
                  />
                </div>
              </div>
            )}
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
                    ref={searchInput}
                    aria-label="Search tasks"
                    placeholder="Search tasks or next steps…"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape" && search) clearSearch();
                    }}
                  />
                  {search && (
                    <button
                      className="icon-button"
                      aria-label="Clear search"
                      onClick={clearSearch}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <div className="task-sort-picker">
                  <select
                    aria-label="Sort tasks"
                    value={sort}
                    onChange={(event) => setSort(event.target.value)}
                  >
                    <option value="priority">Priority first</option>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="title">Title A–Z</option>
                  </select>
                  <ChevronDown size={14} aria-hidden="true" />
                </div>
              </div>
            </div>
            {visible.length ? (
              <ul className="task-list">
                {visible.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    showResumeDetails={task.id !== resumeTask?.id}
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
                  {searchTerm
                    ? "No matching tasks."
                    : tasks.length
                      ? "A little breathing room."
                      : "A fresh start awaits."}
                </h3>
                <p>
                  {searchTerm
                    ? "Try a different word or clear your search."
                    : tasks.length
                      ? "No tasks in this view. You’re free to focus on what’s next."
                      : "That thing on your mind? Give it a home here."}
                </p>
                {searchTerm ? (
                  <button className="secondary" onClick={clearSearch}>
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
          </section>
        </>
      )}
      {dialog && (
        <TaskDialog
          workspaceId={workspace.id}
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
