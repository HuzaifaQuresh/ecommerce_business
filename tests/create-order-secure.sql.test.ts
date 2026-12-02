/**
 * Runs supabase/migrations/20261202010000_secure_checkout_payments_inventory.sql against an
 * in-process Postgres (PGlite) with a minimal copy of the live schema, then exercises
 * create_order_secure() and release_order_stock().
 */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const USER = "11111111-1111-1111-1111-111111111111";
const ADMIN = "22222222-2222-2222-2222-222222222222";

const BASE_SCHEMA = `
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (id uuid primary key);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
    $$ SELECT NULLIF(current_setting('test.uid', true), '')::uuid $$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS
    $$ SELECT NULLIF(current_setting('test.role', true), '') $$;
  CREATE TYPE public.app_role AS ENUM ('user','vendor','admin','super_admin');
  CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
  CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND (role = _role OR (_role = 'admin' AND role = 'super_admin'))) $$;
  CREATE TYPE public.order_status AS ENUM ('pending','processing','shipped','delivered','cancelled');
  CREATE TABLE public.orders (
    id uuid primary key default gen_random_uuid(), user_id uuid,
    customer_name text not null, email text not null, phone text not null, address text not null,
    city text not null, province text, postal_code text, landmark text,
    total_pkr numeric(12,2) not null, subtotal_pkr numeric(12,2),
    shipping_pkr numeric(12,2) not null default 0, tax_pkr numeric(12,2) not null default 0,
    payment_fee_pkr numeric(12,2) not null default 0, delivery_method text not null default 'standard',
    discount_pkr numeric(12,2) not null default 0, voucher_code text,
    payment_method text not null default 'cod', status public.order_status not null default 'pending',
    expected_delivery_at timestamptz, tracking_number text, admin_notes text,
    created_at timestamptz not null default now(), stock_adjusted boolean not null default false);
  CREATE TABLE public.order_items (
    id uuid primary key default gen_random_uuid(),
    order_id uuid not null references public.orders(id) on delete cascade,
    product_id text, title text not null, price_pkr numeric(12,2) not null,
    quantity int not null check (quantity > 0), fulfillment_status text not null default 'pending',
    expected_delivery_at timestamptz, image_url text, product_slug text, dispatched_at timestamptz);
  CREATE TABLE public.vouchers (
    id uuid primary key default gen_random_uuid(), code text not null unique, label text,
    discount_pct int not null default 0, discount_flat_pkr numeric(12,2) not null default 0,
    min_order_pkr numeric(12,2) not null default 0, max_uses int, used_count int not null default 0,
    expires_at timestamptz, is_active boolean not null default true,
    created_at timestamptz not null default now());
  CREATE TABLE public.product_inventory (slug text primary key, stock int not null default 0,
    updated_at timestamptz not null default now());
  CREATE FUNCTION public.decrement_inventory(p_items jsonb) RETURNS void LANGUAGE sql AS $$ SELECT $$;
  CREATE FUNCTION public.restore_inventory(p_items jsonb) RETURNS void LANGUAGE sql AS $$ SELECT $$;
  CREATE FUNCTION public.ensure_inventory_row(text, integer) RETURNS void LANGUAGE sql AS $$ SELECT $$;
  CREATE FUNCTION public.increment_voucher_use(voucher_code text) RETURNS void LANGUAGE sql AS $$ SELECT $$;
  CREATE FUNCTION public.upsert_inventory(p_slug text, p_stock integer) RETURNS void LANGUAGE sql AS $$ SELECT $$;
  ALTER TABLE public.product_inventory ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
  CREATE POLICY "customers insert own orders" ON public.orders FOR INSERT TO authenticated WITH CHECK (true);
  CREATE POLICY "customers insert own order items" ON public.order_items FOR INSERT TO authenticated WITH CHECK (true);
`;

async function as(role: string, uid: string | null) {
  await db.exec(
    `SELECT set_config('test.role', '${role}', false), set_config('test.uid', '${uid ?? ""}', false)`,
  );
}

