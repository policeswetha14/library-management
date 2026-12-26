# Database relationships

The PostgreSQL schema is in `supabase/migrations/202612260001_initial_schema.sql`.

```mermaid
erDiagram
  USERS ||--o| MEMBERS : "optional login profile"
  MEMBERS ||--o{ BOOK_ISSUES : borrows
  BOOKS ||--o{ BOOK_ISSUES : included_in
  BOOK_ISSUES ||--o| FINES : may_create
  FINES ||--o{ FINE_PAYMENTS : settled_by
```

`book_issues` is the authoritative circulation history. Inventory is held as
`books.available_copies` and changed in the same database transaction as an
issue or return; a conditional decrement prevents negative inventory. A partial
unique index blocks duplicate active issues for the same member and book.
Returned copies and historical issues are retained. Member deletion is a
deactivation operation, and books with circulation history cannot be deleted.

The backend authenticates with its own signed bearer tokens. Supabase RLS is
enabled without public policies: the API server's database connection is the
trusted boundary. Keep that connection string and signing secret on the server
only; do not connect the browser directly using a privileged database role.
