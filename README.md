# OpsPulse

[![CI](https://github.com/manojalluri/opsplus/actions/workflows/ci.yml/badge.svg)](https://github.com/manojalluri/opsplus/actions/workflows/ci.yml)

Incident management for small engineering teams, built with the MERN stack.

![Overview](docs/screenshots/overview.png)

## The problem

When a service breaks, teams coordinate across chat and calls. Afterwards it is hard to say when
the outage started, who took charge, what was tried, or what fixed it. OpsPulse keeps every
incident in one place and turns that record into response and recovery metrics.

## Features

- **Overview:** open incident banner, average time to acknowledge and resolve, and a 30-day UTC
  service health strip with uptime percentage.
- **Incident workflow:** declare, acknowledge, and move through Investigating, Identified,
  Monitoring, and Resolved. Disallowed transitions are rejected by the API.
- **Mini postmortem:** resolving requires both a root cause and a fix.
- **Timeline:** status, severity, and assignee changes are recorded automatically alongside notes.
- **Search and filters:** search by title or `INC-` number, filter by status/severity/service, and
  paginate (filters live in the URL).
- **Roles:** admins manage services and delete incidents; engineers run incidents.
- **States & responsiveness:** responsive layout with loading, empty, and error states.

| Sign in | Incident detail |
| --- | --- |
| ![Sign in](docs/screenshots/sign-in.png) | ![Incident](docs/screenshots/incident.png) |

| Incident list | Resolved, with postmortem |
| --- | --- |
| ![Incidents](docs/screenshots/incidents.png) | ![Resolved](docs/screenshots/resolved.png) |

## Technologies

| Layer | Stack |
| --- | --- |
| Frontend | React 19, React Router 7, Vite 8, plain CSS |
| Backend | Node.js 22+, Express 5, Zod 4, JWT, bcryptjs, Helmet, express-rate-limit |
| Database | MongoDB with Mongoose 9 |
| Testing | Node test runner (`node --test`), Supertest, mongodb-memory-server |
| Code quality | ESLint, Prettier, EditorConfig, GitHub Actions CI |

## Architecture

```text
React (Vite)  --/api, JSON + Bearer token-->  Express  --Mongoose-->  MongoDB

request -> route -> auth/role check -> Zod validation -> controller -> model
                                                         errors     -> central error handler
```

- `client/src/`: `api/`, `context/`, `hooks/`, `components/`, `pages/`, `utils/`.
- `server/src/`: `config/`, `routes/`, `middleware/`, `validators/`, `controllers/`, `models/`,
  `utils/`.
- `server/tests/`: API integration tests and metric/workflow unit tests.

Key decisions: timeline entries are embedded in each incident (always read together); incident
numbers use an atomic counter; concurrent incident saves use Mongoose optimistic concurrency (`409`);
metrics are pure functions for fast unit testing.

## Documentation

- [Application workflow](docs/WORKFLOW.md) — end-to-end walkthrough, diagrams, data model, and
  security notes
- [API reference](docs/API.md) — every endpoint, role, request schema, example response, and error
- [Testing guide](docs/TESTING.md) — how to run tests, coverage summary, manual checklist, and gaps

## Setup

Requirements: Node.js 22.12+ and a MongoDB database (local or MongoDB Atlas).

```bash
git clone https://github.com/manojalluri/opsplus.git
cd opsplus
npm run install:all
cp server/.env.example server/.env   # Windows: copy server\.env.example server\.env
```

Fill in `server/.env`:

- `MONGODB_URI`: MongoDB connection string (for Atlas, include `/opspulse` and allowlist your IP).
- `JWT_SECRET`: generate with
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

## How to run

```bash
npm run seed   # optional demo data (admin@opspulse.demo / ravi@opspulse.demo, password Demo1234)
npm run dev    # web on http://localhost:5173, API on http://localhost:5000
```

Without seeding, the first registered account becomes the admin. `npm run seed -- --reset` clears
all collections before reloading demo data.

### Checks & production build

```bash
npm run lint
npm run format:check
npm test
npm run build
NODE_ENV=production npm start   # serves both API and built client
```

## AI development experience

- The first version of this codebase was generated with **Claude**.
- **Antigravity** helped prepare the repository (linting/formatting configuration, documentation,
  CI workflow, and git hygiene).

> **TODO before submitting:** replace the table below with the tasks you actually completed using
> Code0.

How I used Code0: TODO

| # | Task | How Code0 helped | What I verified myself | Outcome |
| --- | --- | --- | --- | --- |
| 1 | Split `Incidents.jsx` into focused components (`IncidentFilters`, `IncidentRow`, `Pager`) | Created task plan (`.code0/tasks/6b2a41dc18b0984e77156a41.md`) and drafted the 3 new components and `Incidents.jsx` update via OpenRouter (tokens ran out mid-task) | Reviewed the diff and fixed 4 issues: wrong relative imports (`./` → `../components/`), a missing closing `}` in JSX, unused/duplicate imports, and mounting `<Pager />` instead of the old inline `<nav>`; verified with `npm run lint`, `npm run format:check`, and `npm run build` | `Incidents.jsx` cleanly decomposed; 0 lint/format errors and passing build (46 modules) |
| 2 | TODO | TODO | TODO | TODO |
| 3 | TODO | TODO | TODO | TODO |

## Known limitations

- Anyone who can reach the app can register as an engineer (no invites or SSO).
- JWT is stored in `localStorage` rather than an HttpOnly cookie.
- No password reset or admin role management UI yet.
- Two simultaneous first-time registrations could both become `admin`.
- No live updates; reload to see changes made by other users.
- An edit form opened before someone else's save overwrites it on submit.
- Uptime is calculated from recorded incidents (UTC days) using each incident's current severity.
- Reopening clears `resolvedAt`, so earlier resolution duration is not preserved.
- No automated frontend tests.

## License

MIT — see [LICENSE](LICENSE).
