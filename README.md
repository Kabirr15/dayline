# Dayline

Dayline is a focus workspace for days that get interrupted. Use it to plan your work, settle into a Zen session, and pick up where you left off when the day pulls you away.

**[Try the Dayline Vercel app](https://dayline-focus.vercel.app)**

## Why unfinished work follows you

A message comes in while you're halfway through a report. You switch to answering it, but part of your attention is still on the report. Researcher Sophie Leroy called this **attention residue**. Her 2009 research found that attention can linger on unfinished work and make it harder to perform the next task. [Leroy, 2009](https://doi.org/10.1016/j.obhdp.2009.04.002)

In follow-up research, Leroy and Theresa Glomb found that making a brief **ready-to-resume plan** helped reduce attention residue when people expected to return to their interrupted work under time pressure. That finding inspired Dayline's checkpoints. We built them around the moment you need to step away, while the next step is still fresh in your mind. [Leroy and Glomb, 2018](https://doi.org/10.1287/orsc.2017.1184)

## Try a Zen checkpoint

1. **Lock in on a task.** Choose how long you want to work and start a fullscreen Zen session by the animated pond.
2. **Save your place if you get pulled away.** Write the next action you want to take, such as “Open the draft and finish the comparison table.” Dayline saves the note and the exact time left.
3. **Come back when you're ready.** Your dashboard surfaces the latest unfinished checkpoint across your workspaces. Choose **Resume in Zen** to open the task in its workspace and continue the saved countdown.

You can revisit earlier notes in **Checkpoints**, start a fresh timer, or pause the clock while the pond keeps moving.

## Features

- Create, edit, complete, and delete tasks. Search and sort your list, or filter it by completion status.
- Sign in to a private account, set a nickname, and choose a light, dark, or system theme.
- Use Dayline on desktop or mobile. The sign-in and registration pages share the same design, with [React Bits](https://reactbits.dev/) effects on the wordmark and desktop background and a static fallback for reduced motion.
- Create and switch between private workspaces for things like study and content. Deleting a workspace moves its tasks to Personal.
- Set High, Medium, or Low priority when creating or editing tasks. The list ranks higher priorities first by default.
- See the task list sooner with a compact overview of totals and completion.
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
