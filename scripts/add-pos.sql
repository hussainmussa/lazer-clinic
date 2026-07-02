-- Staff point-of-sale: products catalog + sales / sale_items / payments.
-- Run once in the Supabase SQL editor. RLS is ON with NO policies, so only the
-- service-role (server) touches these tables — the app gates writes in code
-- (getSessionStaff + rbac.can), matching the clinic-schedule tables.
--
-- Money is stored as integer AGOROT (1 ₪ = 100 agorot). Never use floats.

-- ── Products catalog ────────────────────────────────────────────────────────
create table if not exists products (
  id            uuid primary key default gen_random_uuid(),
  sku           text unique,
  name_en       text not null,
  name_he       text not null,
  name_ar       text not null,
  description   text,
  price_agorot  integer not null check (price_agorot >= 0),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ── Sales (the cart / order) ────────────────────────────────────────────────
create table if not exists sales (
  id               uuid primary key default gen_random_uuid(),
  receipt_number   bigint unique,            -- null while draft; assigned on completion
  client_id        uuid not null references clients(id),
  appointment_id   uuid references appointments(id),
  staff_id         uuid references staff(id),
  status           text not null default 'draft', -- 'draft' | 'completed' | 'void'
  subtotal_agorot  integer not null default 0,
  discount_agorot  integer not null default 0 check (discount_agorot >= 0),
  total_agorot     integer not null default 0,
  currency         text not null default 'ILS',
  note             text,
  created_at       timestamptz not null default now(),
  completed_at     timestamptz,
  voided_at        timestamptz,
  void_reason      text
);

-- ── Line items ──────────────────────────────────────────────────────────────
create table if not exists sale_items (
  id                    uuid primary key default gen_random_uuid(),
  sale_id               uuid not null references sales(id) on delete cascade,
  kind                  text not null,             -- 'product' | 'service'
  product_id            uuid references products(id),
  treatment_id          uuid references treatments(id),
  name_snapshot         text not null,             -- EN name captured at sale time
  quantity              integer not null default 1 check (quantity > 0),
  unit_price_agorot     integer not null check (unit_price_agorot >= 0),
  line_discount_agorot  integer not null default 0 check (line_discount_agorot >= 0),
  line_total_agorot     integer not null,          -- quantity*unit_price - line_discount
  created_at            timestamptz not null default now(),
  -- exactly one of product_id / treatment_id set, matching kind
  constraint sale_items_kind_ref check (
    (kind = 'product' and product_id is not null and treatment_id is null) or
    (kind = 'service' and treatment_id is not null and product_id is null)
  )
);

create index if not exists sale_items_sale_id_idx on sale_items (sale_id);

-- ── Payments (single payment per sale for v1) ───────────────────────────────
create table if not exists payments (
  id             uuid primary key default gen_random_uuid(),
  sale_id        uuid not null references sales(id) on delete cascade,
  method         text not null,   -- 'cash' | 'bank_transfer' | 'check' | 'card' | 'bit'
  amount_agorot  integer not null check (amount_agorot >= 0),
  reference      text,
  card_last4     text,
  check_number   text,
  created_at     timestamptz not null default now()
);

create index if not exists payments_sale_id_idx on payments (sale_id);

-- ── Sequential human-friendly receipt numbers ───────────────────────────────
create sequence if not exists receipt_number_seq start 1000;

-- Callable through supabase-js (.rpc) so completeSale can pull the next number.
create or replace function next_receipt_number()
  returns bigint
  language sql
  as $$ select nextval('receipt_number_seq'); $$;

-- ── Lock everything down (server-only via service-role) ─────────────────────
alter table products   enable row level security;
alter table sales      enable row level security;
alter table sale_items enable row level security;
alter table payments   enable row level security;
