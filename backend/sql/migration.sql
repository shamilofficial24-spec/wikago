-- BizDesk Schema Migration
-- Run this entire script in Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql/new)
-- All tables are owned by the public schema, accessed via service_role key (bypasses RLS)

-- Extensions
create extension if not exists "pgcrypto";

-- ============================================
-- APP USERS (custom auth: email+password and google)
-- ============================================
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text,
  google_sub text unique,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================
-- BUSINESSES (one user owns many businesses)
-- ============================================
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.app_users(id) on delete cascade,
  name text not null,
  business_type text,
  industry text,
  city text,
  state text,
  address text,
  website text,
  gstin text,
  pan text,
  default_gst_pct numeric default 0,
  bank_name text,
  account_number text,
  ifsc text,
  upi_id text,
  currency_symbol text default '₹',
  accent_color text default 'indigo',
  fixed_monthly_costs numeric default 0,
  theme text default 'light',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_businesses_owner on public.businesses(owner_id);

-- ============================================
-- INVENTORY (products)
-- ============================================
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  sku text,
  selling_price numeric not null default 0,
  cost_price numeric not null default 0,
  stock numeric not null default 0,
  low_alert numeric not null default 5,
  supplier_name text,
  supplier_phone text,
  supplier_lead_days integer default 0,
  supplier_moq integer default 0,
  supplier_notes text,
  stock_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inventory_business on public.inventory(business_id);

-- ============================================
-- ORDERS
-- ============================================
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  inventory_id uuid references public.inventory(id) on delete set null,
  product_name text not null,
  qty numeric not null default 1,
  selling_price numeric not null default 0,
  cost_per_unit numeric not null default 0,
  payment_type text not null default 'COD', -- COD | Prepaid
  shipping numeric not null default 0,
  cod_fee numeric not null default 0,
  platform_fee numeric not null default 0,
  ad_spend numeric not null default 0,
  returns numeric not null default 0,
  other_deductions numeric not null default 0,
  gst_pct numeric not null default 0,
  gst_mode text default 'exclusive', -- inclusive | exclusive
  channel text not null default 'Other',
  aggregator text default '',
  courier text default '',
  customer_name text,
  awb text,
  notes text,
  revenue numeric not null default 0,
  total_cost numeric not null default 0,
  net_profit numeric not null default 0,
  order_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_business on public.orders(business_id);
create index if not exists idx_orders_date on public.orders(order_date desc);
create index if not exists idx_orders_channel on public.orders(channel);

-- ============================================
-- PURCHASES
-- ============================================
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  supplier_name text,
  supplier_phone text,
  supplier_gstin text,
  invoice_number text,
  purchase_date date not null default current_date,
  address text,
  items jsonb not null default '[]'::jsonb, -- [{inventory_id, name, qty, cost, shipping_alloc}]
  shipping_total numeric not null default 0,
  other_charges numeric not null default 0,
  gst_pct numeric not null default 0,
  gst_amount numeric not null default 0,
  subtotal numeric not null default 0,
  total numeric not null default 0,
  payment_mode text not null default 'Paid', -- Paid | Credit | Partial
  amount_paid numeric not null default 0,
  credit_due numeric not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_purchases_business on public.purchases(business_id);

-- ============================================
-- REMITTANCES (COD)
-- ============================================
create table if not exists public.remittances (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  channel text not null default 'Other',
  amount numeric not null default 0,
  reference text,
  status text not null default 'Pending', -- Pending | Received
  remit_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_remittances_business on public.remittances(business_id);

-- ============================================
-- MISC ENTRIES (income/expense)
-- ============================================
create table if not exists public.misc_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  type text not null default 'expense', -- income | expense
  category text not null default 'Other',
  amount numeric not null default 0,
  entry_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_misc_business on public.misc_entries(business_id);

-- ============================================
-- TEMPLATES
-- ============================================
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_templates_business on public.templates(business_id);

-- ============================================
-- DRAFTS
-- ============================================
create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_drafts_business on public.drafts(business_id);

-- ============================================
-- Done. Service role bypasses RLS so we leave RLS disabled for fast development.
-- ============================================
