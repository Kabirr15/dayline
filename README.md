# Dayline

Dayline is a task manager built with React, NestJS, and PostgreSQL. It started as a full-stack learning project and is growing into a focused workspace for planning and doing your work.

[Dayline Vercel app](https://dayline-focus.vercel.app) is the live version. Create an account to start using it. The app runs on Vercel with PostgreSQL hosted by Neon.

## Features

- Create, edit, complete, and delete tasks. Search and sort your list, or filter it by completion status.
- Sign in to a private account, set a nickname, and choose a light, dark, or system theme.
- Use Dayline on desktop or mobile. The sign-in and registration pages share the same design, with [React Bits](https://reactbits.dev/) effects on the wordmark and desktop background and a static fallback for reduced motion.
- Create and switch between private workspaces for things like study and content. Deleting a workspace moves its tasks to Personal.
- Set High, Medium, or Low priority when creating or editing tasks. The list ranks higher priorities first by default.
- See the task list sooner with a compact overview of totals and completion.
- **Zen focus mode.** Preview the pond, choose a duration, and enter fullscreen. Pause or resume the countdown while the pond keeps moving. A completion message appears when time is up.
- **Resume in Zen.** Start from an active task or choose one on the Zen page. Save a checkpoint with the remaining time and an optional next step. Resume from the saved countdown, choose a fresh duration, or open **Checkpoints** to read your focus history from oldest to newest.

- **Pick up where you left off.** The Tasks dashboard highlights the latest unfinished Zen checkpoint across your workspaces. Resume opens that task in its workspace with the saved time and note.

## Run locally

Use Node 24.9 or later in the 24.x series and a local PostgreSQL instance. Create a development database and configure `DATABASE_URL` and `JWT_SECRET` in `backend/.env` using `backend/.env.example` as a template. Keep those values on the server. On localhost, Vite forwards browser requests under `/api` to the NestJS server on port 3000. Apply migrations before starting the API after pulling an update.

Start the API in one PowerShell terminal.

```powershell
cd backend
npm.cmd ci
npm.cmd run migration:run
npm.cmd run start:dev
```

From the repository root, start the frontend in another terminal.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open [Dayline](http://localhost:5173) or the [Swagger API](http://localhost:3000/docs).

## How it works

React and TanStack Query call the NestJS REST API. Browser login uses a PostgreSQL-backed session cookie, and the backend checks ownership for every task operation. TypeORM maps requests to SQL, `pg` sends the SQL to PostgreSQL, and migrations manage the database schema. Saving a Zen checkpoint updates the task’s resume state and inserts a history entry in one transaction. Passwords are hashed with scrypt. Refreshing restores the current session through `GET /auth/me`. Logging out revokes the browser session. The API also supports bearer JWTs for scripts.

| Guide | What it covers |
| --- | --- |
| [Frontend](frontend/README.md) | Setup, UI structure, and browser tests |
| [Backend](backend/README.md) | Database setup, migrations, and the API contract |
| [Learning guide](FRONTEND_LEARNING_GUIDE.md) | Follow a task from React through to PostgreSQL |

Both projects have build, lint, and test scripts. GitHub Actions checks the frontend and backend separately.
