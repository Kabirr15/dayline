# Learning the Dayline frontend

Think of the frontend as the desk where someone writes down work, and the backend as the filing room that checks identities and stores it safely. Neither can replace the other.

## React, Vite and TypeScript

React builds a screen from reusable functions called components. `TaskRow` describes one task. A list renders that component once per task using a stable database ID as its key. React updates the relevant DOM when data changes instead of rebuilding the whole page.

Vite runs the local development server and updates modules as you save files. Its production build bundles JavaScript, CSS and self-hosted fonts into `frontend/dist`. TypeScript checks the shapes of values while developing; it cannot prove that an arbitrary HTTP response is valid at runtime.

## Props, state and hooks

Props are inputs passed by a parent. In `<TaskRow task={task} edit={openEditor} />`, the row receives the task and an action. State is memory owned by a mounted component. `const [search, setSearch] = useState('')` remembers what the person typed. Calling `setSearch('React')` asks React to render the filtered result.

Hooks connect a component to React features. Call them at the top level, not inside a condition or loop, so their order stays consistent. `useState` stores interface state. `useEffect` synchronizes with something outside React, such as listening for system theme changes, scheduling token expiration, or opening a native dialog. An effect's cleanup removes listeners or timers when it is replaced or the component unmounts. Development StrictMode deliberately repeats setup and cleanup to expose mistakes.

Derived values such as completed-task counts are calculated from tasks instead of stored as a second source of truth. Keeping two versions would allow them to disagree.

## Routing and forms

React Router maps paths to components without downloading another HTML document on every click. `App.tsx` defines `/login`, `/register`, `/`, `/tasks`, `/active`, `/completed`, and `/settings`. The layout uses `Outlet` to show the selected screen. Unauthenticated users are redirected to login. This is convenience, not API security.

Forms use real labels, inputs and submit buttons. The submit handler prevents a document reload, reads `FormData`, validates with Zod, and starts a mutation. Zod catches common mistakes before the request, while Nest DTOs enforce the same constraints for every client. Short forms do not need React Hook Form here. Failed submissions keep input values and show an accessible error. Buttons disable while saving to prevent duplicate writes.

## Calling NestJS and understanding CORS

All requests pass through `src/lib/api-client.ts`. For example, `tasksApi.create({ title: 'Read about hooks' })` sends JSON to `POST /tasks`. `VITE_API_BASE_URL` selects the API origin. Fetch automatically manages the HTTP request; our client adds the bearer token and handles errors.

The browser considers port 5173 and port 3000 different origins. CORS tells the browser which frontend origins the API accepts. Authorization and JSON requests can trigger an OPTIONS preflight. Nest already allows `http://localhost:5173`; using `http://127.0.0.1:5173` is a different origin. CORS does not protect against arbitrary API clients and never replaces JWT verification.

Vite embeds `VITE_` variables into public browser code at build time. Changing a production environment file after building does not rewrite an existing bundle. A base URL is safe there. A PostgreSQL password or JWT signing secret is not.

## Server state and TanStack Query

Server state belongs to the API. TanStack Query caches it using keys such as `['tasks']` and `['me']`, exposes pending/error/success states, and refetches stale data. Client state, such as a search term or open dialog, stays in React state.

`useQuery` reads data; `useMutation` creates, updates or deletes it. After a successful task write, `invalidateQueries({ queryKey: ['tasks'] })` marks the list stale and refetches active subscribers. Completion also replaces the matching cached row with the response Nest confirmed. We do not optimistically claim success, so a failed mutation leaves the previous task unchanged. This simpler approach avoids rollback races for a small application.

Search and sort transform a copied array without mutating the cache. Dates and completion statistics come from real tasks. There is no historical productivity chart because the database does not record that history.

## JWT authentication

Registration returns a profile. Login returns `{ accessToken }`. The app stores that token in memory and sends `Authorization: Bearer …` for subsequent requests. `/auth/me` returns account information. The frontend can decode the expiry to schedule a logout, but only the backend can verify the signature.

There is no refresh-token endpoint. Reloading the page clears memory and requires login. This avoids storing an access token in localStorage, where it would persist, but malicious JavaScript could still act as a signed-in user. React escapes rendered text; the app does not insert arbitrary HTML. Keep the browser and dependencies patched.

Logout clears both the token and all query/mutation caches so the next account cannot see the previous account's data. The API client ignores an old request's 401 for session-expiration purposes if another token has since replaced it. Nest is responsible for rejecting expired tokens and enforcing ownership even when the frontend is bypassed.