function order(
  items: { slug: string; price: number; qty: number; track?: boolean; seed?: number }[],
  extra: Record<string, unknown> = {},
) {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = Number(extra.discount_pkr ?? 0);
  return {
    order: {
      customer_name: "Test",
      email: "t@example.com",
      phone: "0300",
      address: "Street 1",
      city: "Islamabad",
      subtotal_pkr: subtotal,
      discount_pkr: discount,
      shipping_pkr: 250,
      tax_pkr: 0,
      payment_fee_pkr: 0,
      total_pkr: Math.max(0, subtotal - discount) + 250,
      delivery_method: "standard",
      payment_method: "cod",
      ...extra,
    },
    items: items.map((i) => ({
      product_id: i.slug,
      slug: i.slug,
      title: i.slug,
      price_pkr: i.price,
      quantity: i.qty,
      track_stock: i.track ?? true,
      seed_stock: i.seed ?? 0,
    })),
  };
}

async function create(key: string, o: ReturnType<typeof order>, voucher: string | null = null) {
  const r = await db.query<{ r: { order_id: string; existing: boolean } }>(
    `SELECT public.create_order_secure($1, $2, $3::jsonb, $4::jsonb, $5) AS r`,
    [USER, key, JSON.stringify(o.order), JSON.stringify(o.items), voucher],
  );
  return r.rows[0].r;
}

async function stock(slug: string) {
  const r = await db.query<{ stock: number }>(
    `SELECT stock FROM public.product_inventory WHERE slug = $1`,
    [slug],
  );
  return r.rows[0]?.stock;
}

before(async () => {
  await db.exec(BASE_SCHEMA);
  await db.exec(
    readFileSync(
      "supabase/migrations/20261202010000_secure_checkout_payments_inventory.sql",
      "utf8",
    ),
  );
  // Idempotent: running the migration twice must not fail.
  await db.exec(
    readFileSync(
      "supabase/migrations/20261202010000_secure_checkout_payments_inventory.sql",
      "utf8",
    ),
  );
  await db.exec(`INSERT INTO public.user_roles VALUES ('${ADMIN}', 'admin')`);
  await db.exec(
    `INSERT INTO public.vouchers (code, discount_pct, max_uses, used_count) VALUES ('SAVE10', 10, 1, 0)`,
  );
  await as("service_role", null);
});

test("creates order + items and reserves stock in one call (seeded from catalogue)", async () => {
  const r = await create("key-0001", order([{ slug: "lock", price: 1000, qty: 2, seed: 5 }]));
  assert.equal(r.existing, false);
  assert.equal(await stock("lock"), 3);
  const items = await db.query<{ reserved_qty: number }>(
    `SELECT reserved_qty FROM public.order_items WHERE order_id = $1`,
    [r.order_id],
  );
  assert.equal(items.rows[0].reserved_qty, 2);
  const o = await db.query<{ stock_adjusted: boolean; payment_status: string }>(
    `SELECT stock_adjusted, payment_status FROM public.orders WHERE id = $1`,
    [r.order_id],
  );
  assert.equal(o.rows[0].stock_adjusted, true);
  assert.equal(o.rows[0].payment_status, "unpaid");
});

test("same idempotency key returns the first order, no second reservation", async () => {
  const first = await create("key-dup-1", order([{ slug: "lock", price: 1000, qty: 1 }]));
  const before = await stock("lock");
  const again = await create("key-dup-1", order([{ slug: "lock", price: 1000, qty: 1 }]));
  assert.equal(again.existing, true);
  assert.equal(again.order_id, first.order_id);
  assert.equal(await stock("lock"), before);
});

