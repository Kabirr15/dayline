# Dayline Frontend

A calm, responsive React workspace for the existing NestJS task API. Includes registration and login, private workspaces, task priorities and filters, account settings, and light/dark/system themes. Zen includes a standalone focus timer and task-linked checkpoints.

## Run locally in Windows PowerShell

Use Node **24.9 or later in the 24.x series**, as required by the backend. The frontend alone supports Node 22.12+. Start your existing PostgreSQL service first.

From the repository root, start the API in the first terminal.

```powershell
cd backend
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Configure DATABASE_URL and a random JWT_SECRET in .env if not already configured.
# CORS_ORIGINS must include http://localhost:5173.
npm.cmd run migration:run
npm.cmd run start:dev
```

From the repository root, start Vite in a second terminal.

```powershell
cd frontend
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open the [local frontend](http://localhost:5173). The API allowlist must include the exact frontend origin you open in the browser. [Swagger](http://localhost:3000/docs) · [OpenAPI JSON](http://localhost:3000/docs-json)

Never overwrite an existing backend `.env`. Never reset PostgreSQL. The existing ownership migration refuses to proceed when ownerless tasks already exist; resolve ownership explicitly in that situation.

## Resume in Zen

- Click **Lock in** on an active task or select one in Zen. Choose **Focus without a task** to use the standalone timer.
- Leave a task-linked session or let the timer finish, then **Save checkpoint** with an optional next step. Dayline saves the time left and shows it in Tasks and the Zen picker.
- **Resume in Zen** loads the latest saved task state before starting. **Reset timer** lets you choose a new duration, and **Keep saved timer** cancels that choice.
- **Checkpoints** opens a summary with the saved checkpoint count, remaining time, and next step. **View history** flips to the chronological list. Long histories scroll within the card, and reduced-motion settings skip the animation.
- **Pick up where you left off** surfaces the latest unfinished checkpoint on the Tasks dashboard across workspaces. Saved checkpoints survive signing out and back in.

## Architecture and design

The feature folders under `src/features` own their screens and typed API functions, including the Zen scene and task checkpoint dialog. `src/lib/api-client.ts` owns HTTP, cookies, timeouts, and safe error messages. `src/providers` restores browser authentication and local appearance preferences. `src/components` contains the shared shell, native accessible modal, brand, and feedback. `src/app/App.tsx` defines public and protected routes.

TanStack Query caches profiles, workspaces, task lists and details, and checkpoint history. Successful mutations refresh the list; completion writes the server-confirmed response into the cache immediately. Mutations are deliberately pessimistic, so no speculative state or rollback is necessary. Request cancellation is passed through to fetch. Logout clears the query and mutation caches. Search and status filtering happen locally because the backend has no query endpoints for these features. Sorting supports priority, creation order, and title.

The visual system uses self-hosted DM Sans, warm paper surfaces, forest-green accents, charcoal dark mode, quiet borders, and a compact sidebar that becomes mobile navigation. Plain CSS with shared design tokens keeps the styling understandable without an extra framework. Native dialogs provide focus containment and Escape dismissal; focus returns to the trigger. Zen uses a muted pond loop with a still image for reduced motion.

## API contract

| Method | Endpoint | Request | Response |
| --- | --- | --- | --- |
| POST | `/auth/register` | email, password | 201 profile |
| POST | `/auth/session` | email, password | 200 profile and session cookie |
| DELETE | `/auth/session` | session cookie | 204 and cleared cookie |
| GET | `/auth/me` | session cookie | 200 profile |
| PATCH | `/auth/me` | session cookie, `nickname` (1–40 characters or `null`) | 200 updated profile |
| GET | `/workspaces` | session cookie | 200 workspace array |
| POST | `/workspaces` | session cookie, name | 201 workspace |
| DELETE | `/workspaces/:id` | session cookie | 200 workspace removal and moved-task count |
| GET | `/tasks` | session cookie, `workspaceId` query parameter | 200 task array |
| GET | `/tasks/resume` | session cookie | 200 `{ task }` with the latest resumable task or `null` |
| GET | `/tasks/:id` | session cookie | 200 task, loaded when editing or entering task-linked Zen |
| POST | `/tasks` | title, optional completed and priority, `workspaceId` query parameter | 201 task |
| PATCH | `/tasks/:id` | optional title, completed, priority, and next step | 200 task |
| GET | `/tasks/:id/focus-checkpoints` | session cookie | 200 checkpoint array |
| POST | `/tasks/:id/focus-checkpoints` | session cookie, attempt ID, remaining time in milliseconds, completion flag, and optional note | 201 updated task |
| DELETE | `/tasks/:id` | session cookie | 200 deleted task |

Profiles contain id, email, nickname, createdAt, updatedAt. Tasks include workspace, priority, and the nullable `nextStep` and `focusRemainingMs` fields. Settings saves the nickname to PostgreSQL, and it appears in the greeting and sidebar after sign-in. Titles contain 1–120 characters and at least one non-space character. Passwords contain 12–128 characters and at least one non-space character. Emails are trimmed/lowercased. Registration does not return a token, so the UI logs in after successful registration. Duplicate email is 409; invalid credentials and expired tokens are 401; missing and foreign tasks are 404. The client also handles 403, 429, network failures and server errors without displaying internal error bodies.

## Browser authentication

Browser sign-in sets an `HttpOnly` session cookie. At startup React checks `GET /auth/me` before rendering a protected page. Refreshing keeps you signed in while the session is valid. Logout revokes the session and clears authenticated client caches. Theme preferences use localStorage.

Vite proxies `/api` to the local NestJS server. In deployment, route `/api` to NestJS under the same HTTPS origin and configure `CORS_ORIGINS` on the backend with that origin. Static hosting must also serve `index.html` for frontend routes. Vite environment variables are public configuration.

## Verification

```powershell
cd frontend
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
```

The browser suite uses installed Edge on Windows and Playwright Chromium in CI. It exercises the application with explicitly intercepted API fixtures; fixtures never enter production. Screenshots are written to ignored `test-results/`. Unit tests cover boundary validation, combined filtering/sorting, browser credentials, stale 401 responses, and error sanitization.

For a **real database integration test**, start the backend with its migrations applied, keep `backend/.env` pointed at the same database as the running API, and run:

```powershell
$env:RUN_LIVE = '1'
npm.cmd run test:e2e
Remove-Item Env:RUN_LIVE
```

The opt-in test registers two unique `dayline-e2e-…@example.com` accounts, exercises browser CRUD, checkpoint persistence across sign-in, duplicate-save handling, and cross-account denial. Its cleanup uses the backend's `pg` dependency to delete only those exact accounts (and their test tasks via the existing cascade). It does not reset the database. Default frontend CI skips this test; backend CI retains its isolated PostgreSQL tests.

## Workspace behavior

Apply pending migrations with `npm.cmd run migration:run` from `backend` before starting the updated API. Existing tasks go into each account's Personal workspace and default to Medium priority. Use the sidebar selector to switch, the plus button to create, or the trash button on a selected workspace to delete it. Its tasks move to Personal. Each workspace has its own task list and counts. Tasks sort by priority by default, with newest first within each priority. Token refresh, due dates, descriptions, account deletion, and password changes would require backend extensions. Large task collections would benefit from server-side pagination and filtering.

## Two-minute demonstration

1. Register an account and explain the separate registration and login requests.
2. Create “Explain the request lifecycle” and edit its title.
3. Lock in on the task, save a checkpoint, then reopen Zen to show the saved countdown. Open Checkpoints to see the recorded note and time.
4. Find it with search, open Completed, then mark it active again.
5. Open Settings and switch light/dark/system appearance.
6. Cancel a delete once, then confirm it. Log out and show protected-route redirection.
7. Explain how Nest's ownership predicates prevent access even if a caller changes a task ID.

See [the learning guide](../FRONTEND_LEARNING_GUIDE.md) for the complete request lifecycle and team-lead questions.
