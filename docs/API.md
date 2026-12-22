# OpsPulse API Reference

All endpoints are mounted under `/api`. Requests and responses use JSON (maximum request body size:
`20kb`).

Except for `GET /health`, `POST /auth/register`, and `POST /auth/login`, every endpoint requires:

```http
Authorization: Bearer <jwt>
```

## Error format

All errors return the same JSON shape (`details` is included on validation errors):

```json
{
  "error": "Title is required",
  "details": [{ "field": "title", "message": "Title is required" }]
}
```

Common status codes:

| Status | Meaning |
| --- | --- |
| `400` | Validation error, invalid MongoDB ObjectId, or malformed JSON |
| `401` | Missing, invalid, or expired token; account no longer exists; wrong login credentials |
| `403` | Authenticated user lacks the required role (`admin`) |
| `404` | Resource or route does not exist |
| `409` | Duplicate unique field, disallowed workflow transition, deleting a service with incidents, or concurrent update (`VersionError`) |
| `429` | Rate limit exceeded on auth routes (30 requests per 15 minutes) |
| `500` | Unexpected server error (generic message returned) |

---

## Health

### `GET /api/health`

Liveness check.

- **Role:** Public
- **Response `200`:**

```json
{ "status": "ok" }
```

---

## Auth & Users

### `POST /api/auth/register`

Create a new account. The first account on an empty database becomes `admin`; subsequent accounts
become `engineer`. Rate-limited (30 per 15 minutes; skipped when `NODE_ENV=test`).

- **Role:** Public
- **Body (strict — extra fields rejected):**
  - `name`: string, 2–60 chars (trimmed)
  - `email`: valid email (trimmed, lowercased)
  - `password`: string, 8–72 chars, at least one letter and one number
- **Response `201`:**

```json
{
  "token": "<jwt>",
  "user": {
    "_id": "6601...",
    "name": "Asha Rao",
    "email": "admin@opspulse.demo",
    "role": "admin",
    "createdAt": "2026-03-10T12:00:00.000Z",
    "updatedAt": "2026-03-10T12:00:00.000Z"
  }
}
```

- **Errors:** `400` (validation/extra field), `409` (email already in use), `429` (rate limit).

### `POST /api/auth/login`

Authenticate and receive an 8-hour JWT. Rate-limited (30 per 15 minutes).

- **Role:** Public
- **Body (strict):**
  - `email`: valid email (trimmed, lowercased)
  - `password`: string, 1–72 chars
- **Response `200`:** Same shape as register (`{ "token": "<jwt>", "user": { ... } }`).
- **Errors:** `400` (validation), `401` (`Email or password is incorrect` for both unknown email and
  wrong password), `429` (rate limit).

### `GET /api/auth/me`

Return the currently authenticated user.

- **Role:** Any signed-in user (`admin` or `engineer`)
- **Response `200`:**

```json
{
  "user": {
    "_id": "6601...",
    "name": "Asha Rao",
    "email": "admin@opspulse.demo",
    "role": "admin",
    "createdAt": "2026-03-10T12:00:00.000Z",
    "updatedAt": "2026-03-10T12:00:00.000Z"
  }
}
```

- **Errors:** `401`.

### `GET /api/users`

List users for incident assignment dropdowns, sorted by `name` ascending.

- **Role:** Any signed-in user
- **Response `200`:**

```json
{
  "users": [
    { "_id": "6601...", "name": "Asha Rao", "role": "admin" },
    { "_id": "6602...", "name": "Ravi Kumar", "role": "engineer" }
  ]
}
```

- **Errors:** `401`.

### `PATCH /api/users/:id/role`

Change a user's role between `admin` and `engineer`. Refuses to demote the last remaining `admin`.

- **Role:** `admin`
- **Body (strict):**
  - `role`: `admin` | `engineer`
- **Response `200`:**

```json
{
  "user": { "_id": "6602...", "name": "Ravi Kumar", "role": "admin" }
}
```

- **Errors:** `400` (invalid role or id), `401`, `403`, `404` (user not found), `409`
  (`Cannot demote the last admin`).

### `GET /api/dashboard`

Summary metrics, currently open incidents, and 30-day service health strips (UTC).

- **Role:** Any signed-in user
- **Response `200`:**