test("cannot oversell: fewer units left than requested → whole order rolls back", async () => {
  const left = await stock("lock");
  await assert.rejects(
    create("key-over", order([{ slug: "lock", price: 1000, qty: (left ?? 0) + 1 }])),
    /INSUFFICIENT_STOCK/,
  );
  assert.equal(await stock("lock"), left);
  const n = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM public.orders WHERE idempotency_key = 'key-over'`,
  );
  assert.equal(n.rows[0].n, 0);
});

test("sold-out item is accepted on demand without touching stock", async () => {
  await db.exec(`INSERT INTO public.product_inventory (slug, stock) VALUES ('cam', 0)`);
  const r = await create("key-ondemand", order([{ slug: "cam", price: 500, qty: 3 }]));
  assert.equal(await stock("cam"), 0);
  const items = await db.query<{ reserved_qty: number }>(
    `SELECT reserved_qty FROM public.order_items WHERE order_id = $1`,
    [r.order_id],
  );
  assert.equal(items.rows[0].reserved_qty, 0);
});

test("tampered totals are rejected", async () => {
  const o = order([{ slug: "lock", price: 1000, qty: 1 }]);
  o.order.total_pkr = 1;
  await assert.rejects(create("key-tamper", o), /TOTAL_MISMATCH/);
  const o2 = order([{ slug: "lock", price: 1000, qty: 1 }]);
  o2.order.subtotal_pkr = 10;
  await assert.rejects(create("key-tamper2", o2), /TOTAL_MISMATCH/);
  await assert.rejects(
    create("key-tamper3", order([{ slug: "lock", price: 0, qty: 1 }])),
    /INVALID_PRICE/,
  );
});

test("discount without a voucher is rejected; voucher max uses enforced", async () => {
  await assert.rejects(
    create(
      "key-disc",
      order([{ slug: "free", price: 2000, qty: 1, track: false }], { discount_pkr: 200 }),
    ),
    /DISCOUNT_WITHOUT_VOUCHER/,
  );
  await create(
    "key-v1",
    order([{ slug: "free", price: 2000, qty: 1, track: false }], { discount_pkr: 200 }),
    "save10",
  );
  await assert.rejects(
    create(
      "key-v2",
      order([{ slug: "free", price: 2000, qty: 1, track: false }], { discount_pkr: 200 }),
      "SAVE10",
    ),
    /VOUCHER_USED_UP/,
  );
});

test("release_order_stock: staff only, restores exactly the reserved units once", async () => {
  await db.exec(`UPDATE public.product_inventory SET stock = 10 WHERE slug = 'lock'`);
  const r = await create("key-release", order([{ slug: "lock", price: 1000, qty: 4 }]));
  assert.equal(await stock("lock"), 6);

  await as("authenticated", USER);
  await assert.rejects(
    db.query(`SELECT public.release_order_stock($1)`, [r.order_id]),
    /NOT_AUTHORISED/,
  );

  await as("authenticated", ADMIN);
  await db.query(`SELECT public.release_order_stock($1)`, [r.order_id]);
  assert.equal(await stock("lock"), 10);
  await db.query(`SELECT public.release_order_stock($1)`, [r.order_id]);
  assert.equal(await stock("lock"), 10, "second call must not add stock again");
  await as("service_role", null);
});

test("stock can never be negative; customer insert policies removed; grants locked down", async () => {
  await assert.rejects(
    db.exec(`UPDATE public.product_inventory SET stock = -1 WHERE slug = 'lock'`),
    /product_inventory_stock_nonnegative/,
  );
  const pol = await db.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM pg_policies WHERE policyname IN ('customers insert own orders','customers insert own order items')`,
  );
  assert.equal(pol.rows[0].n, 0);
  const grants = await db.query<{ fn: string; anon: boolean; authed: boolean }>(`
    SELECT p.proname AS fn,
      has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
      has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authed
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN
      ('create_order_secure','decrement_inventory','restore_inventory','ensure_inventory_row','increment_voucher_use')`);
  for (const g of grants.rows) {
    assert.equal(g.anon, false, `${g.fn} must not be callable by anon`);
    assert.equal(g.authed, false, `${g.fn} must not be callable by signed-in customers`);
  }
});

test("upsert_inventory: customers blocked, staff allowed", async () => {
  await as("authenticated", USER);
  await assert.rejects(db.query(`SELECT public.upsert_inventory('lock', 99)`), /NOT_AUTHORISED/);
  await as("authenticated", ADMIN);
  await db.query(`SELECT public.upsert_inventory('lock', 7)`);
  assert.equal(await stock("lock"), 7);
  await as("service_role", null);
});
