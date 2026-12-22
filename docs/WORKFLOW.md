# OpsPulse: complete application workflow

This document follows OpsPulse from the first sign-up to a resolved incident, and shows what happens
in the browser, the API and the database at each step.

**Contents**
1. [The problem and the solution](#1-the-problem-and-the-solution)
2. [Who uses it](#2-who-uses-it)
3. [The big picture](#3-the-big-picture)
4. [Signing up and signing in](#4-signing-up-and-signing-in)
5. [Setting up services](#5-setting-up-services)
6. [The life of an incident](#6-the-life-of-an-incident)
7. [Finding past incidents](#7-finding-past-incidents)
8. [The overview and its numbers](#8-the-overview-and-its-numbers)
9. [How one request travels through the code](#9-how-one-request-travels-through-the-code)
10. [Data model](#10-data-model)
11. [Errors and edge cases](#11-errors-and-edge-cases)
12. [Security](#12-security)
13. [Testing](#13-testing)
14. [Limitations](#14-limitations)

---

## 1. The problem and the solution

When a service breaks, people coordinate in chat and calls. Later it is hard to answer simple
questions: when did it start, who took charge, what was tried, and what caused it?

OpsPulse gives each outage one record with an owner, a status, a timeline and, at the end, a root
cause and a fix. From those records it calculates how fast the team responds and recovers.

## 2. Who uses it

| Action | Engineer | Admin |
| --- | :---: | :---: |
| View overview, incidents and services | Yes | Yes |
| Declare, acknowledge, edit and resolve incidents | Yes | Yes |
| Add timeline notes | Yes | Yes |
| Add, edit and delete services | No | Yes |
| Delete incidents | No | Yes |

The first account registered on an empty database becomes the admin. Later accounts are engineers.
The API enforces these rules, so hiding a button is never the only protection.

## 3. The big picture

```mermaid
flowchart LR
    U([User]) --> R[React app]
    R -->|"/api requests with token"| E[Express API]
    E -->|Mongoose| M[(MongoDB)]
    E -->|JSON| R
```

The usual journey through the product:

```mermaid
flowchart LR
    A[Sign in] --> B[Admin adds services]
    B --> C[Declare incident]
    C --> D[Acknowledge]
    D --> E[Investigate and add notes]
    E --> F[Resolve with root cause and fix]
    F --> G[Overview numbers update]
```

## 4. Signing up and signing in

![Sign-in screen](screenshots/sign-in.png)

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as MongoDB
    B->>A: POST /api/auth/login (email, password)
    A->>A: Rate limit and validate input
    A->>D: Find user by email
    D-->>A: User with password hash
    A->>A: Compare password with bcrypt
    A-->>B: Token (8 hours) and user
    B->>B: Store token
    B->>A: Later requests: Authorization: Bearer token
    A->>A: Verify token
    A->>D: Load the user again
```

- **Registering** needs a name, a valid email, and a password of 8 to 72 characters with at least
  one letter and one number. A used email is refused.
- A wrong email and a wrong password give the **same message**, so nobody can discover which
  emails have accounts.
- On page refresh, the app calls `GET /api/auth/me` to restore the session.
- When a token expires, the next request returns `401`, and the app returns to the sign-in screen.
- **Signing out** removes the token from the browser.

## 5. Setting up services

A service is something that can break, such as Payments or Authentication. It has a unique name,
an owner team and an optional description. Every incident belongs to one service, so an admin adds
services first. A service that has incidents cannot be deleted, which keeps history intact.

## 6. The life of an incident

### 6.1 Status workflow

```mermaid
stateDiagram-v2
    [*] --> Investigating: declared
    Investigating --> Identified
    Investigating --> Monitoring
    Investigating --> Resolved
    Identified --> Investigating
    Identified --> Monitoring
    Identified --> Resolved
    Monitoring --> Investigating
    Monitoring --> Identified
    Monitoring --> Resolved
    Resolved --> Investigating: reopened
```

| Status | Meaning |
| --- | --- |
| Investigating | Something is wrong and the cause is unknown |
| Identified | The cause is known and a fix is in progress |
| Monitoring | A fix is applied and the team is watching it |
| Resolved | The service is back to normal |

### 6.2 Declare

The user presses **Declare incident** on the Overview or Incidents page and gives a title, a
description, the affected service, a severity and optionally an assignee.

| Severity | Meaning |
| --- | --- |
| SEV1 | Critical |
| SEV2 | Major |
| SEV3 | Minor |

The API checks that the service and assignee exist, takes the next number from an atomic counter
(`INC-001`, `INC-002`), saves the incident as *Investigating* and writes the first timeline entry.

### 6.3 Acknowledge

**Acknowledge** means "I have seen this and I am on it". It records the time, which is used to
measure response speed. If nobody is assigned, the person who acknowledges becomes the assignee.
An incident can be acknowledged once.

### 6.4 Investigate

![Incident detail](screenshots/incident.png)

- **Notes** record what was checked, changed or found.
- **Edit** changes the title, description, severity or assignee.
- **Update status** moves the incident along the workflow, with an optional comment.
- Status, severity and assignee changes are written to the timeline **automatically**, with the
  author and time.

### 6.5 Resolve

![Resolved incident](screenshots/resolved.png)

Resolving requires a **root cause** and a **fix**. Without both, the API refuses. It then records
the resolve time. If the incident was never acknowledged, the resolve time also counts as the
acknowledge time.

### 6.6 Reopen or delete

A resolved incident can only be reopened, which returns it to *Investigating* and clears the
resolve time. An admin can delete an incident after confirming.

## 7. Finding past incidents

![Incident list](screenshots/incidents.png)

- Search by title, or by number such as `INC-7`.
- Filter by status (including *All open*), severity and service.
- Results are newest first, 10 per page.
- Search waits 300 ms after typing stops before calling the API.
- Filters are stored in the page address, so a view can be bookmarked or shared.

## 8. The overview and its numbers

![Overview](screenshots/overview.png)

The banner says whether anything needs attention. Below it are the response numbers, the open
incidents and the health of each service.

| Number | How it is calculated |
| --- | --- |
| Average time to acknowledge | Acknowledge time minus start time, averaged over incidents started in the last 30 days |
| Average time to resolve | Resolve time minus start time, averaged over resolved incidents started in the last 30 days |
| Health strip | One bar per day (UTC), coloured by the worst severity active that day |
| Uptime | Share of the last 30 days with no SEV1 or SEV2 open. Overlapping outages are counted once |

*Example:* if a service had one SEV2 from 1:00 to 4:00 and a SEV1 from 2:00 to 3:00, the downtime
is 3 hours, not 4.

## 9. How one request travels through the code

Example: resolving an incident.

```mermaid
sequenceDiagram
    participant UI as StatusForm (React)
    participant C as api/client.js
    participant R as routes/index.js
    participant Au as requireAuth
    participant V as validate
    participant Ct as changeStatus
    participant DB as MongoDB
    UI->>C: Submit form
    C->>R: POST /api/incidents/:id/status
    R->>Au: Check token
    Au->>V: Check body against schema
    V->>Ct: Clean data in req.valid
    Ct->>DB: Load incident
    Ct->>Ct: Is this move allowed? Root cause and fix present?
    Ct->>DB: Save status, times and timeline entry
    Ct-->>UI: Updated incident
    UI->>UI: Redraw page and show confirmation
```

| Layer | Folder | Job |
| --- | --- | --- |
| Pages and components | `client/src/pages`, `components` | What the user sees |
| API wrapper | `client/src/api` | Adds the token, turns failures into readable messages |
| Routes | `server/src/routes` | Lists endpoints and their checks |
| Middleware | `server/src/middleware` | Sign-in, roles, validation, errors |
| Controllers | `server/src/controllers` | Business rules |
| Models | `server/src/models` | Database structure |
| Utilities | `server/src/utils` | Workflow rules and calculations |

## 10. Data model

```mermaid
erDiagram
    SERVICE ||--o{ INCIDENT : has
    USER ||--o{ INCIDENT : creates
    USER o|--o{ INCIDENT : "is assigned"
    INCIDENT ||--|{ TIMELINE_ENTRY : contains
    USER {
        string name
        string email
        string passwordHash
        string role
    }
    SERVICE {
        string name
        string ownerTeam
        string description
    }
    INCIDENT {
        number number
        string title
        string description
        string severity
        string status
        date startedAt
        date acknowledgedAt
        date resolvedAt
        string rootCause
        string resolution
    }
    TIMELINE_ENTRY {
        string type
        string message
        date at
    }
```

Timeline entries are stored inside their incident, because they are always read together. A
separate `Counter` collection supplies incident numbers.

## 11. Errors and edge cases

| Situation | Response | What the user sees |
| --- | --- | --- |
| Missing or invalid field | `400` | The reason, next to the form |
| Not signed in or session expired | `401` | The sign-in screen |
| Engineer tries an admin action | `403` | A message naming who can do it |
| Record or route does not exist | `404` | A clear message |
| Duplicate email or service name | `409` | "already in use" |
| Status move that is not allowed | `409` | The move that was refused |
| Two saves collide | `409` | A request to reload and try again |
| Too many sign-in attempts | `429` | A request to wait |
| Unexpected server fault | `500` | A generic message; details stay in the server log |

Screens also handle loading, empty lists and an unreachable server.

## 12. Security

- Passwords are hashed with bcrypt and never returned by the API.
- Signed tokens expire after 8 hours; the user is reloaded on every request.
- Roles are checked on the server.
- Zod schemas reject unexpected types and fields, which blocks query injection such as
  `{"$ne": null}`. Search text is escaped before it is used in a pattern.
- Sign-in and registration are limited to 30 attempts per 15 minutes.
- Helmet sets security headers, request bodies are limited to 20 KB, and secrets stay in `.env`.

## 13. Testing

Run `npm test`. There are 25 automated tests, using a temporary in-memory database:

- sign-up, sign-in, tokens, roles, and admin role management
- validation and injection attempts
- declare, acknowledge, notes, severity change, resolve, reopen (with dashboard counts) and delete
- search, filters, multi-page pagination, filtered CSV export (with formula escaping) and dashboard results
- editing services, averages, daily health, uptime merging and workflow rules

Not covered by automated tests: the React screens, rate limiting and simultaneous saves.

## 14. Limitations

- Anyone who can reach the app can register as an engineer.
- The token is kept in `localStorage`; an HttpOnly cookie would be safer.
- No password reset flow.
- No live updates; reload to see other people's changes.
- An edit form opened before someone else's change will overwrite it on save.
- Uptime comes from recorded incidents, not monitoring, and uses each incident's current severity.
- Reopening clears the earlier resolve time.
- Two first-time registrations at the same instant could both become admin.

**Possible next steps:** invitations, alerts from monitoring tools, live updates and CSV export.
