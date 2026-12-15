# On-Call Roster Board

A small full-stack web app that manages team on-call shifts. It shows who is on call right now, lists all shifts with pagination, and lets an admin add, edit and delete shifts.

- **Frontend:** React + TypeScript (Vite)
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL
- **Containers:** Docker Compose runs the whole stack with one command
- **CI:** GitHub Actions (lint and TypeScript build checks)

## Quick start (Docker)

Requirements: [Docker](https://www.docker.com/products/docker-desktop/) with Docker Compose. Nothing else needs to be installed.

```bash
git clone https://github.com/HADAS213/OnCall-Board.git
cd OnCall-Board
docker compose up --build
```

The first build takes a few minutes. When the logs show `Server running on http://localhost:4000`, open:

| What | URL |
|---|---|
| Web app | http://localhost:5173 |
| API | http://localhost:4000 |
| Health check | http://localhost:4000/health |

**Login:** `admin@example.com` / `Admin123!`

### Seed data

On the first start the backend creates the schema and seeds the database:

- 1 admin user (above)
- 6 team members, each with a unique employee ID (`E1001` to `E1006`)
- 12 shifts, scheduled **relative to the moment the database is seeded**, so two people (Dana and Avi) are on call right away and the "On call now" panel is populated on first load

The seed runs only when the database is empty, so restarting the stack keeps your data.

To reset everything and re-seed from scratch:

```bash
docker compose down -v
docker compose up --build
```

> The seed is relative to the time of seeding. If you keep the same database for a few days, no shift will be active any more. Use the reset command above to get fresh active shifts.

### Optional configuration

The Compose file has working defaults. To use your own JWT secret, create a `.env` file next to `docker-compose.yml`:

```
JWT_SECRET=a-long-random-string
```

## Run without Docker for the app (local development)

Requirements: Node.js 22+, and Docker only for the database.

```bash
# 1. Database
docker compose up -d db

# 2. Backend (terminal 1)
cd backend
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run seed
npm run dev                 # http://localhost:4000

# 3. Frontend (terminal 2)
cd frontend
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

Useful commands:

| Command | Where | What it does |
|---|---|---|
| `npm run build` | backend, frontend | TypeScript build check |
| `npm run lint` | backend, frontend | ESLint |
| `npm run seed` | backend | Seeds the database if it is empty |
| `SEED_FORCE=true npm run seed` | backend | Wipes shifts and team members, then re-seeds (PowerShell: `$env:SEED_FORCE="true"; npm run seed`) |

If port 5432 is already used on your machine, change the left side of `"5432:5432"` in `docker-compose.yml` (for example `"5433:5432"`) and update `DATABASE_URL` in `backend/.env`.

## Environment variables

Backend (`backend/.env.example`):

| Variable | Description |
|---|---|
| `PORT` | API port (default `4000`) |
| `JWT_SECRET` | Secret used to sign tokens. The server refuses to start without it |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1h` |
| `DATABASE_URL` | PostgreSQL connection string |

Frontend (`frontend/.env.example`):

| Variable | Description |
|---|---|
| `VITE_API_URL` | Base URL of the API, read by the browser (never put secrets here) |

## API

All routes except `/health` and `/auth/login` require `Authorization: Bearer <token>`.

| Method | Route | Description |
|---|---|---|
| GET | `/health` | Checks the server and the database. `200` when both are up, `503` when the database is down |
| POST | `/auth/login` | Body: `{ email, password }`. Returns `{ token, user }` |
| GET | `/shifts?page=1&limit=10` | Paginated list. Returns `{ data, page, limit, total, totalPages }` |
| GET | `/shifts/members` | All team members, for the employee picker in the shift form |
| GET | `/shifts/today` | Shifts that start today (Israel time) |
| GET | `/shifts/current` | Shifts that are active right now |
| POST | `/shifts` | Create a shift |
| PUT | `/shifts/:id` | Update a shift |
| DELETE | `/shifts/:id` | Delete a shift |

Shift body:

```json
{
  "isNewEmployee": false,
  "memberName": "Dana Cohen",
  "employeeId": "E1001",
  "role": "Backend Engineer",
  "email": "dana@example.com",
  "phone": "050-1111111",
  "startsAt": "2026-12-20T08:00:00Z",
  "endsAt": "2026-12-20T16:00:00Z"
}
```

Errors always have the same shape: `{ "error": "message" }` (validation errors also include `details`). Status codes: `400` invalid input, `401` missing or invalid token, `404` shift or employee not found, `409` overlapping shift or duplicate employee ID / email, `429` too many login attempts, `500` unexpected error.

## Architecture

```
Browser ──> Frontend (React, nginx) ──REST + JWT──> Backend (Express) ──> PostgreSQL
```

Backend layers: `routers` (HTTP, validation) → `repositories` (SQL) → `db` (pool, schema, seed). A single error-handling middleware turns every failure into a consistent JSON response.

```
backend/src
  app.ts              Express app, middleware, health, error handler
  index.ts            Startup (creates the schema, then listens)
  config.ts           Environment variables (fails fast if missing)
  authRouter.ts       POST /auth/login (bcrypt, JWT, rate limit)
  authMiddleware.ts   Verifies the JWT
  shiftRouter.ts      Shift routes
  shiftsRepo.ts       Shift queries (transactions)
  userRepo.ts         User queries
  validation.ts       zod schemas
  db/                 pool, schema, init, seed
frontend/src
  pages/              Login, Board
  components/         OnCallToday, ShiftTable, ShiftForm, ProtectedRoute, Icons
  api.ts              Single place that talks to the backend
  dates.ts            Date helpers
```

## Design decisions

- **Overlaps are enforced by the database.** A PostgreSQL exclusion constraint (`EXCLUDE USING gist` on the member and the time range) rejects overlapping shifts for the same person. A check in application code alone would allow a race between two simultaneous requests. The API maps the violation to `409`.
- **Date and time, in UTC.** Shifts have `startsAt` and `endsAt` timestamps (`TIMESTAMPTZ`), sent as ISO 8601 UTC. The browser displays them in the user's local time zone.
- **Half-open ranges `[start, end)`.** A shift that ends at 16:00 and one that starts at 16:00 do not overlap, which allows back-to-back handovers.
- **"On call" means now.** The requirement says "today". Because shifts have times, "on call" is evaluated at the current moment, which is more accurate for real on-call work.
- **Team members are identified by employee ID,** not by email and not by a national ID number, to avoid storing sensitive personal data. Email is contact information only. The shift form picks an existing employee from a list, so contact details are typed once and stored in one place (`team_members`); every shift shows the current details through a join. A new employee can be added from the same form (`isNewEmployee: true`). Employee ID and email must be unique (checked in code and enforced by unique indexes); phone numbers may repeat, since a team can share an on-call phone.
- **Validation with zod** on every input (dates must exist, end after start, page size capped at 100). Types are derived from the schemas.
- **Auth:** passwords are hashed with bcrypt, login uses JWT, and the response for a wrong email and a wrong password is identical so that registered emails are not revealed. The login route is rate limited (10 attempts per 15 minutes).
- **Security basics:** `helmet`, parameterized SQL only, secrets only through environment variables, `.env` files are git-ignored (only `.env.example` is committed), and unexpected errors never leak internals.
- **Scalability:** the API is stateless (JWT), so several instances can run behind a load balancer. The database uses a connection pool, an index on shift times, and server-side pagination with a stable sort.
- **Transactions** wrap "find or create the team member" and "write the shift" so they succeed or fail together.
- **The health endpoint** runs `SELECT 1`, so it reflects real database connectivity.

## Known limitations and what I would do next

- There are no automated tests yet. I would add API tests for validation, overlaps and auth, and component tests for the form.
- Only a single admin account exists. Next steps: link users to team members, add roles (admins edit, members view their own shifts) and a screen to edit or remove team members.
- The JWT is kept in `localStorage`, which is exposed to XSS. A safer option is an `httpOnly` cookie, which needs backend changes (and CSRF protection). Refresh tokens would also be added.
- CORS is open for convenience. In production it should be restricted to the frontend origin.
- Pagination uses offset and limit. For very large tables, keyset pagination would scale better.

## CI

`.github/workflows/ci.yml` runs on every push and pull request:

- Backend: `npm ci`, `npm run lint` and `npm run build`
- Frontend: `npm ci`, `npm run lint` and `npm run build`
