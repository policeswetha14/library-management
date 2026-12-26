# REST API

The backend exposes versioned JSON routes at `/api/v1`. Interactive OpenAPI
documentation is available at `/docs`; the schema is `/openapi.json`.
Protected operations use `Authorization: Bearer <access_token>`. Public
registration creates member accounts only; create the first administrator with
`python -m app.seed_admin`.

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Service liveness check |
| POST | `/auth/register` | Public | Register member and create login |
| POST | `/auth/login` | Public | Obtain bearer token |
| GET | `/auth/me` | Authenticated | Current account |
| GET/POST | `/books` | Public/Admin | Search and create books |
| GET/PUT/DELETE | `/books/{book_id}` | Public/Admin | Read, update or guarded delete |
| POST | `/books/lookup` | Admin | Optional Google Books lookup |
| GET/POST | `/members` | Admin | Search and register members |
| GET/PUT/DELETE | `/members/{member_id}` | Admin | Read, update, deactivate |
| GET/POST | `/issues` | Admin | Circulation history and issue |
| GET | `/issues/{issue_id}` | Admin | Read one issue |
| POST | `/issues/{issue_id}/return` | Admin | Return copy and assess fine |
| GET | `/fines` | Admin | Filter fines by payment/member |
| GET | `/members/{member_id}/fines` | Self/Admin | Member fine history |
| POST | `/fines/{fine_id}/payments` | Admin | Record partial/full payment |
| GET | `/fines/{fine_id}/payments` | Admin | Fine payment history |
| GET | `/dashboard/statistics` | Admin | Database-backed counts and balances |
| GET | `/dashboard/recent-activities` | Admin | Recent issue/return activity |
| GET | `/dashboard/member` | Authenticated | Own borrowing history and balance |
| GET | `/config/policy` | Admin | Configured circulation policy |
| GET | `/config/policy` | Admin | Configured loan period and fine rate |

Collection endpoints support `limit` (1–100), `offset`, `sort_by`, and `order`
where offered. Books support `q`, `category`, and `available`; members support
`q` and `active`; issues accept `status` and `member_id`; fines accept `unpaid`
and `member_id`. Errors use
FastAPI's JSON `detail` response and standard HTTP status codes.
