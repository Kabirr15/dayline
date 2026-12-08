import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ListTodo,
  Circle,
  CircleCheck,
  Settings,
  LogOut,
  ArrowUpRight,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Brand } from "./Brand";
import { useAuth } from "../providers/AuthProvider";
import { authApi } from "../features/auth/api";
import { ErrorState, Loading } from "./Feedback";
export function Layout() {
  const auth = useAuth();
  const location = useLocation();
  const profile = useQuery({
    queryKey: ["me"],
    queryFn: ({ signal }) => authApi.me(signal),
  });
  const items = [
    { path: "/", label: "Overview", icon: LayoutDashboard },
    { path: "/tasks", label: "All tasks", icon: ListTodo },
    { path: "/active", label: "Active tasks", icon: Circle },
    { path: "/completed", label: "Completed", icon: CircleCheck },
  ];
  const name = profile.data?.email.split("@")[0] ?? "Your workspace";
  return (
    <div className="app-layout">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <Brand />
        <div className="workspace-label">
          <span className="workspace-icon">P</span>
          <div>
            Personal workspace<small>A little space to focus</small>
          </div>
        </div>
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
          <div className="sidebar-note">
            <span className="small-sun" aria-hidden="true">
              ✳
            </span>
            <strong>
              Small steps.
              <br />
              Meaningful progress.
            </strong>
            <p>
              You don’t have to do it all.
              <br />
              Just start with one thing.
            </p>
          </div>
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
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span>
            My workspace <span className="breadcrumb">/</span>{" "}
            <strong>
              {location.pathname === "/"
                ? "Overview"
                : location.pathname === "/tasks"
                  ? "All tasks"
                  : location.pathname
                      .slice(1)
                      .replace(/^./, (char) => char.toUpperCase())}
            </strong>
          </span>
          <span className="topbar-note">
            A little more intentional.
            <ArrowUpRight size={15} />
          </span>
        </header>
        <main id="main" className="main-content">
          {profile.isPending ? (
            <Loading />
          ) : profile.isError ? (
            <ErrorState
              error={profile.error}
              retry={() => void profile.refetch()}
            />
          ) : (
            <Outlet context={profile.data} />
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
