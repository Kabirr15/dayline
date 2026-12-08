import { useOutletContext } from "react-router-dom";
import { Monitor, Moon, Sun, Check, LogOut } from "lucide-react";
import type { User } from "../auth/api";
import { useTheme } from "../../providers/ThemeProvider";
import { useAuth } from "../../providers/AuthProvider";
export function SettingsPage() {
  const user = useOutletContext<User>();
  const { theme, setTheme } = useTheme();
  const auth = useAuth();
  return (
    <>
      <section className="page-heading">
        <div>
          <span className="eyebrow">MAKE YOURSELF AT HOME</span>
          <h1>Your space, your way.</h1>
          <p className="muted">
            The small details that make Dayline feel like yours.
          </p>
        </div>
      </section>
      <section className="settings-section">
        <h2>Appearance</h2>
        <p className="muted">Find the right light for your day.</p>
        <div className="theme-options">
          {(
            [
              { value: "light", label: "Light", icon: Sun },
              { value: "dark", label: "Dark", icon: Moon },
              { value: "system", label: "System", icon: Monitor },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              aria-pressed={theme === option.value}
              onClick={() => setTheme(option.value)}
            >
              <span className={`theme-preview ${option.value}`}>
                <span />
                <span />
                <span />
              </span>
              <span>
                <option.icon size={17} />
                {option.label}
                {theme === option.value && <Check size={17} />}
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="settings-section">
        <h2>Your account</h2>
        <dl className="account-details">
          <div>
            <dt>Email address</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Member since</dt>
            <dd>
              {new Date(user.createdAt).toLocaleDateString(undefined, {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </dd>
          </div>
        </dl>
        <p className="muted">
          Your session stays in this tab’s memory. Refreshing or closing it
          signs you out.
        </p>
        <button className="secondary" onClick={auth.logout}>
          <LogOut size={17} />
          Log out
        </button>
      </section>
    </>
  );
}
