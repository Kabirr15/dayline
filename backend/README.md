# Dayline Backend

NestJS 11 and TypeScript API with PostgreSQL, TypeORM, JWT, Swagger, Jest, and Supertest. The API listens on port 3000 and allows the Vite development origin on port 5173 by default.

## Local setup

1. Use Node.js 24 and npm. Start an existing local PostgreSQL server.
2. In pgAdmin or psql, connect as a PostgreSQL administrator. Create a new login role called task_app with a password and a dedicated database called task_manager owned by that role. In psql you can run:

   ```sql
   CREATE ROLE task_app LOGIN;
   \password task_app
   CREATE DATABASE task_manager OWNER task_app;
   ```

3. From the repository root, run:

   ```powershell
   cd backend
   npm.cmd ci
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

4. Set DATABASE_URL and JWT_SECRET in .env using the role password and the generated secret. Percent-encode special characters in the URL password. Keep .env out of Git.

   | Variable | Purpose |
   | --- | --- |
   | DATABASE_URL | PostgreSQL URL for the application database |
   | JWT_SECRET | Random signing secret, at least 32 bytes |
   | JWT_EXPIRES_IN_SECONDS | Access token lifetime, defaults to 900 |
   | PORT | API port, defaults to 3000 |
   | CORS_ORIGINS | Comma-separated origins without paths or trailing slashes. Defaults to http://localhost:5173 outside production |
   | TEST_DATABASE_URL | Separate PostgreSQL database ending in _test, required for e2e |

5. Apply migrations and start the API:

   ```powershell
   npm.cmd run migration:run
   npm.cmd run migration:show
   npm.cmd run start:dev
   ```

Open http://localhost:3000/docs for Swagger or http://localhost:3000/docs-json for the OpenAPI document. The migration CLI and Nest use the same TypeORM options. Schema synchronization is disabled. For compiled deployments run npm run build, then npx typeorm migration:run -d dist/database/data-source.js, then npm run start:prod with the deployment environment set.

## API contract

JSON requests use Content-Type: application/json. For protected routes send Authorization: Bearer followed by the accessToken from login. Register returns a profile. Scripts can use the bearer token from `POST /auth/login` until it expires. The browser uses `POST /auth/session`, then calls `GET /auth/me` to restore its signed-in state on refresh.

| Method | Path | Request | Success |
| --- | --- | --- | --- |
| GET | / | — | 200 plain text |
| GET | /about | — | 200 plain text |
| POST | /auth/register | email, password | 201 profile |
| POST | /auth/login | email, password | 200 { accessToken } |
| POST | /auth/session | email, password, allowed origin and browser request header | 200 profile and `HttpOnly` cookie |
| DELETE | /auth/session | session cookie, allowed origin and browser request header | 204 |
| GET | /auth/me | Bearer token | 200 profile |
| PATCH | /auth/me | Bearer token and `nickname` (1–40 characters or `null`) | 200 updated profile |
| GET | /workspaces | Bearer token | 200 workspace array, Personal first |
| POST | /workspaces | Bearer token, name | 201 workspace |
| DELETE | /workspaces/:id | Bearer token | 200 `{ id, personalId, movedTasks }` |
| GET | /tasks | Bearer token, optional `workspaceId` query parameter | 200 task array ordered by id |
| GET | /tasks/resume | Browser session or bearer token | 200 `{ task }` with the latest resumable task or `null` |
| GET | /tasks/:id | Bearer token | 200 task |
| POST | /tasks | Bearer token, title, optional completed and priority, optional `workspaceId` query parameter | 201 task |
| PATCH | /tasks/:id | Bearer token, optional title, completed, priority, and `nextStep` | 200 task |
| GET | /tasks/:id/focus-checkpoints | Bearer token | 200 checkpoints, newest first |
| POST | /tasks/:id/focus-checkpoints | Bearer token, `attemptId`, `remainingMs`, `completed`, optional `note` | 201 updated task |
| DELETE | /tasks/:id | Bearer token | 200 deleted task |

Profile fields are id, email, nickname, createdAt, and updatedAt. An unset nickname is `null`. Task fields include id, title, completed, priority, ownerId, workspaceId, nextStep, focusRemainingMs, createdAt, and updatedAt. IDs are positive integers and timestamps are ISO 8601 strings. A title must contain a non-whitespace character and be 1–120 characters long. completed defaults to false. Email is trimmed and lowercased. Passwords must contain a non-whitespace character and be 12–128 characters long.

Validation failures return 400, including unknown fields and explicit nulls. Auth failures return 401. Missing or foreign-owned tasks return 404. Duplicate email returns 409. Error JSON includes statusCode and message, which can be an array for validation failures. Unexpected errors receive a generic 500.

Each account starts with a Personal workspace. The workspace migration assigns existing tasks to their owner's Personal workspace. A workspace name is 1–48 characters and is unique per account, ignoring case. Task responses include `workspaceId`. `GET /tasks` without a workspace ID still lists all of the caller's own tasks, and `POST /tasks` without it creates a task in Personal. The API verifies workspace ownership, and PostgreSQL requires the task and workspace to share the same owner.

Deleting a workspace moves its tasks to Personal in the same database transaction. Personal itself cannot be deleted. Task priority can be `high`, `medium`, or `low`. Existing tasks and new tasks without a priority default to `medium`.

## Browser sessions

The browser receives a random session ID that is valid for seven days. PostgreSQL stores only its hash, associated user, and expiry. Logout revokes that session. Cookie-authenticated writes require an exact allowed origin and the `X-Dayline-Request: 1` header. In production the host-only cookie is `Secure`, so serve the app over HTTPS.

## Zen checkpoints

`GET /tasks/resume` selects the latest saved checkpoint across the account’s active tasks. A task qualifies when it has a saved countdown or next step. The lookup uses checkpoint order, so updating the title or priority does not change its place.


A checkpoint request includes a UUID v4 `attemptId`, integer `remainingMs` between 0 and 86,400,000, a boolean `completed`, and an optional trimmed note of 1–240 characters. A task can keep its existing next step when the request omits the note. Zero remaining time or completing the task clears the resumable countdown.

`TasksService` locks the owned task row and saves the checkpoint and current resume state in one PostgreSQL transaction. Retrying the same attempt ID for the same task returns the current task without inserting another checkpoint. A new checkpoint for a completed task returns 409. Both history and save requests verify ownership.

The migrations add the nullable task fields and a `focus_checkpoints` table. Existing next-step notes are carried into history. Deleting a task removes its checkpoints, while moving a task to Personal keeps its history.

## PowerShell demo

```powershell
$api = 'http://localhost:3000'
$creds = @{ email = "demo-$([guid]::NewGuid())@example.com"; password = 'correct horse battery staple' } | ConvertTo-Json
Invoke-RestMethod "$api/auth/register" -Method Post -ContentType 'application/json' -Body $creds
$login = Invoke-RestMethod "$api/auth/login" -Method Post -ContentType 'application/json' -Body $creds
$headers = @{ Authorization = "Bearer $($login.accessToken)" }
Invoke-RestMethod "$api/auth/me" -Headers $headers
$task = Invoke-RestMethod "$api/tasks" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"title":"Explain TypeORM"}'
Invoke-RestMethod "$api/tasks" -Headers $headers
$checkpoint = @{
  attemptId = [guid]::NewGuid().ToString()
  remainingMs = 1440000
  completed = $false
  note = 'Review how repository.save works'
} | ConvertTo-Json
$checkpointUrl = "$api/tasks/$($task.id)/focus-checkpoints"
Invoke-RestMethod $checkpointUrl -Method Post -Headers $headers -ContentType 'application/json' -Body $checkpoint
Invoke-RestMethod $checkpointUrl -Headers $headers
Invoke-RestMethod "$api/tasks/$($task.id)" -Method Patch -Headers $headers -ContentType 'application/json' -Body '{"completed":true}'
# Before deleting, restart the API and GET the task to demonstrate persistence.
# Register and log in as a second user, then use that token to demonstrate a 404 on the first user's task.
Invoke-RestMethod "$api/tasks/$($task.id)" -Method Delete -Headers $headers
```

## Tests

Create a separate login role and empty database, such as task_manager_test owned by task_test. Set TEST_DATABASE_URL in .env or the current PowerShell session. The e2e suite runs migrations in that database and cleans up the two uniquely named accounts it creates. Unit tests use mocks and need no database.

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test -- --runInBand
npm.cmd run test:e2e
```

## Architecture

Controllers map HTTP requests to services. DTOs and the shared app configuration validate input. The JWT guard loads the account identified by the verified token. TasksService scopes repository queries to that account. TypeORM entities map rows and relationships, and migrations apply the schema explicitly. See [BACKEND_LEARNING_GUIDE.md](BACKEND_LEARNING_GUIDE.md) for examples and interview questions.

## Troubleshooting

- Connection refused means PostgreSQL may be stopped or listening on a different host or port.
- Authentication failed means the PostgreSQL URL credentials or role need checking.
- A missing table or column, such as `focus_checkpoints` or `focusRemainingMs`, means migrations may still need to run against the database the API uses.
- The owner migration intentionally stops if the persistence-only branch already wrote ownerless tasks. Preserve that database and explicitly map its rows to real owners before upgrading, or start the final branch with a separate database.
- A 401 after login may mean the token expired or the client sent the wrong Authorization header.
- A browser CORS error often means CORS_ORIGINS omits the frontend's exact scheme, host, or port.
- If PowerShell blocks npm.ps1, use npm.cmd as in the commands above.