```json
{
  "summary": {
    "open": 1,
    "critical": 0,
    "unacknowledged": 1,
    "last30Days": 4,
    "meanMinutesToAcknowledge": 8,
    "meanMinutesToResolve": 64
  },
  "openIncidents": [
    {
      "_id": "6610...",
      "number": 9,
      "title": "Push notifications not being delivered",
      "description": "Delivery rate dropped to zero for Android and iOS.",
      "service": { "_id": "6605...", "name": "Notifications" },
      "severity": "SEV1",
      "status": "investigating",
      "assignee": null,
      "createdBy": "6601...",
      "startedAt": "2026-03-10T11:46:00.000Z",
      "acknowledgedAt": null,
      "resolvedAt": null,
      "rootCause": "",
      "resolution": ""
    }
  ],
  "services": [
    {
      "_id": "6605...",
      "name": "Notifications",
      "ownerTeam": "Growth",
      "openSeverity": "SEV1",
      "uptime": 99.72,
      "days": [{ "date": "2026-03-10", "severity": "SEV1", "count": 1 }]
    }
  ]
}
```

> `days` always contains 30 entries (oldest UTC day first). `meanMinutesToAcknowledge` and
> `meanMinutesToResolve` are `null` when there are no matching incidents. `timeline` is omitted from
> `openIncidents`.

- **Errors:** `401`.

---

## Services

### `GET /api/services`

List all services, sorted by `name` ascending.

- **Role:** Any signed-in user
- **Response `200`:**

```json
{
  "services": [
    {
      "_id": "6605...",
      "name": "Payments",
      "description": "Checkout, invoices and refunds",
      "ownerTeam": "Billing",
      "createdAt": "2026-03-01T10:00:00.000Z",
      "updatedAt": "2026-03-01T10:00:00.000Z"
    }
  ]
}
```

- **Errors:** `401`.

### `POST /api/services`

Create a service.

- **Role:** `admin`
- **Body (strict):**
  - `name`: string, 2–60 chars (unique, trimmed)
  - `ownerTeam`: string, 2–60 chars (trimmed)
  - `description`: optional string, max 300 chars (trimmed)
- **Response `201`:** `{ "service": { ... } }`
- **Errors:** `400`, `401`, `403`, `409` (name already in use).

### `PUT /api/services/:id`

Update a service.

- **Role:** `admin`
- **Body (strict):** Same schema as `POST /api/services`.
- **Response `200`:** `{ "service": { ... } }`
- **Errors:** `400` (validation / invalid id), `401`, `403`, `404`, `409` (duplicate name).

### `DELETE /api/services/:id`

Delete a service. Refused if any incident references it.

- **Role:** `admin`
- **Response `204`:** No content.
- **Errors:** `400` (invalid id), `401`, `403`, `404`, `409` (`This service has incidents, so it cannot be deleted`).

---

## Incidents

### `GET /api/incidents`

Search, filter, and paginate incidents (newest `startedAt` first; `timeline` omitted).

- **Role:** Any signed-in user
- **Query parameters:**
  - `status`: `investigating` | `identified` | `monitoring` | `resolved` | `open`
  - `severity`: `SEV1` | `SEV2` | `SEV3`
  - `service`: MongoDB ObjectId
  - `search`: string, max 100 chars (regex-escaped title match; also matches exact incident number
    for inputs like `7` or `INC-7`)
  - `page`: integer ≥ 1 (default `1`)
  - `limit`: integer 1–50 (default `10`)
- **Response `200`:**

```json
{
  "incidents": [
    {
      "_id": "6610...",
      "number": 1,
      "title": "Checkout is down",
      "description": "All payments are failing",
      "service": { "_id": "6605...", "name": "Payments", "ownerTeam": "Billing" },
      "severity": "SEV1",
      "status": "investigating",
      "assignee": { "_id": "6602...", "name": "Ravi Kumar" },
      "createdBy": "6602...",
      "startedAt": "2026-03-10T10:00:00.000Z",
      "acknowledgedAt": null,
      "resolvedAt": null,
      "rootCause": "",
      "resolution": ""
    }
  ],
  "total": 1,
  "page": 1,
  "pages": 1
}
```

- **Errors:** `400`, `401`.

### `GET /api/incidents/export`

Download matching incidents as an RFC-4180 CSV file (`incidents.csv`). Accepts the same filter query
parameters as `GET /api/incidents` (`status`, `severity`, `service`, `search`). Spreadsheet formula
triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) are prefixed with a single quote (`'`).

- **Role:** Any signed-in user
- **Response `200`:** `Content-Type: text/csv; charset=utf-8`,
  `Content-Disposition: attachment; filename="incidents.csv"`
  - Columns: `Number,Title,Service,Severity,Status,Assignee,Started At,Acknowledged At,Resolved At`
