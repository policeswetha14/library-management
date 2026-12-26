create extension if not exists pgcrypto;

create type user_role as enum ('admin', 'member');
create type issue_status as enum ('active', 'returned');

create table users (
    id uuid primary key default gen_random_uuid(),
    email varchar(255) not null unique,
    password_hash varchar(255) not null,
    role user_role not null default 'member',
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table books (
    id uuid primary key default gen_random_uuid(),
    isbn varchar(20) unique,
    title varchar(300) not null,
    author varchar(200) not null,
    publisher varchar(200),
    category varchar(100),
    publication_year integer check (publication_year between 0 and 2100),
    total_copies integer not null check (total_copies >= 0),
    available_copies integer not null check (available_copies >= 0 and available_copies <= total_copies),
    shelf_location varchar(100),
    description text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index ix_books_title on books(title);
create index ix_books_author on books(author);
create index ix_books_category on books(category);

create table members (
    id uuid primary key default gen_random_uuid(),
    user_id uuid unique references users(id) on delete set null,
    full_name varchar(200) not null,
    email varchar(255) not null unique,
    phone varchar(40),
    address text,
    membership_type varchar(50) not null default 'standard',
    registered_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    is_active boolean not null default true
);
create index ix_members_full_name on members(full_name);

create table book_issues (
    id uuid primary key default gen_random_uuid(),
    book_id uuid not null references books(id) on delete restrict,
    member_id uuid not null references members(id) on delete restrict,
    issue_date timestamptz not null default now(),
    due_date timestamptz not null,
    returned_at timestamptz,
    status issue_status not null default 'active'
);
create index ix_book_issues_book_id on book_issues(book_id);
create index ix_book_issues_member_id on book_issues(member_id);
create unique index uq_active_member_book on book_issues(member_id, book_id) where status = 'active';

create table fines (
    id uuid primary key default gen_random_uuid(),
    issue_id uuid not null unique references book_issues(id) on delete restrict,
    overdue_days integer not null check (overdue_days >= 0),
    amount numeric(10,2) not null check (amount >= 0),
    paid_amount numeric(10,2) not null default 0 check (paid_amount >= 0 and paid_amount <= amount),
    created_at timestamptz not null default now()
);

create table fine_payments (
    id uuid primary key default gen_random_uuid(),
    fine_id uuid not null references fines(id) on delete restrict,
    amount numeric(10,2) not null check (amount > 0),
    paid_at timestamptz not null default now()
);
create index ix_fine_payments_fine_id on fine_payments(fine_id);

-- API access is server-only. Configure the backend with a database role allowed
-- to access these tables; never place database credentials in frontend settings.
alter table users enable row level security;
alter table books enable row level security;
alter table members enable row level security;
alter table book_issues enable row level security;
alter table fines enable row level security;
alter table fine_payments enable row level security;
