# Architecture

```mermaid
flowchart LR
  Browser["Next.js App Router<br/>TypeScript / Tailwind"] -->|"JSON + Bearer token"| API["FastAPI /api/v1"]
  API --> Routes["Route validation<br/>Pydantic"]
  Routes --> Services["Circulation services<br/>transactions + policies"]
  Services --> SQLA["SQLAlchemy 2"]
  SQLA --> DB["Supabase PostgreSQL<br/>or local SQLite"]
  API --> Books["Optional Google Books API"]
```

FastAPI is authoritative for authorization, policy and business rules. Route
handlers validate inputs and delegate circulation to service functions.
SQLAlchemy transactions, constraints and conditional inventory updates protect
issue/return consistency. PostgreSQL is the hosted target; SQLite is used for
zero-credential local startup and isolated automated tests. Supabase migrations
define the production PostgreSQL schema.
