# Library Management System

A full-stack library circulation application. The authoritative business rules
and data access run in FastAPI/Python; the browser is a Next.js client.

## Features

- Book search, CRUD, ISBN uniqueness and guarded deletion.
- Member registration, profile updates, search and safe deactivation.
- Bearer-token login, bcrypt password hashing and administrator authorization.
- Transactional issue/return flows, availability controls, due dates and configured
  overdue fines with partial/full payment history.
- Database-backed admin dashboard and member borrowing portal.
- PostgreSQL/Supabase schema migration, SQLAlchemy models, OpenAPI/Swagger and
  focused pytest workflow tests.
- Optional server-side Google Books metadata lookup; manual book entry works
  without an API key or external provider.

This is an internship-quality local application foundation, not a production
deployment. Configure secrets, database access, operational monitoring, backup,
and security review before a live deployment.

## Requirements

- Python 3.11 or later (tested here with Python 3.12).
- Node.js 20.9 or later and npm.
- Optional: Supabase PostgreSQL project for hosted persistence.

## Run locally (Windows PowerShell)

Open two terminals in the repository root.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend\.env`. The default SQLite URL runs locally without a hosted
database. Before use, replace `SECRET_KEY` with a unique random value. To use
Supabase, set `DATABASE_URL` to the PostgreSQL connection URI from the
Supabase Dashboard and apply
`supabase/migrations/202612260001_initial_schema.sql` in the SQL Editor (or
through your migration workflow). Keep the database password private.

Set a bootstrap administrator password (at least 12 characters) and create the
first admin account:

```powershell
$env:ADMIN_EMAIL = "admin@example.com"
$env:ADMIN_PASSWORD = "replace-with-a-long-unique-password"
python -m app.seed_admin
uvicorn app.main:app --reload
```

Run these commands from `backend`. The API is at <http://localhost:8000>, health
check at `/health`, and Swagger UI at <http://localhost:8000/docs>. Local SQLite
tables are initialized automatically. PostgreSQL uses the checked-in Supabase
migration; the application does not silently create/alter a hosted schema.

Set `BORROWING_PERIOD_DAYS`, `MAX_ACTIVE_ISSUES`, and `FINE_PER_DAY` in
`backend\.env` for library policy. Configure comma-separated browser origins in
`CORS_ORIGINS`. Private Network Access is permitted only when every configured
origin is a loopback host; keep production CORS origins restricted to trusted
web clients.
`GOOGLE_BOOKS_API_KEY` is optional; the public Google Books endpoint is used
without a key when configured. Lookup failures do not prevent manual entry.

### 2. Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. `NEXT_PUBLIC_API_URL` defaults to
`http://127.0.0.1:8000/api/v1`. The admin login page accepts the administrator
account created above. Public registration creates a regular member and never
accepts a frontend-selected role.

### Tests and build

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest
```

```powershell
cd frontend
npm run build
```

The backend tests use isolated in-memory SQLite databases. No connection to a
Supabase project is needed to run them.

## Backend layout

```text
backend/
  app/
    api/routes.py           Versioned HTTP routes and request handling
    core/                   Settings, token and password helpers
    services/circulation.py Transactional checkout/return/fine operations
    database.py             SQLAlchemy engine and session dependency
    models.py               Relational entities and database constraints
    schemas.py              Pydantic request/response validation
  tests/                    Automated API workflow coverage
  requirements.txt
frontend/
  app/                      Next.js App Router screens
  components/               Shared UI
  services/api.ts           Authenticated API client
supabase/migrations/        PostgreSQL schema
docs/                       API, architecture and relationship notes
postman/                    Importable API collection
```

## Roles, data and transaction notes

Member registration provisions a member account. Admin account creation is a
server-side bootstrap command; public requests cannot assign roles. Books are
publicly searchable, while catalog writes, member administration and
circulation require admin authorization. A member can only view their own
member dashboard and fine history.

Issue operations lock rows where supported and atomically decrement inventory
only while copies remain. A partial unique index prevents simultaneous active
issues of the same book to the same member. Returning sets the return timestamp,
increments inventory, and records an overdue fine within one transaction.
Fine payments are validated against the outstanding amount. A failed operation
is rolled back.

Database relationships and operational assumptions are in
[docs/DATABASE.md](docs/DATABASE.md); routes and access are listed in
[docs/API.md](docs/API.md). Interactive API docs are generated by FastAPI.

## Google Books / credentials

The optional admin-only `POST /api/v1/books/lookup` accepts
`{"isbn":"978..."}`
or `{"query":"title"}` and retrieves metadata from Google Books server-side.
`GOOGLE_BOOKS_API_KEY` is read only by the backend and is never embedded in the
frontend. The integration was not verified against a configured key in this
workspace; manual book entry is always available.

## Postman

Import `postman/Library-Management.postman_collection.json`. Set the
collection's `baseUrl` and `token` variables. Login with the bootstrapped admin
using Swagger or the authentication request; use its `access_token` as the
`token` variable for admin endpoints. The collection includes authentication,
catalog, member, issue/return, fine, and dashboard calls.

## Important limitations

- This workspace has no Supabase project credentials; only the schema and
  configurable PostgreSQL connection support are provided. A live hosted
  database connection has not been tested.
- Token storage is session-scoped in the browser; this small app does not yet
  implement refresh tokens, CSRF-protected secure cookies, account recovery,
  rate limiting, or comprehensive audit logging. Review these before
  production.
- Fine policy is environment-configured for new issues/returns and is not
  versioned per transaction.
- Collection pages currently show up to 100 records in the UI; the API supports
  pagination for larger collections.
