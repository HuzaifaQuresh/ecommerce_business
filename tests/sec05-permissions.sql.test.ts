import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const migration = readFileSync(
  "supabase/migrations/20261202180000_sec05_permission_matrix.sql",
  "utf8",
);

test("SEC-05 migration is idempotent and applies voucher/vendor/order policies", async () => {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid primary key);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT NULLIF(current_setting('test.uid', true), '')::uuid $$;
    CREATE TYPE public.app_role AS ENUM ('customer','user','vendor','admin','super_admin');
    CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
    CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
      RETURNS boolean LANGUAGE sql STABLE AS $$
        SELECT EXISTS (
          SELECT 1 FROM public.user_roles
          WHERE user_id = _user_id
            AND (role = _role OR (_role = 'admin' AND role = 'super_admin'))
        )
      $$;
    CREATE TABLE public.vouchers (
      id uuid primary key default gen_random_uuid(),
      code text not null,
      is_active boolean not null default true
    );
    ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.vendors (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null
    );
    ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.products (
      id uuid primary key default gen_random_uuid(),
      vendor_id uuid
    );
    ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.orders (
      id uuid primary key default gen_random_uuid()
    );
    ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.order_items (
      id uuid primary key default gen_random_uuid(),
      order_id uuid,
      product_id text
    );
    ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
  `);

  await db.exec(migration);
  await db.exec(migration);

  const policies = await db.query<{ policyname: string }>(`
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('vouchers','vendors','products','orders','order_items')
  `);
  const names = new Set(policies.rows.map((row) => row.policyname));

  assert.ok(names.has("staff manage vouchers"));
  assert.ok(names.has("vendors view own shop"));
  assert.ok(names.has("vendors manage own products"));
  assert.ok(names.has("vendors select scoped orders"));
  assert.ok(names.has("vendors select scoped order items"));
});
