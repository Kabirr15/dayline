import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Check,
  Mail,
  LockKeyhole,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { authApi, credentialsSchema } from "./api";
import { useAuth } from "../../providers/AuthProvider";
import { Brand } from "../../components/Brand";
import { EtherFabric } from "./EtherFabric";
import TechText from "./TechText";

const signInWordmark = (
  <TechText
    text="dayline."
    className="sign-in-wordmark"
    fontSize={106}
    fontWeight={700}
    align="left"
    accentColor="var(--wordmark-accent)"
    accentPeriod
    dashLength={3}
    dashGap={2}
    strokeWidth={1.2}
    specks={6}
    labels={false}
    sweep={false}
  />
);
export function AuthPage({ register = false }: { register?: boolean }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [registered, setRegistered] = useState(false);
  const mutation = useMutation({
    mutationFn: async (data: { email: string; password: string }) => {
      if (register && !registered) {
        await authApi.register(data);
        setRegistered(true);
      }
      return authApi.login(data);
    },
    onSuccess: (result) => {
      auth.login(result);
      navigate("/", { replace: true });
    },
  });
  if (auth.authenticated) return <Navigate to="/" replace />;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (auth.checking || mutation.isPending) return;
    const data = new FormData(event.currentTarget);
    const result = credentialsSchema.safeParse({
      email: String(data.get("email")).trim().toLowerCase(),
      password: data.get("password"),
    });
    if (!result.success) {
      setErrors(
        Object.fromEntries(
          result.error.issues.map((issue) => [issue.path[0], issue.message]),
        ),
      );
      return;
    }
    setErrors({});
    mutation.mutate(result.data);
  }
  return (
    <main className="auth-page">
      <section className="auth-story">
        <EtherFabric />
        <div className="auth-brand">
          <Brand wordmark={signInWordmark} />
        </div>
        <div className="story-copy">
          <span className="eyebrow">MAKE ROOM FOR WHAT MATTERS</span>
          <h1>
            A little clarity.
            <br />A better day.
          </h1>
          <p>
            Get it out of your head.
            <br />
            Find your focus. Move things forward.
          </p>
        </div>
        <div className="story-footer">
          <span>Your day, with intention.</span>
          <span>ONE THING AT A TIME</span>
        </div>
      </section>
      <section className="auth-form-panel" aria-labelledby="auth-form-heading">
        <div className="auth-form-wrap">
          <h2 id="auth-form-heading">
            {register ? "Create your account." : "Welcome back."}
          </h2>

          {auth.expired && (
            <p className="notice" role="status">
              Your session has expired. Sign in to pick up where you left off.
            </p>
          )}
          {registered && (
            <p className="notice" role="status">
              <Check size={16} />
              Account created. You can now sign in.
            </p>
          )}
          <form onSubmit={submit} noValidate>
            <label htmlFor="email">Email address</label>
            <div className="auth-input">
              <Mail className="auth-input-icon" size={17} aria-hidden="true" />
              <input
                autoFocus
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                maxLength={254}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-error" : undefined}
                required
              />
            </div>
            {errors.email && (
              <p className="field-error" id="email-error">
                {errors.email}
              </p>
            )}
            <label htmlFor="password">Password</label>
            <div className="password-field auth-input">
              <LockKeyhole
                className="auth-input-icon"
                size={17}
                aria-hidden="true"
              />
              <input
                id="password"
                name="password"
                type={show ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                minLength={12}
                maxLength={128}
                aria-invalid={!!errors.password}
                aria-describedby={
                  register || errors.password ? "password-help" : undefined
                }
                required
              />
              <button
                className="icon-button"
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {(register || errors.password) && (
              <p
                className={errors.password ? "field-error" : "field-hint"}
                id="password-help"
              >
                {errors.password ||
                  "12–128 characters, with at least one non-space character."}
              </p>
            )}
            {mutation.error && (
              <p className="form-error" role="alert">
                {mutation.error.message}
              </p>
            )}
            <button
              className="primary auth-submit"
              disabled={auth.checking || mutation.isPending}
              type="submit"
            >
              {auth.checking || mutation.isPending
                ? "Just a moment…"
                : register && !registered
                  ? "Create your workspace"
                  : "Sign in"}
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="auth-switch">
            {register ? "Already have an account?" : "New to Dayline?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create an account"}
              <ArrowRight size={14} />
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
