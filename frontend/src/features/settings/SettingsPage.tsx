import { useState, type FormEvent } from "react";
import { useOutletContext } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Monitor, Moon, Sun, Check, LogOut } from "lucide-react";
import { authApi } from "../auth/api";
import type { WorkspaceContext } from "../../components/Layout";
import { useTheme } from "../../providers/ThemeProvider";
import { useAuth } from "../../providers/AuthProvider";
export function SettingsPage() {
  const { user } = useOutletContext<WorkspaceContext>();
  const { theme, setTheme } = useTheme();
  const auth = useAuth();
  const client = useQueryClient();
  const [nickname, setNickname] = useState(user.nickname ?? "");
  const [nicknameError, setNicknameError] = useState("");
  const saveNickname = useMutation({
    mutationFn: async (value: string | null) => {
      await client.cancelQueries({ queryKey: ["me"] });
      return authApi.updateNickname(value);
    },
    onSuccess: (profile) => {
      client.setQueryData(["me"], profile);
      void client.invalidateQueries({ queryKey: ["me"] });
      setNickname(profile.nickname ?? "");
    },
  });

  function submitNickname(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = nickname.trim();
    if (Array.from(value).length > 40 || /\p{Cc}/u.test(value)) {
      setNicknameError("Use up to 40 characters on one line.");
      return;
    }
    setNicknameError("");
    saveNickname.mutate(value || null);
  }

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
        <form className="nickname-form" onSubmit={submitNickname}>
          <label htmlFor="nickname">Nickname</label>
          <p id="nickname-help" className="field-hint">
            Use up to 40 characters. Leave it blank to remove your nickname.
          </p>
          <div className="nickname-controls">
            <input
              id="nickname"
              autoComplete="nickname"
              value={nickname}
              disabled={saveNickname.isPending}
              aria-invalid={!!nicknameError}
              aria-describedby={
                nicknameError ? "nickname-help nickname-error" : "nickname-help"
              }
              onChange={(event) => {
                setNickname(event.target.value);
                setNicknameError("");
                saveNickname.reset();
              }}
            />
            <button
              className="secondary"
              disabled={
                saveNickname.isPending ||
                nickname.trim() === (user.nickname ?? "")
              }
            >
              {saveNickname.isPending ? "Saving…" : "Save nickname"}
            </button>
          </div>
          {nicknameError && (
            <p id="nickname-error" className="field-error" role="alert">
              {nicknameError}
            </p>
          )}
          {saveNickname.error && (
            <p className="form-error" role="alert">
              {saveNickname.error.message}
            </p>
          )}
          {saveNickname.isSuccess && (
            <p className="field-hint" role="status">
              Nickname saved.
            </p>
          )}
        </form>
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
