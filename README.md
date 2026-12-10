# Dayline

Dayline is a task manager built with React, NestJS, and PostgreSQL. It started as a full-stack learning project and is growing into a focused workspace for planning and doing your work.

## In this repository

- Create, edit, complete, and delete tasks. Search and sort your list, or filter it by completion status.
- Sign in to a private account, set a nickname, and choose a light, dark, or system theme.
- Use Dayline on desktop or mobile. The sign-in and registration pages share the same design, with [React Bits](https://reactbits.dev/) effects on the wordmark and desktop background and a static fallback for reduced motion.
- Create and switch between private workspaces for things like study and content. Deleting a workspace moves its tasks to Personal.
- Set High, Medium, or Low priority when creating or editing tasks. The list ranks higher priorities first by default.
- See the task list sooner with a compact overview of totals and completion.

- **Zen focus mode.** Preview the pond, choose a duration, and enter fullscreen. Pause or resume the countdown while the pond keeps moving. A completion message appears when time is up.

Dayline currently runs locally. Task-linked focus sessions and optional AI help are ideas for future updates.

## Run locally

Use Node 24 and a local PostgreSQL instance. Create a development database and configure `DATABASE_URL` and `JWT_SECRET` in `backend/.env` using `backend/.env.example` as a template. Keep those values on the server. The frontend defaults to `http://localhost:3000`.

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

React and TanStack Query call the NestJS REST API. Authentication uses JWTs, and the backend checks ownership for every task operation. TypeORM maps requests to SQL, `pg` sends the SQL to PostgreSQL, and migrations manage the database schema. Passwords are hashed with scrypt. The browser holds the access token in memory, so refreshing requires signing in again.

| Guide | What it covers |
| --- | --- |
| [Frontend](frontend/README.md) | Setup, UI structure, and browser tests |
| [Backend](backend/README.md) | Database setup, migrations, and the API contract |
| [Learning guide](FRONTEND_LEARNING_GUIDE.md) | Follow a task from React through to PostgreSQL |

Both projects have build, lint, and test scripts. GitHub Actions checks the frontend and backend separately.
