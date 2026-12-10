# Dayline

A calm, responsive React workspace for the existing NestJS task API. Includes registration and login, overview, all/active/completed task views, task details and editing, completion toggles, confirmed deletion, title search, sorting, account settings, and light/dark/system themes. There is no demo-data fallback in the application.

## Run locally in Windows PowerShell

Use Node **24.9 or later in the 24.x series**, as required by the backend. The frontend alone supports Node 22.12+. Start your existing PostgreSQL service first.

Terminal 1:

```powershell
Set-Location D:\projects\task-manager\backend
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Configure DATABASE_URL and a random JWT_SECRET in .env if not already configured.
# CORS_ORIGINS must include http://localhost:5173.
npm.cmd run migration:run
npm.cmd run start:dev
```

Terminal 2:

```powershell
Set-Location D:\projects\task-manager\frontend
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open **http://localhost:5173**. Use that hostname rather than 127.0.0.1 because CORS checks the exact origin. API documentation: http://localhost:3000/docs. OpenAPI: http://localhost:3000/docs-json.

Never overwrite an existing backend `.env`. Never reset PostgreSQL. The existing ownership migration refuses to proceed when ownerless tasks already exist; resolve ownership explicitly in that situation.

## Architecture and design

`src/features/auth`, `tasks`, and `settings` own feature screens and typed API functions. `src/lib/api-client.ts` owns HTTP, bearer headers, timeouts, and safe error messages. `src/providers` owns in-memory authentication and local appearance preferences. `src/components` contains the shared shell, native accessible modal, brand, and feedback. `src/app/App.tsx` defines public and protected routes.

TanStack Query owns profiles and tasks. Successful mutations refresh the list; completion writes the server-confirmed response into the cache immediately. Mutations are deliberately pessimistic, so no speculative state or rollback is necessary. Request cancellation is passed through to fetch. Logout clears the query and mutation caches. Search and status filtering happen locally because the backend has no query endpoints for these features. Sorting uses ID order (newest/oldest creation order) or title.

The visual system uses self-hosted DM Sans, warm paper surfaces, forest-green accents, charcoal dark mode, quiet borders, and a compact sidebar that becomes mobile navigation. Plain CSS with shared design tokens keeps the styling understandable without an extra framework. Native dialogs provide focus containment and Escape dismissal; focus returns to the trigger. Motion animates the real completion ring; reduced-motion preferences disable movement. No invented priorities, dates, charts, or account-management APIs.

## API contract

| Method | Endpoint | Request | Response |
| --- | --- | --- | --- |
| POST | `/auth/register` | email, password | 201 profile |
| POST | `/auth/login` | email, password | 200 `{ accessToken }` |
| GET | `/auth/me` | bearer | 200 profile |
| PATCH | `/auth/me` | bearer, `nickname` (1–40 characters or `null`) | 200 updated profile |
| GET | `/workspaces` | bearer | 200 workspace array |
| POST | `/workspaces` | bearer, name | 201 workspace |
| DELETE | `/workspaces/:id` | bearer | 200 workspace removal and moved-task count |
| GET | `/tasks` | bearer, `workspaceId` query parameter | 200 task array |
| GET | `/tasks/:id` | bearer | 200 task (loaded when editing) |
| POST | `/tasks` | title, optional completed and priority, `workspaceId` query parameter | 201 task |
| PATCH | `/tasks/:id` | optional title, completed, and priority | 200 task |
| DELETE | `/tasks/:id` | bearer | 200 deleted task |

Profiles contain id, email, nickname, createdAt, updatedAt. Tasks contain id, title, completed, ownerId, createdAt, and updatedAt. Settings saves the nickname to PostgreSQL, and it appears in the greeting and sidebar after sign-in. Titles contain 1–120 characters and at least one non-space character. Passwords contain 12–128 characters and at least one non-space character. Emails are trimmed/lowercased. Registration does not return a token, so the UI logs in after successful registration. Duplicate email is 409; invalid credentials and expired tokens are 401; missing and foreign tasks are 404. The client also handles 403, 429, network failures and server errors without displaying internal error bodies.

## Authentication tradeoff

The JWT exists only in JavaScript memory. Refreshing or closing the tab signs out. There is no refresh endpoint and no invented persistent login. Memory storage avoids leaving tokens in browser storage, but does not eliminate XSS risk; keep dependencies patched and avoid unsafe HTML. The token expiry timer is only a UX aid; Nest verifies the signature, expiry, user, and ownership. 401 responses clear the session. Only theme preferences go to localStorage. Vite environment variables are public configuration, never secrets. Use HTTPS and configure the exact allowed frontend origin when deploying. Static hosting must rewrite application routes to `index.html`.

## Verification

```powershell
Set-Location D:\projects\task-manager\frontend
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
```

The browser suite uses installed Edge on Windows and Playwright Chromium in CI. It exercises the application with explicitly intercepted API fixtures; fixtures never enter production. Screenshots are written to ignored `test-results/`. Unit tests cover boundary validation, combined filtering/sorting, bearer headers, stale 401 responses, and error sanitization.

For a **real database integration test**, start the backend with its migrations applied, keep `backend/.env` pointed at the same database as the running API, and run:

```powershell
$env:RUN_LIVE = '1'
npm.cmd run test:e2e
Remove-Item Env:RUN_LIVE
```

The opt-in test registers two unique `dayline-e2e-…@example.com` accounts, exercises real browser CRUD and checks cross-account GET/PATCH/DELETE denial. Its cleanup uses the backend's `pg` dependency to delete only those exact accounts (and their test tasks via the existing cascade). It does not reset the database. Default frontend CI skips this test; backend CI retains its isolated PostgreSQL tests.

## Scope and next steps

Apply pending migrations with `npm.cmd run migration:run` from `backend` before starting the updated API. Existing tasks go into each account's Personal workspace and default to Medium priority. Use the sidebar selector to switch, the plus button to create, or the trash button on a selected workspace to delete it. Its tasks move to Personal. Each workspace has its own task list and counts. Tasks sort by priority by default, with newest first within each priority. Token refresh, due dates, descriptions, account deletion, and password changes would require backend extensions. Large task collections would benefit from server-side pagination and filtering.

## Two-minute demonstration

1. Register an account and explain the separate registration and login requests.
2. Create “Explain the request lifecycle” and edit its title.
3. Complete it; point to statistics derived from the API response.
4. Find it with search, open Completed, then mark it active again.
5. Open Settings and switch light/dark/system appearance.
6. Cancel a delete once, then confirm it. Log out and show protected-route redirection.
7. Explain how Nest's ownership predicates prevent access even if a caller changes a task ID.

See [the learning guide](../FRONTEND_LEARNING_GUIDE.md) for the complete request lifecycle and team-lead questions.
