import { useState } from "react";
import { NavLink, Outlet, useLocation, useSearchParams } from "react-router-dom";
import {
  Waves,
  ListTodo,
  Settings,
  LogOut,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Brand } from "./Brand";
import { useAuth } from "../providers/AuthProvider";
import { authApi, type User } from "../features/auth/api";
import { ErrorState, Loading } from "./Feedback";
import {
  workspaceKey,
  workspacesApi,
  type Workspace,
} from "../features/workspaces/api";
import { resumeTaskKey, tasksApi, type Task } from "../features/tasks/api";
import { WorkspaceSwitcher } from "../features/workspaces/WorkspaceSwitcher";

export type WorkspaceContext = {
  user: User;
  workspace: Workspace;
  workspaces: Workspace[];
  resumeTask: Task | null;
  selectWorkspace: (id: number) => void;
};

export function Layout() {
  const auth = useAuth();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const zenWorkspace = location.pathname === "/zen" ? params.get("workspace") : null;
  const [activeId, setActiveId] = useState<number>();
  const profile = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => authApi.me(signal),
  });
  const workspaces = useQuery({
    queryKey: workspaceKey,
    queryFn: ({ signal }) => workspacesApi.list(signal),
  });
  const resume = useQuery({
    queryKey: resumeTaskKey,
    queryFn: ({ signal }) => tasksApi.resume(signal),
    enabled: location.pathname === "/",
  });
  const workspace =
    workspaces.data?.find((candidate) => String(candidate.id) === zenWorkspace) ??
    workspaces.data?.find((candidate) => candidate.id === activeId) ??
    workspaces.data?.[0];
  const items = [
    { path: "/", label: "Tasks", icon: ListTodo },
    { path: "/zen", label: "Zen", icon: Waves },
  ];
  const name = profile.data?.nickname ?? "Your workspace";
  return (
    <div className="app-layout">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <Brand />
        {workspace && workspaces.data && (
          <WorkspaceSwitcher
            workspaces={workspaces.data}
            active={workspace}
            select={(id) => {
              setActiveId(id);
              if (zenWorkspace) setParams({}, { replace: true });
            }}
          />
        )}
        <span className="nav-label">WORKSPACE</span>
        <nav aria-label="Main navigation">
          {items.map((item) => (
            <NavLink end key={item.path} to={item.path}>
              <item.icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <NavLink className="settings-link" to="/settings">
            <Settings size={18} />
            Settings
          </NavLink>
          <div className="profile">
            <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong title={name}>{name}</strong>
              <small>Personal account</small>
            </div>
            <button
              className="icon-button"
              aria-label="Log out"
              onClick={auth.logout}
              disabled={auth.loggingOut}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
        {auth.logoutError && (
          <p role="alert" className="field-error">{auth.logoutError.message}</p>
        )}
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span>
            <span className="breadcrumb-workspace" title={workspace?.name}>
              {workspace?.name ?? "Workspace"}
            </span>{" "}
            <span className="breadcrumb">/</span>{" "}
            <strong>
              {location.pathname === "/"
                ? "Tasks"
                : location.pathname === "/tasks"
                  ? "All tasks"
                  : location.pathname
                      .slice(1)
                      .replace(/^./, (char) => char.toUpperCase())}
            </strong>
          </span>
        </header>
        <main id="main" className="main-content">
          {profile.isPending || workspaces.isPending ? (
            <Loading />
          ) : profile.isError ? (
            <ErrorState
              error={profile.error}
              retry={() => void profile.refetch()}
            />
          ) : workspaces.isError ? (
            <ErrorState
              error={workspaces.error}
              retry={() => void workspaces.refetch()}
            />
          ) : workspace ? (
            <Outlet
              context={
                {
                  user: profile.data,
                  workspace,
                  workspaces: workspaces.data ?? [],
                  resumeTask: resume.data?.task ?? null,
                  selectWorkspace: setActiveId,
                } satisfies WorkspaceContext
              }
            />
          ) : (
            <p role="alert">No workspace is available for this account.</p>
          )}
        </main>
        <footer className="app-footer">
          <span>Make space for a good day.</span>
          <Brand />
        </footer>
      </div>
    </div>
  );
}
