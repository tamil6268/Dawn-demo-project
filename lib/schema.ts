export const SCHEMA = `
create table if not exists people (
  id text primary key, name text not null, role text not null check (role in ('technician','engineer'))
);
create table if not exists lots (
  id text primary key, part text not null, name text not null, supplier text not null,
  received int not null check (received > 0), received_on date not null,
  status text not null default 'ok' check (status in ('ok','flagged','held')), note text
);
create table if not exists units (
  serial text primary key, family text not null, design_rev text not null, customer text not null,
  stage int not null check (stage between 0 and 7), stage_since date not null, due date,
  kit_done int not null, kit_total int not null
);
create table if not exists design (
  family text not null, position text not null, sort int not null, part text not null, rev text not null,
  primary key (family, position)
);
-- Parts form a tree. A seal sits in a valve, the valve sits in a unit.
create table if not exists items (
  id int generated always as identity primary key, serial text not null references units,
  parent_id int references items, position text not null, part text not null, rev text not null,
  lot text not null references lots, qty int not null check (qty > 0),
  signed_by text not null references people, deviation text
);
create index if not exists items_lot on items (lot);
create index if not exists items_parent on items (parent_id);
create index if not exists items_serial on items (serial);
create table if not exists steps (
  n int primary key, title_en text not null, title_mi text not null, measure text, lo float8, hi float8,
  second boolean not null default false
);
create table if not exists readings (
  id uuid primary key, serial text not null references units, step int not null references steps,
  part text not null check (part in ('first','second')), value float8, pass boolean not null,
  signer text not null references people, taken_at timestamptz not null, received_at timestamptz not null default now()
);
-- A step can be tried many times but passed once per signature.
create unique index if not exists readings_once on readings (serial, step, part) where pass;
create table if not exists tests (
  id int generated always as identity primary key, serial text not null references units,
  kind text not null check (kind in ('leak','hotfire')), points jsonb not null, result float8 not null,
  pass boolean not null, at timestamptz not null default now()
);
create sequence if not exists problem_no start 1043;
create table if not exists problems (
  id text primary key, serial text not null references units, lot text references lots,
  kind text not null check (kind in ('reading','leak','hotfire','lot')), data jsonb not null default '{}',
  draft text not null, sources jsonb not null default '[]', opened_at timestamptz not null default now(),
  decision text check (decision in ('accept','rework')), signed_by text references people, closed_at timestamptz
);
create table if not exists notices (
  lot text not null references lots, serial text not null references units, body text not null,
  signed_by text references people, signed_at timestamptz, primary key (lot, serial)
);
create table if not exists audit (
  id int generated always as identity primary key, at timestamptz not null default now(),
  who text, what text not null, ref text not null, detail jsonb not null default '{}'
);
-- History can be added to, never edited.
-- Flight readiness. A turnaround is the time between one landing and the next flight.
alter table people drop constraint if exists people_role_check;
alter table people add constraint people_role_check check (role in ('technician','engineer','lead'));
create table if not exists turnarounds (
  flight int primary key, vehicle text not null, starts_at timestamptz, departs_at timestamptz,
  status text not null default 'open' check (status in ('open','go','nogo','flown')), reason text
);
create table if not exists life_parts (
  id text primary key, name_en text not null, name_mi text not null, used int not null check (used >= 0), lim int not null check (lim > 0),
  spares int not null check (spares >= 0), spare_lot text, change_minutes int not null, plan_after int, ordered_on date
);
create table if not exists checks (
  id text primary key, zone text not null, sort int not null, title_en text not null, title_mi text not null, ask_en text not null,
  kind text not null check (kind in ('look','test','measure')), minutes int not null, measure text, lo float8, hi float8, part text references life_parts
);
create table if not exists check_runs (
  id uuid primary key, flight int not null references turnarounds, check_id text not null references checks, ok boolean not null, value float8,
  void boolean not null default false, signer text not null references people, taken_at timestamptz not null, received_at timestamptz not null default now()
);
create unique index if not exists check_runs_once on check_runs (flight, check_id) where ok and not void;
create sequence if not exists snag_no start 13;
create table if not exists snags (
  id text primary key, flight int not null references turnarounds, check_id text not null references checks, data jsonb not null default '{}', draft text not null,
  opened_at timestamptz not null default now(), decision text check (decision in ('repaired','replaced','accept')), signed_by text references people, closed_at timestamptz
);
create unique index if not exists snags_open on snags (flight, check_id) where decision is null;
-- One engineer and one flight lead, never the same person.
create table if not exists signoffs (
  flight int not null references turnarounds, role text not null check (role in ('engineer','lead')), person text not null references people,
  at timestamptz not null default now(), primary key (flight, role), unique (flight, person)
);
create or replace function audit_is_final() returns trigger language plpgsql as $$
begin raise exception 'audit rows cannot be changed'; end $$;
drop trigger if exists audit_final on audit;
create trigger audit_final before update or delete on audit for each row execute function audit_is_final();
`;
export const TABLES = 'signoffs, snags, check_runs, checks, life_parts, turnarounds, audit, notices, problems, tests, readings, steps, items, design, units, lots, people';
