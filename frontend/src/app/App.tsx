import { ZenPage } from "../features/zen/ZenPage";
import { Navigate, Route, Routes, Link } from "react-router-dom";
import { AuthPage } from "../features/auth/AuthPage";
import { TasksPage } from "../features/tasks/TasksPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { useAuth } from "../providers/AuthProvider";
import { Layout } from "../components/Layout";
export function App() {
  const auth = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/register" element={<AuthPage key="register" register />} />
      <Route
        element={
          auth.authenticated ? <Layout /> : <Navigate to="/login" replace />
        }
      >
        <Route index element={<TasksPage key="overview" />} />
        <Route path="tasks" element={<TasksPage key="all" view="all" />} />
        <Route
          path="active"
          element={<TasksPage key="active" view="active" />}
        />
        <Route
          path="completed"
          element={<TasksPage key="completed" view="completed" />}
        />
        <Route path="zen" element={<ZenPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route
        path="*"
        element={
          <main className="not-found">
            <h1>A little off course.</h1>
            <p>This page doesn’t exist.</p>
            <Link className="primary" to="/">
              Back to your workspace
            </Link>
          </main>
        }
      />
    </Routes>
  );
}