## Complete task-creation lifecycle

1. The person opens New task. The dialog contains focus and gives the title input initial focus.
2. Submit reads the title and Zod checks it. A mutation calls the typed tasks API.
3. The central client sends JSON plus the JWT to `POST /tasks` on NestJS.
4. Nest's JWT guard verifies the signature and expiry, then looks up the user. The client never chooses the owner ID.
5. The ValidationPipe checks `CreateTaskDto`, rejecting extra fields, blanks and invalid types.
6. `TasksController.create` passes the authenticated user ID and allowed fields to `TasksService`.
7. The TypeORM repository maps the Task entity to an INSERT. TypeORM uses the `pg` driver to send the query to PostgreSQL.
8. PostgreSQL enforces constraints, generates the ID and timestamps, and stores the row. No in-memory frontend list is the source of persistence.
9. The result travels through pg, TypeORM, Nest and HTTP back to React as a 201 response.
10. TanStack Query invalidates the task list. A new GET loads the stored rows, the dashboard recalculates counts, and the UI closes the dialog and announces success. Failure instead keeps the dialog open and displays an error.

## Navigation through the code

| Location | Responsibility |
| --- | --- |
| `frontend/src/main.tsx` | Mount React and shared providers |
| `frontend/src/app/App.tsx` | Routes and signed-in layout boundary |
| `frontend/src/features/auth` | Credentials, profile API, login and registration |
| `frontend/src/features/tasks` | Task API, list, editor, delete confirmation and completion |
| `frontend/src/features/settings` | Theme choice and account information |
| `frontend/src/providers` | Session and theme state |
| `frontend/src/components` | Shared shell, brand, feedback and native modal |
| `frontend/src/styles/index.css` | Semantic design tokens, themes and responsive layouts |
| `frontend/tests` | Browser interaction tests and opt-in real API tests |

## Accessibility and small interaction details

A visible focus outline tells keyboard users where they are. Native dialog containment prevents Tab from escaping into the page behind the dialog. Escape dismisses a non-busy dialog and focus returns to the trigger. Delete initially focuses the safe action. Inputs have labels, invalid-state descriptions and error announcements. Completion combines a checkmark, text and strikethrough rather than color alone. The progress ring has an accessible numeric value. Reduced-motion settings suppress movement. Buttons have subtle press feedback; task-list navigation remains immediate.

## GitHub Actions

The separate frontend workflow installs exactly the lockfile (`npm ci`), runs ESLint, checks types, runs unit tests, produces a production bundle, installs Chromium, and runs browser tests. Failed browser artifacts are uploaded for inspection. The existing backend workflow is unchanged. The live frontend integration test is opt-in locally because it needs the configured PostgreSQL database and cleans up its own two accounts. Default browser fixtures test UI behavior, not database correctness.

## Questions your team lead might ask

| Question | A clear answer |
| --- | --- |
| Why React and Vite? | React gives reusable stateful UI; Vite supplies a small, fast development and build setup for this client application. |
| Why not store tasks in context? | Tasks are server state. Query handles loading, caching and refetches; context holds only session and theme. |
| Does TypeScript validate the API? | No. It checks our code at build time. Zod validates form input, and backend DTOs validate requests at runtime. |
| Why log in after registering? | The actual registration endpoint returns a profile, not a token. |
| Why does refresh sign out? | The access token lives only in memory, and the backend has no refresh mechanism. |
| Can a person change the owner ID? | The DTO rejects unknown input fields. Nest supplies the user ID from the verified token, and queries constrain both task and owner. |
| Why return 404 for another person's task? | It avoids exposing whether a private task exists. |
| What happens if a save fails? | Existing data remains visible; the form remains open with an error and a retryable submit action. |
| Why no optimistic updates? | Server-confirmed writes are simpler and avoid rollback races. Optimism is a future latency improvement, not a correctness requirement. |
| Why client-side search? | The current API returns the full user list and has no pagination or search contract. Larger collections need backend changes. |
| Why does a frontend route guard not secure data? | Someone can call HTTP directly. Only the backend can enforce authentication and ownership. |
| How did you test it? | Unit tests exercise validation and client failures; browser tests cover interactions and responsive widths; an opt-in live test verifies real registration, persistence and ownership. |
| What needs changing for deployment? | Supply a public API URL at build time, serve routes through index.html, use HTTPS, and allow the deployed frontend origin in backend CORS. |
