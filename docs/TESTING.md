# Testing Guide

OpsPulse uses Node's built-in test runner (`node --test`), `supertest`, and `mongodb-memory-server`.
Tests run against a temporary in-memory MongoDB instance, so your development or Atlas database is
never touched.

## How to run

From the repository root:

```bash
npm test
```

> The first run downloads a MongoDB binary via `mongodb-memory-server` and caches it locally.

Additional checks run in CI:

```bash
npm run lint
npm run format:check
npm run build
```

## What is covered (25 automated tests)

### API integration tests — `server/tests/api.test.js` (21 tests)

- **Authentication (4):** first user becomes `admin`, later users become `engineer`, emails are
  lowercased, `passwordHash` is omitted; rejects duplicate emails, weak passwords, and extra fields
  (e.g. `role: "admin"`); login checks password and blocks query injection (`{ "$ne": null }`);
  protected routes reject missing or invalid bearer tokens.
- **Services (3):** only admins can create services (`403` for engineers); duplicate service names
  return `409`; only admins can update services (`PUT /api/services/:id`) and duplicate names stay
  rejected (`409`).
- **User roles (1):** only admins can change roles (`PATCH /api/users/:id/role`, `403` for
  engineers); prevents demoting the last admin (`409`); validates role/id (`400`) and unknown user
  (`404`); promotes engineer to admin and demotes back (`200`).
- **Incident workflow (13):** creates numbered incidents (`number: 1`) with an initial timeline
  entry; validates required fields, malformed ids (`400`), and missing ids (`404`); acknowledging
  assigns the responder once (`409` on repeat); records notes and severity changes in the timeline;
  prevents deleting a service that has incidents (`409`); requires `rootCause` and `resolution` to
  resolve (`400` without them); allows reopening from `resolved` to `investigating` and rejects
  `resolved` → `monitoring` (`409`); reopening clears `resolvedAt` and updates dashboard
  `summary.open`; filters by `status=open`, searches `INC-1`, title text, regex metacharacters, and
  `severity`; reflects open incidents in `GET /api/dashboard` (including 30 health-strip days);
  restricts incident deletion to admins (`403` / `204`); paginates across multiple pages without
  duplicate `_id` values and exports filtered CSV safely (`401` unauthenticated, `text/csv`, formula
  injection escaped); returns JSON `404` for unknown API routes.

### Unit tests — `server/tests/metrics.test.js` (4 tests)

- `averageMinutes`: ignores unfinished incidents and returns `null` for an empty list.
- `dailyHealth`: keeps the worst severity active on each UTC day.
- `uptimePercent`: merges overlapping SEV1/SEV2 windows and ignores SEV3 incidents.
- `canTransition`: allows `investigating` → `resolved` and reopening, rejects `resolved` →
  `monitoring` and self-transitions.

## Manual verification checklist

Run `npm run seed` and `npm run dev` (or open the production build), then verify:

- [ ] Registering a first account grants Admin; registering a second grants Engineer.
- [ ] Signing in with a wrong password shows the generic error; signing out clears the session.
- [ ] Refreshing the page preserves the signed-in session via `GET /api/auth/me`.
- [ ] Admin can add, edit, and delete an unused service; deleting a service with incidents shows an
      error toast.
- [ ] Engineer cannot see Add/Edit/Delete buttons on Services or Delete on Incident Detail.
- [ ] Declaring an incident from Overview or Incidents redirects to the new detail page.
- [ ] Acknowledging assigns the current user (when unassigned) and hides the Acknowledge button.
- [ ] Adding notes, editing severity/assignee, and updating status each append timeline entries.
- [ ] Resolving requires both Root cause and How was it fixed fields; reopening returns to
      Investigating and clears resolve time.
- [ ] Search (`INC-001` or title text), status, severity, and service filters persist in the URL and
      restore on reload or browser back/forward.
- [ ] Dashboard banner, average times, 30-day health strip tooltips, and uptime % match the open
      and recent incidents.
- [ ] Responsive layout works on desktop and narrow mobile widths without clipped controls.

## Not covered by automated tests

- React UI components, hooks, and page interactions (no automated frontend test suite).
- Auth rate limiting (`NODE_ENV=test` disables `authLimiter`).
- Optimistic concurrency collisions (`VersionError` → `409`).
- `GET /api/health`, `GET /api/auth/me`, and `GET /api/users`.