- **Errors:** `400`, `401`.

Declare a new incident. Assigns the next sequential `number` from an atomic counter and writes the
initial `created` timeline entry.

- **Role:** Any signed-in user
- **Body (strict):**
  - `title`: string, 5–120 chars
  - `description`: string, 10–2000 chars
  - `service`: valid Service ObjectId
  - `severity`: `SEV1` | `SEV2` | `SEV3`
  - `assignee`: optional valid User ObjectId or `null`
  - `startedAt`: optional date (must not be more than 60 s in the future)
- **Response `201`:** `{ "incident": { ... } }` (with populated `service`, `assignee`, `createdBy`,
  `timeline.author`).
- **Errors:** `400` (validation, unknown service, or unknown assignee), `401`.

### `GET /api/incidents/:id`

Fetch a single incident with its full embedded `timeline`.

- **Role:** Any signed-in user
- **Response `200`:**

```json
{
  "incident": {
    "_id": "6610...",
    "number": 1,
    "title": "Checkout is down",
    "description": "All payments are failing",
    "service": { "_id": "6605...", "name": "Payments", "ownerTeam": "Billing" },
    "severity": "SEV1",
    "status": "investigating",
    "assignee": { "_id": "6602...", "name": "Ravi Kumar" },
    "createdBy": { "_id": "6602...", "name": "Ravi Kumar" },
    "startedAt": "2026-03-10T10:00:00.000Z",
    "acknowledgedAt": null,
    "resolvedAt": null,
    "rootCause": "",
    "resolution": "",
    "timeline": [
      {
        "_id": "6611...",
        "type": "created",
        "message": "Incident declared as SEV1",
        "author": { "_id": "6602...", "name": "Ravi Kumar" },
        "at": "2026-03-10T10:00:00.000Z"
      }
    ]
  }
}
```

- **Errors:** `400` (invalid id), `401`, `404`.

### `PATCH /api/incidents/:id`

Edit incident details. Severity, assignee, and title/description edits append `update` entries to
the timeline automatically.

- **Role:** Any signed-in user
- **Body (strict, at least one field required):**
  - `title`: optional string, 5–120 chars
  - `description`: optional string, 10–2000 chars
  - `severity`: optional `SEV1` | `SEV2` | `SEV3`
  - `assignee`: optional valid User ObjectId or `null`
- **Response `200`:** `{ "incident": { ... } }`
- **Errors:** `400` (validation, empty body, invalid id, unknown assignee), `401`, `404`, `409`
  (concurrent update).

### `POST /api/incidents/:id/acknowledge`

Mark the incident as acknowledged. Sets `acknowledgedAt` to now, assigns the caller if unassigned,
and appends an `update` timeline entry.

- **Role:** Any signed-in user
- **Body:** None
- **Response `200`:** `{ "incident": { ... } }`
- **Errors:** `400` (invalid id), `401`, `404`, `409` (already acknowledged, already resolved, or
  concurrent update).

### `POST /api/incidents/:id/status`

Transition an incident along the allowed workflow:

- From `investigating`, `identified`, or `monitoring` → any other status.
- From `resolved` → `investigating` only (reopening clears `resolvedAt`).
- Moving to `resolved` requires both `rootCause` and `resolution`, sets `resolvedAt`, and sets
  `acknowledgedAt = resolvedAt` if not already acknowledged.

- **Role:** Any signed-in user
- **Body (strict):**
  - `status`: `investigating` | `identified` | `monitoring` | `resolved`
  - `message`: optional string, max 1000 chars (combined summary + comment sliced to 1000 chars)
  - `rootCause`: optional string, max 2000 chars (required when `status` is `resolved`)
  - `resolution`: optional string, max 2000 chars (required when `status` is `resolved`)
- **Response `200`:** `{ "incident": { ... } }`
- **Errors:** `400` (validation, invalid id, or missing `rootCause`/`resolution` when resolving),
  `401`, `404`, `409` (disallowed transition or concurrent update).

### `POST /api/incidents/:id/notes`

Append a manual `note` entry to the incident timeline.

- **Role:** Any signed-in user
- **Body (strict):**
  - `message`: string, 1–1000 chars
- **Response `201`:** `{ "incident": { ... } }`
- **Errors:** `400`, `401`, `404`, `409` (concurrent update).

### `DELETE /api/incidents/:id`

Permanently delete an incident.

- **Role:** `admin`
- **Response `204`:** No content.
- **Errors:** `400` (invalid id), `401`, `403`, `404`.
