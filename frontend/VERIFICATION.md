# Verification — 8 December 2026

## Backend audit

Started from clean `feature/backend-ci` at `cbaa086`, preserving the backend-ready branch chain. Inspected controllers, DTOs, services, entities, JWT guard/configuration, CORS, environment validation, migrations, Swagger, package scripts, backend learning guide and CI. No AGENTS.md was found in the project or its inspected parent directories. Read the supplied design skills and applied Emil's interaction guidance; marketing-page hero and animation prescriptions were superseded by the requested practical application design.

The existing backend uses port 3000, `/docs` and `/docs-json`, title/completed task writes, profile-only registration and bearer JWT login. No backend source, authentication or schema definitions were changed. The configured local database was missing both migrations; both existing migrations were applied successfully through the documented CLI. There was no database reset.

## Frontend checks

| Check | Result |
| --- | --- |
| Clean `npm ci` | Passed, 221 packages installed |
| Dependency audit | Zero known vulnerabilities at verification |
| TypeScript | Passed |
| ESLint | Passed |
| Vitest | 8 tests passed |
| Vite production build | Passed; largest JS chunk approximately 318 kB before gzip |
| Browser suite with RUN_LIVE=1 | 5 tests passed in Edge |
| Existing backend Jest unit suite | 2 suites, 4 tests passed |
| Browser runtime exceptions | None in inspected flows |

Build output has harmless upstream Zod pure-comment annotation warnings. Patched Vitest 4.1.12 is pinned. npm 10's dependency-tree resolver crashed while changing Vitest; npm 11 resolved the update, and a subsequent normal npm 10 clean installation succeeded with the committed lockfile.

## Real integration

The live browser test registered an account, automatically logged in, fetched the profile, created and edited a task, toggled completion in both directions, deleted the task, logged out and logged back in. Direct API checks confirmed persisted completion, duplicate email rejection, and another account's GET/PATCH/DELETE returning 404. The other account's list was empty. Only the two uniquely generated test accounts and their tasks were cleaned up afterward.

## Browser and visual checks

Inspected actual rendered screenshots at 1440, 1024, 768 and 390 pixels. No horizontal page overflow at those widths. Also inspected mobile dark mode and the login screen. Screenshots with populated tasks use explicit test fixtures, not production fallback data. Browser tests cover protected-route redirects, registration, create/edit/toggle/delete, cancellation, search, theme switching, session loss on reload, 401 expiration, unreachable backend, invalid credentials, failed list retry, and failed update retaining the original completion state.

Browser testing exposed and resolved initial modal focus and short-viewport sidebar access issues. Escape dismisses the dialog and restores focus. The sidebar scrolls when its content exceeds the viewport.

## Limits

CI was authored but has not run on GitHub because nothing was pushed. Verification used desktop Edge with responsive viewport emulation, not physical mobile devices or Safari. The backend's separate database e2e suite was not run; the opt-in frontend suite supplied real PostgreSQL integration coverage. Refreshing signs out by design. No production deployment was performed.
