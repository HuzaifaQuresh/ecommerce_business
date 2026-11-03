import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";
import { MOCK_PRODUCTS } from "@/lib/mock-catalog";
import { MOCK_SITE_SETTINGS, MOCK_VOUCHERS, MOCK_ORDERS } from "@/lib/mock-data";
import { snapshotAuthRedirectParams } from "@/lib/auth-url-snapshot";

export function isSupabaseConfigured(): boolean {
  const url = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return false;
  if (
    url.includes("placeholder") ||
    url.includes("your-supabase-id") ||
    url.includes("xyz") ||
    !url.startsWith("https://")
  ) {
    return false;
  }
  // The key must also look like a real anon/publishable key, not a leftover
  // placeholder such as "your-anon-key" — otherwise we'd think Supabase is
  // configured and silently use a bogus key for every request.
  if (
    key.includes("your-anon-key") ||
    key.includes("your-publishable-key") ||
    key.includes("placeholder") ||
    key.length < 20
  ) {
    return false;
  }
  return true;
}

function createSupabaseClient() {
  snapshotAuthRedirectParams();
  const url =
    import.meta.env.VITE_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    "https://placeholder.supabase.co";
  const key =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    "placeholder-key";

  return createClient<Database>(url, key, {
    auth: {
      storage: typeof window !== "undefined" ? localStorage : undefined,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;

const isClient = typeof window !== "undefined";

export const DEFAULT_DEMO_ACCOUNTS = [
  {
    email: "huzaifaqur67@gmail.com",
    password: "password123",
    full_name: "Muhammad Huzaifa (Super Admin)",
    role: "super_admin",
  },
  {
    email: "superadmin@smartzone.pk",
    password: "password123",
    full_name: "Muhammad Huzaifa (Super Admin)",
    role: "super_admin",
  },
  {
    email: "admin@smartzone.pk",
    password: "password123",
    full_name: "Sarah Khan (Platform Admin)",
    role: "admin",
  },
  {
    email: "vendor@smartzone.pk",
    password: "password123",
    full_name: "Ali Raza (IoT Vendor)",
    role: "vendor",
  },
  {
    email: "user@smartzone.pk",
    password: "password123",
    full_name: "Zainab Fatima (Customer)",
    role: "user",
  },
];

function getRegisteredAccounts() {
  const customStr = isClient ? localStorage.getItem("nexus_registered_users") : null;
  let customAccounts: any[] = [];
  if (customStr) {
    try {
      customAccounts = JSON.parse(customStr);
    } catch {
      // ignore
    }
  }
  return [...DEFAULT_DEMO_ACCOUNTS, ...customAccounts];
}

function getActiveAuthUser() {
  if (!isClient) return null;
  const localUserStr = localStorage.getItem("nexus_local_user");
  if (localUserStr) {
    try {
      const parsed = JSON.parse(localUserStr);
      if (parsed && parsed.email) {
        return {
          id: parsed.id || "local-user-123",
          email: parsed.email,
          full_name: parsed.full_name || parsed.email.split("@")[0],
          role: parsed.role || "user",
        };
      }
    } catch {
      // ignore JSON error
    }
  }
  const demoRole = localStorage.getItem("nexus_demo_role");
  if (demoRole) {
    return {
      id: "demo-user-id-1234-5678",
      email: `${demoRole}@smartzone.pk`,
      full_name:
        demoRole === "super_admin"
          ? "Muhammad Huzaifa (Super Admin)"
          : demoRole === "admin"
            ? "Sarah Khan (Platform Admin)"
            : demoRole === "vendor"
              ? "Ali Raza (IoT Vendor)"
              : "Zainab Fatima (Customer)",
      role: demoRole,
    };
  }
  return null;
}

function getAllMockUsers(activeUser: any) {
  const accounts = getRegisteredAccounts();
  const roleOverridesStr = isClient ? localStorage.getItem("nexus_user_roles") : null;
  let roleOverrides: Record<string, string> = {};
  if (roleOverridesStr) {
    try {
      roleOverrides = JSON.parse(roleOverridesStr);
    } catch {
      // ignore
    }
  }

  const userMap = new Map<string, any>();

  for (const acc of accounts) {
    let uid = acc.id;
    if (!uid) {
      if (acc.email.includes("superadmin") || acc.email.includes("huzaifaqur")) {
        uid = "usr-superadmin";
      } else if (acc.email.includes("admin")) {
        uid = "usr-admin";
      } else if (acc.email.includes("vendor")) {
        uid = "usr-vendor";
      } else if (acc.email.includes("user")) {
        uid = "usr-customer";
      } else {
        uid = "usr-" + acc.email.replace(/[^a-zA-Z0-9]/g, "");
      }
    }

    if (
      activeUser &&
      (activeUser.id === uid || activeUser.email?.toLowerCase() === acc.email?.toLowerCase())
    ) {
      uid = activeUser.id;
    }

    let role = acc.role || "user";
    if (roleOverrides[uid]) {
      role = roleOverrides[uid];
    } else if (acc.email && roleOverrides[acc.email]) {
      role = roleOverrides[acc.email];
    } else if (acc.email && roleOverrides[acc.email.toLowerCase()]) {
      role = roleOverrides[acc.email.toLowerCase()];
    } else if (activeUser && activeUser.id === uid && activeUser.role) {
      role = activeUser.role;
    }

    userMap.set(uid, {
      id: uid,
      email: acc.email,
      full_name: acc.full_name || acc.email.split("@")[0],
      phone: acc.phone || "+92 332 3059259",
      role,
    });
  }

  if (activeUser && !userMap.has(activeUser.id)) {
    let role = activeUser.role || "user";
    if (roleOverrides[activeUser.id]) role = roleOverrides[activeUser.id];
    else if (roleOverrides[activeUser.email]) role = roleOverrides[activeUser.email];

    userMap.set(activeUser.id, {
      id: activeUser.id,
      email: activeUser.email,
      full_name: activeUser.full_name || activeUser.email?.split("@")[0] || "Active User",
      phone: "+92 332 3059259",
      role,
    });
  }

  return Array.from(userMap.values());
}

function getMockTableData(table: string, activeUser: any) {
  if (table === "products") {
    if (isClient) {
      const v = localStorage.getItem("smartzone_catalog_version");
      if (v !== "smartzone_v3_full_tuya_catalog") {
        localStorage.removeItem("nexus_products");
      }
    }
    const custom = isClient ? JSON.parse(localStorage.getItem("nexus_products") || "null") : null;
    return custom || MOCK_PRODUCTS;
  }
  if (table === "vouchers") {
    const custom = isClient ? JSON.parse(localStorage.getItem("nexus_vouchers") || "null") : null;
    return custom || MOCK_VOUCHERS;
  }
  if (table === "orders") {
    const custom = isClient
      ? JSON.parse(
          localStorage.getItem("nexus_orders") ||
            localStorage.getItem("nexus_local_orders") ||
            "null",
        )
      : null;
    if (custom && Array.isArray(custom)) {
      const merged = [...custom];
      for (const mo of MOCK_ORDERS) {
        if (!merged.some((o: any) => o.id === mo.id)) {
          merged.push(mo);
        }
      }
      return merged;
    }
    return MOCK_ORDERS;
  }
  if (table === "order_items") {
    const custom = isClient
      ? JSON.parse(localStorage.getItem("nexus_order_items") || "null")
      : null;
    if (custom && Array.isArray(custom)) return custom;
    const orders = isClient
      ? JSON.parse(
          localStorage.getItem("nexus_orders") ||
            localStorage.getItem("nexus_local_orders") ||
            "[]",
        )
      : [];
    const allItems: any[] = [];
    for (const o of orders) {
      if (o.items && Array.isArray(o.items)) {
        allItems.push(...o.items);
      }
    }
    const defaultItems = MOCK_ORDERS_WITH_ITEMS.flatMap((o) => o.items || []);
    for (const di of defaultItems) {
      if (!allItems.some((i: any) => i.id === di.id)) {
        allItems.push(di);
      }
    }
    return allItems;
  }
  if (table === "site_settings") {
    const custom = isClient ? JSON.parse(localStorage.getItem("nexus_site_settings") || "{}") : {};
    const merged = { ...MOCK_SITE_SETTINGS, ...custom };
    return Object.entries(merged).map(([k, v]) => ({ key: k, value: v }));
  }
  if (table === "user_roles") {
    const allUsers = getAllMockUsers(activeUser);
    return allUsers.map((u) => ({ user_id: u.id, role: u.role }));
  }
  if (table === "vendors") {
    if (!activeUser) return [];
    return [
      {
        id: "demo-vendor-id-1234",
        user_id: activeUser.id,
        shop_name: "Demo IoT Store",
        slug: "demo-iot-store",
        commission_pct: 10,
        is_active: true,
        created_at: new Date().toISOString(),
      },
    ];
  }
  if (table === "profiles") {
    const allUsers = getAllMockUsers(activeUser);
    return allUsers.map((u) => ({
      id: u.id,
      full_name: u.full_name,
      phone: u.phone,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
  }
  if (table === "audit_logs") {
    if (!isClient) return [];
    const custom = JSON.parse(localStorage.getItem("nexus_audit_logs") || "null");
    if (custom && Array.isArray(custom)) return custom;
    return [
      {
        id: "log-1",
        actor_role: "super_admin",
        action: "ORDER_STATUS_CHANGE",
        entity_type: "order",
        entity_id: "order-mock-1",
        old_status: "pending",
        new_status: "processing",
        details: { order_number: "SZ-1001", total_pkr: 15500 },
        created_at: new Date().toISOString(),
      },
    ];
  }
  if (table === "import_logs") {
    if (!isClient) return [];
    return JSON.parse(localStorage.getItem("nexus_import_logs") || "[]");
  }
  if (table === "vendor_applications") {
    if (!isClient) return [];
    return JSON.parse(localStorage.getItem("nexus_vendor_apps") || "[]");
  }
  if (table === "product_reviews") {
    if (!isClient) return [];
    return JSON.parse(localStorage.getItem("nexus_all_reviews") || "[]");
  }
  return [];
}

function createMockQueryBuilder(initialData: any, table?: string) {
  let dataset = Array.isArray(initialData) ? [...initialData] : initialData;
  const filters: { column: string; value: any }[] = [];

  const applyFilters = (data: any[]) => {
    let result = [...data];
    for (const f of filters) {
      result = result.filter((item: any) => {
        if (!item || item[f.column] === undefined) return false;
        return String(item[f.column]).toLowerCase() === String(f.value).toLowerCase();
      });
    }
    return result;
  };

  const persistDataset = (updatedDataset: any[]) => {
    if (!isClient || !table) return;
    if (table === "site_settings") {
      const map: Record<string, any> = {};
      for (const row of updatedDataset) {
        if (row && row.key) map[row.key] = row.value;
      }
      localStorage.setItem("nexus_site_settings", JSON.stringify(map));
      window.dispatchEvent(new Event("nexus-settings-update"));
    } else if (table === "vouchers") {
      localStorage.setItem("nexus_vouchers", JSON.stringify(updatedDataset));
      window.dispatchEvent(new Event("nexus-vouchers-update"));
    } else if (table === "products") {
      localStorage.setItem("nexus_products", JSON.stringify(updatedDataset));
      window.dispatchEvent(new Event("nexus-products-update"));
    } else if (table === "orders") {
      localStorage.setItem("nexus_orders", JSON.stringify(updatedDataset));
      localStorage.setItem("nexus_local_orders", JSON.stringify(updatedDataset));
      window.dispatchEvent(new Event("nexus-orders-update"));
    } else if (table === "order_items") {
      localStorage.setItem("nexus_order_items", JSON.stringify(updatedDataset));
    } else if (table === "product_reviews") {
      localStorage.setItem("nexus_all_reviews", JSON.stringify(updatedDataset));
    } else if (table === "audit_logs") {
      localStorage.setItem("nexus_audit_logs", JSON.stringify(updatedDataset));
    }
  };

  type PendingMutation =
    | { type: "update"; payload: any }
    | { type: "delete" }
    | { type: "insert"; payload: any }
    | { type: "upsert"; payload: any }
    | null;

  let pendingMutation: PendingMutation = null;

  const matchesFilters = (item: any) => {
    for (const f of filters) {
      if (!item || String(item[f.column]).toLowerCase() !== String(f.value).toLowerCase()) {
        return false;
      }
    }
    return true;
  };

  const execute = async () => {
    if (!pendingMutation) {
      return { data: dataset, error: null };
    }

    let baseData = getMockTableData(table || "", null);
    if (!Array.isArray(baseData)) baseData = [];

    if (pendingMutation.type === "upsert") {
      const items = Array.isArray(pendingMutation.payload)
        ? pendingMutation.payload
        : [pendingMutation.payload];
      for (const item of items) {
        if (table === "site_settings") {
          const idx = baseData.findIndex((r: any) => r.key === item.key);
          if (idx >= 0) baseData[idx] = { ...baseData[idx], ...item };
          else baseData.push(item);
        } else {
          const idx = baseData.findIndex((r: any) => r.id && item.id && r.id === item.id);
          if (idx >= 0) baseData[idx] = { ...baseData[idx], ...item };
          else baseData.push({ id: "item-" + Math.random().toString(36).substring(2, 9), ...item });
        }
      }
      persistDataset(baseData);
      dataset = baseData;
      pendingMutation = null;
      return { data: null, error: null };
    }

    if (pendingMutation.type === "insert") {
      const items = Array.isArray(pendingMutation.payload)
        ? pendingMutation.payload
        : [pendingMutation.payload];
      const inserted = items.map((item: any) => ({
        id: item.id || "item-" + Math.random().toString(36).substring(2, 9),
        created_at: new Date().toISOString(),
        ...item,
      }));
      baseData = [...inserted, ...baseData];
      persistDataset(baseData);
      dataset = inserted;
      pendingMutation = null;
      return { data: inserted, error: null };
    }

    if (pendingMutation.type === "update") {
      const payload = pendingMutation.payload;
      baseData = baseData.map((item: any) =>
        matchesFilters(item) ? { ...item, ...payload, updated_at: new Date().toISOString() } : item,
      );
      persistDataset(baseData);
      dataset = applyFilters(baseData);
      pendingMutation = null;
      return { data: null, error: null };
    }

    // delete
    baseData = baseData.filter((item: any) => !matchesFilters(item));
    persistDataset(baseData);
    dataset = applyFilters(baseData);
    pendingMutation = null;
    return { data: null, error: null };
  };

  const builder: any = {
    select: () => builder,
    eq: (column: string, value: any) => {
      filters.push({ column, value });
      if (Array.isArray(dataset) && !pendingMutation) {
        dataset = dataset.filter((item: any) => {
          if (!item || item[column] === undefined) return false;
          return String(item[column]).toLowerCase() === String(value).toLowerCase();
        });
      }
      return builder;
    },
    neq: (column: string, value: any) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.filter((item: any) => {
          if (!item || item[column] === undefined) return true;
          return String(item[column]).toLowerCase() !== String(value).toLowerCase();
        });
      }
      return builder;
    },
    in: (column: string, values: any[]) => {
      if (Array.isArray(dataset)) {
        const lowerVals = (values || []).map((v) => String(v).toLowerCase());
        dataset = dataset.filter((item: any) => {
          if (!item || item[column] === undefined) return false;
          return lowerVals.includes(String(item[column]).toLowerCase());
        });
      }
      return builder;
    },
    limit: (n: number) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.slice(0, n);
      }
      return builder;
    },
    order: (column: string, opts?: { ascending?: boolean }) => {
      if (Array.isArray(dataset)) {
        const asc = opts?.ascending !== false;
        dataset = [...dataset].sort((a: any, b: any) => {
          const valA = a[column];
          const valB = b[column];
          if (valA < valB) return asc ? -1 : 1;
          if (valA > valB) return asc ? 1 : -1;
          return 0;
        });
      }
      return builder;
    },
    range: (from: number, to: number) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.slice(from, to + 1);
      }
      return builder;
    },
    match: (obj: Record<string, any>) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.filter((item: any) => {
          return Object.entries(obj).every(
            ([k, v]) => String(item[k]).toLowerCase() === String(v).toLowerCase(),
          );
        });
      }
      return builder;
    },
    filter: () => builder,
    or: () => builder,
    and: () => builder,
    gte: (column: string, value: any) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.filter((item: any) => item && item[column] >= value);
      }
      return builder;
    },
    lte: (column: string, value: any) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.filter((item: any) => item && item[column] <= value);
      }
      return builder;
    },
    gt: (column: string, value: any) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.filter((item: any) => item && item[column] > value);
      }
      return builder;
    },
    lt: (column: string, value: any) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.filter((item: any) => item && item[column] < value);
      }
      return builder;
    },
    contains: (column: string, value: any) => {
      if (Array.isArray(dataset)) {
        dataset = dataset.filter((item: any) => {
          if (!item) return false;
          const field = item[column];
          if (Array.isArray(field)) {
            return field.includes(value);
          }
          return String(field).toLowerCase().includes(String(value).toLowerCase());
        });
      }
      return builder;
    },
    upsert: (payload: any) => {
      pendingMutation = { type: "upsert", payload };
      return builder;
    },
    insert: (payload: any) => {
      pendingMutation = { type: "insert", payload };
      return builder;
    },
    update: (payload: any) => {
      pendingMutation = { type: "update", payload };
      return builder;
    },
    delete: () => {
      pendingMutation = { type: "delete" };
      return builder;
    },
    maybeSingle: async () => {
      const result = await execute();
      const rows = Array.isArray(result.data) ? result.data : result.data ? [result.data] : [];
      return { data: rows[0] ?? null, error: result.error };
    },
    single: async () => {
      const result = await execute();
      const rows = Array.isArray(result.data) ? result.data : result.data ? [result.data] : [];
      return { data: rows[0] ?? null, error: result.error };
    },
    then: (resolve: any, reject?: any) => execute().then(resolve, reject),
  };
  return builder as any;
}

export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();

    // Real Auth/profile tables when keys are present. Catalog tables stay on
    // the local mock until this Supabase project is fully migrated.
    if (isSupabaseConfigured()) {
      const liveTables = new Set([
        "user_roles",
        "profiles",
        "vendors",
        "vendor_applications",
        "audit_logs",
        "site_settings",
        "orders",
        "order_items",
        // Commerce catalog — must hit real Supabase (mock .update() is not chainable)
        "products",
        "product_inventory",
        "product_reviews",
        "vouchers",
        "quotations",
        "quotation_items",
      ]);
      if (prop === "from") {
        return (table: string) => {
          if (liveTables.has(table)) {
            return (_supabase as any).from(table);
          }
          const tableData = getMockTableData(table, getActiveAuthUser());
          return createMockQueryBuilder(tableData, table);
        };
      }
      if (prop === "rpc") {
        return (fn: string, args?: Record<string, unknown>, options?: Record<string, unknown>) =>
          args === undefined
            ? (_supabase as any).rpc(fn, {}, options)
            : (_supabase as any).rpc(fn, args, options);
      }
      const value = Reflect.get(_supabase, prop, _supabase);
      if (typeof value === "function") return value.bind(_supabase);
      return value;
    }

    const configured = false;
    const activeUser = getActiveAuthUser();

    if (prop === "auth") {
      const originalAuth = _supabase.auth;
      const mockUser = activeUser
        ? {
            id: activeUser.id,
            aud: "authenticated",
            role: "authenticated",
            email: activeUser.email,
            email_confirmed_at: new Date().toISOString(),
            phone: "+92 332 3059259",
            confirmed_at: new Date().toISOString(),
            last_sign_in_at: new Date().toISOString(),
            app_metadata: {},
            user_metadata: {
              full_name: activeUser.full_name,
            },
            identities: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }
        : null;

      const mockSession = mockUser
        ? {
            access_token: "mock-token",
            token_type: "bearer",
            expires_in: 3600,
            refresh_token: "mock-refresh-token",
            user: mockUser,
            expires_at: Math.floor(Date.now() / 1000) + 3600,
          }
        : null;

      return {
        getSession: async () => {
          if (mockSession) return { data: { session: mockSession }, error: null };
          if (configured) {
            try {
              return await originalAuth.getSession();
            } catch {
              return { data: { session: null }, error: null };
            }
          }
          return { data: { session: null }, error: null };
        },
        getUser: async () => {
          if (mockUser) return { data: { user: mockUser }, error: null };
          if (configured) {
            try {
              return await originalAuth.getUser();
            } catch {
              return { data: { user: null }, error: null };
            }
          }
          return { data: { user: null }, error: null };
        },
        onAuthStateChange: (callback: any) => {
          if (mockSession) {
            callback("SIGNED_IN", mockSession);
          } else {
            callback("SIGNED_OUT", null);
          }

          const handler = () => {
            const updatedUser = getActiveAuthUser();
            if (updatedUser) {
              const updatedMockUser = {
                id: updatedUser.id,
                aud: "authenticated",
                role: "authenticated",
                email: updatedUser.email,
                email_confirmed_at: new Date().toISOString(),
                phone: "+92 332 3059259",
                user_metadata: { full_name: updatedUser.full_name },
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };
              callback("SIGNED_IN", {
                access_token: "mock-token",
                token_type: "bearer",
                expires_in: 3600,
                refresh_token: "mock-refresh-token",
                user: updatedMockUser,
                expires_at: Math.floor(Date.now() / 1000) + 3600,
              });
            } else {
              callback("SIGNED_OUT", null);
            }
          };

          if (isClient) window.addEventListener("nexus-auth-update", handler);

          let origSub: any = null;
          if (configured) {
            try {
              const { data } = originalAuth.onAuthStateChange(callback);
              origSub = data.subscription;
            } catch {
              // ignore
            }
          }

          return {
            data: {
              subscription: {
                unsubscribe() {
                  if (isClient) window.removeEventListener("nexus-auth-update", handler);
                  if (origSub) origSub.unsubscribe();
                },
              },
            },
          };
        },
        signInWithPassword: async ({ email, password }: { email: string; password?: string }) => {
          const em = (email || "").trim().toLowerCase();
          const pw = password || "";

          // When Supabase is properly configured, always authenticate for
          // real instead of using the local demo fallback — otherwise any
          // password would silently "work" for emails that happen to match
          // a demo account.
          if (configured) {
            try {
              const res = await originalAuth.signInWithPassword({ email: em, password: pw });
              if (res.error && res.error.message.toLowerCase().includes("failed to fetch")) {
                return {
                  data: { user: null, session: null },
                  error: new Error(
                    "Could not reach Supabase. Check your internet connection and Supabase project status.",
                  ),
                };
              }
              return res;
            } catch (err: any) {
              return {
                data: { user: null, session: null },
                error: new Error(err?.message || "Invalid login credentials"),
              };
            }
          }

          const accounts = getRegisteredAccounts();
          let found = accounts.find((a) => a.email.toLowerCase() === em);

          // If not found in accounts, dynamically register if local/demo mode
          if (!found) {
            let role = "user";
            if (
              em.includes("huzaifaqur") ||
              em.includes("super_admin") ||
              em.includes("superadmin")
            ) {
              role = "super_admin";
            } else if (em.includes("admin")) {
              role = "admin";
            } else if (em.includes("vendor")) {
              role = "vendor";
            }

            found = {
              id: "usr-" + Math.random().toString(36).substring(2, 9),
              email: em,
              password: pw,
              full_name: em.includes("huzaifaqur")
                ? "Muhammad Huzaifa (Super Admin)"
                : em.split("@")[0],
              role,
            };

            if (isClient) {
              const customStr = localStorage.getItem("nexus_registered_users");
              const registered = customStr ? JSON.parse(customStr) : [];
              registered.push(found);
              localStorage.setItem("nexus_registered_users", JSON.stringify(registered));
            }
          }

          // If found in local/demo accounts, perform local authentication
          if (found) {
            let userRole = found.role || "user";
            if (isClient) {
              const roleOverridesStr = localStorage.getItem("nexus_user_roles");
              if (roleOverridesStr) {
                try {
                  const overrides = JSON.parse(roleOverridesStr);
                  if (overrides[found.id]) userRole = overrides[found.id];
                  else if (found.email && overrides[found.email]) userRole = overrides[found.email];
                  else if (found.email && overrides[found.email.toLowerCase()]) {
                    userRole = overrides[found.email.toLowerCase()];
                  }
                } catch {
                  // ignore
                }
              }
            }

            // Update password in local account if given
            if (isClient && found.password !== pw) {
              found.password = pw;
            }

            const localUser = {
              id:
                found.id ||
                (userRole === "super_admin" || em.includes("huzaifaqur")
                  ? "usr-superadmin"
                  : "usr-" + Math.random().toString(36).substring(2, 9)),
              email: found.email,
              full_name: found.full_name || found.email.split("@")[0],
              role: userRole,
            };
            if (isClient) {
              localStorage.removeItem("nexus_demo_role");
              localStorage.setItem("nexus_local_user", JSON.stringify(localUser));
              window.dispatchEvent(new Event("nexus-auth-update"));
            }
            return {
              data: {
                user: localUser,
                session: {
                  access_token: "mock-token",
                  token_type: "bearer",
                  expires_in: 3600,
                  refresh_token: "mock-refresh-token",
                  user: localUser,
                  expires_at: Math.floor(Date.now() / 1000) + 3600,
                },
              },
              error: null,
            };
          }

          // Not in local accounts — try remote Supabase if configured
          if (configured) {
            try {
              const res = await originalAuth.signInWithPassword({ email: em, password: pw });
              if (res.error && res.error.message.toLowerCase().includes("failed to fetch")) {
                return {
                  data: { user: null, session: null },
                  error: new Error("Invalid login credentials"),
                };
              }
              return res;
            } catch (err: any) {
              return {
                data: { user: null, session: null },
                error: new Error(err?.message || "Invalid login credentials"),
              };
            }
          }

          return {
            data: { user: null, session: null },
            error: new Error("Invalid login credentials"),
          };
        },
        signUp: async ({ email, password, options }: any) => {
          const em = (email || "").trim().toLowerCase();
          const pw = password || "";
          const accounts = getRegisteredAccounts();
          const existing = accounts.find((a) => a.email.toLowerCase() === em);

          if (existing) {
            return {
              data: { user: null, session: null },
              error: new Error("User already registered"),
            };
          }

          // Try real Supabase if configured
          if (configured) {
            try {
              const res = await originalAuth.signUp({ email: em, password: pw, options });
              if (!res.error) return res;
              if (!res.error.message.toLowerCase().includes("failed to fetch")) {
                return res;
              }
            } catch {
              // fall through to local registration on network failure
            }
          }

          let role = "user";
          if (em.includes("super_admin") || em.includes("superadmin")) role = "super_admin";
          else if (em.includes("admin")) role = "admin";
          else if (em.includes("vendor")) role = "vendor";

          const newAccount = {
            id: "usr-" + Math.random().toString(36).substring(2, 9),
            email: em,
            password: pw,
            full_name: options?.data?.full_name || em.split("@")[0],
            role,
          };

          if (isClient) {
            const customStr = localStorage.getItem("nexus_registered_users");
            const registered = customStr ? JSON.parse(customStr) : [];
            registered.push(newAccount);
            localStorage.setItem("nexus_registered_users", JSON.stringify(registered));

            localStorage.removeItem("nexus_demo_role");
            localStorage.setItem("nexus_local_user", JSON.stringify(newAccount));
            window.dispatchEvent(new Event("nexus-auth-update"));
          }

          return {
            data: {
              user: newAccount,
              session: {
                access_token: "mock-token",
                token_type: "bearer",
                expires_in: 3600,
                refresh_token: "mock-refresh-token",
                user: newAccount,
                expires_at: Math.floor(Date.now() / 1000) + 3600,
              },
            },
            error: null,
          };
        },
        signOut: async () => {
          if (isClient) {
            localStorage.removeItem("nexus_demo_role");
            localStorage.removeItem("nexus_local_user");
            window.dispatchEvent(new Event("nexus-auth-update"));
          }
          try {
            if (configured) await originalAuth.signOut();
          } catch {
            // ignore
          }
          return { error: null };
        },
        signInWithOAuth: async ({ provider, options }: any) => {
          if (configured) {
            // Real Supabase project: let the real OAuth flow run and report
            // real errors (e.g. the Google provider not being enabled in the
            // Supabase dashboard, or the redirect URL not being whitelisted)
            // instead of masking them with a fake local session.
            try {
              return await originalAuth.signInWithOAuth({ provider, options });
            } catch (err: any) {
              return {
                data: { provider, url: "" },
                error: new Error(err?.message || "Failed to sign in with Google"),
              };
            }
          }
          if (isClient) {
            const googleUser = {
              id: "usr-google-" + Math.random().toString(36).substring(2, 9),
              email: "google_user@smartzone.pk",
              full_name: "Google User",
              role: "user",
            };
            localStorage.setItem("nexus_local_user", JSON.stringify(googleUser));
            window.dispatchEvent(new Event("nexus-auth-update"));

            const redirectTo = options?.redirectTo || window.location.origin + "/account";
            window.location.href = redirectTo;
          }
          return { data: { provider, url: "" }, error: null };
        },
        resetPasswordForEmail: async (email?: string) => {
          const em = (email || "").trim().toLowerCase();
          if (!em) {
            return { data: {}, error: new Error("Enter your email address") };
          }
          if (isClient) {
            sessionStorage.setItem("nexus_password_reset_email", em);
            localStorage.setItem("sz_password_recovery", String(Date.now()));
            const accounts = getRegisteredAccounts();
            let found = accounts.find((a) => a.email.toLowerCase() === em);
            if (!found) {
              found = {
                id: "usr-" + Math.random().toString(36).substring(2, 9),
                email: em,
                password: "",
                full_name: em.split("@")[0],
                role: "user",
              };
              const customStr = localStorage.getItem("nexus_registered_users");
              const registered = customStr ? JSON.parse(customStr) : [];
              registered.push(found);
              localStorage.setItem("nexus_registered_users", JSON.stringify(registered));
            }
            localStorage.setItem(
              "nexus_local_user",
              JSON.stringify({
                id: found.id,
                email: found.email,
                full_name: found.full_name,
                role: found.role || "user",
              }),
            );
            window.dispatchEvent(new Event("nexus-auth-update"));
          }
          return { data: {}, error: null };
        },
        updateUser: async (attributes: { password?: string; data?: Record<string, unknown> } = {}) => {
          const active = getActiveAuthUser();
          if (!active) {
            return { data: { user: null }, error: new Error("Auth session missing") };
          }
          if (attributes.password) {
            if (attributes.password.length < 6) {
              return {
                data: { user: null },
                error: new Error("Password should be at least 6 characters"),
              };
            }
            const customStr = localStorage.getItem("nexus_registered_users");
            const registered = customStr ? JSON.parse(customStr) : [];
            const idx = registered.findIndex(
              (a: { email?: string; id?: string }) =>
                a.email?.toLowerCase() === active.email.toLowerCase() || a.id === active.id,
            );
            if (idx >= 0) {
              registered[idx].password = attributes.password;
            } else {
              registered.push({
                id: active.id,
                email: active.email,
                password: attributes.password,
                full_name: active.full_name,
                role: active.role,
              });
            }
            localStorage.setItem("nexus_registered_users", JSON.stringify(registered));
            sessionStorage.removeItem("nexus_password_reset_email");
            localStorage.removeItem("sz_password_recovery");
          }
          if (attributes.data && isClient) {
            const next = {
              ...active,
              full_name: String(attributes.data.full_name ?? active.full_name),
            };
            localStorage.setItem("nexus_local_user", JSON.stringify(next));
            window.dispatchEvent(new Event("nexus-auth-update"));
          }
          return { data: { user: mockUser }, error: null };
        },
        verifyOtp: async () => ({
          data: { session: mockSession, user: mockUser },
          error: mockSession ? null : new Error("Invalid or expired token"),
        }),
        exchangeCodeForSession: async () => ({
          data: { session: mockSession, user: mockUser },
          error: mockSession ? null : new Error("Invalid or expired session"),
        }),
        setSession: async () => ({
          data: { session: mockSession, user: mockUser },
          error: mockSession ? null : new Error("Invalid or expired session"),
        }),
      };
    }

    if (prop === "from") {
      return (table: string) => {
        const tableData = getMockTableData(table, activeUser);
        return createMockQueryBuilder(tableData, table);
      };
    }

    if (prop === "rpc") {
      return async (fn: string, args?: Record<string, unknown>) => {
        if (fn === "staff_list_users") {
          const users = getAllMockUsers(activeUser);
          const emailAccess =
            isClient ? JSON.parse(localStorage.getItem("nexus_email_access") || "{}") : {};
          return {
            data: users.map((u) => ({
              user_id: u.id,
              email: u.email,
              full_name: u.full_name,
              phone: u.phone ?? null,
              role: u.role,
              created_at: new Date().toISOString(),
              is_disabled: false,
              can_send_customer_email:
                u.role === "super_admin" || Boolean(emailAccess[u.id]),
            })),
            error: null,
          };
        }

        if (fn === "staff_can_send_customer_email") {
          const localUser = getActiveAuthUser() || activeUser;
          if (!localUser) return { data: false, error: null };
          if (localUser.role === "super_admin") return { data: true, error: null };
          if (localUser.role !== "admin") return { data: false, error: null };
          const emailAccess =
            isClient ? JSON.parse(localStorage.getItem("nexus_email_access") || "{}") : {};
          return { data: Boolean(emailAccess[localUser.id]), error: null };
        }

        if (fn === "staff_set_email_access") {
          const targetId = String(args?._target_user_id ?? "");
          const enabled = Boolean(args?._enabled);
          if (!targetId) return { data: null, error: new Error("Missing account") };
          if (isClient) {
            const emailAccess = JSON.parse(localStorage.getItem("nexus_email_access") || "{}");
            emailAccess[targetId] = enabled;
            localStorage.setItem("nexus_email_access", JSON.stringify(emailAccess));
          }
          return {
            data: { ok: true, user_id: targetId, can_send_customer_email: enabled },
            error: null,
          };
        }

        if (fn === "admin_assign_role" || fn === "staff_assign_role_by_email") {
          const targetId = String(args?._target_user_id ?? "");
          const emailKey = String(args?._email ?? "").toLowerCase();
          const newRole = String(args?._new_role ?? "user");
          const users = getAllMockUsers(activeUser);
          const found =
            users.find((u) => u.id === targetId) ||
            users.find((u) => String(u.email || "").toLowerCase() === emailKey);
          if (!found) {
            return {
              data: null,
              error: new Error(
                fn === "staff_assign_role_by_email"
                  ? "No SmartZone account with that email. Ask them to sign up first."
                  : "Missing user",
              ),
            };
          }
          if (isClient) {
            const overrides = JSON.parse(localStorage.getItem("nexus_user_roles") || "{}");
            overrides[found.id] = newRole;
            if (found.email) overrides[found.email] = newRole;
            localStorage.setItem("nexus_user_roles", JSON.stringify(overrides));
            const localUser = getActiveAuthUser();
            if (localUser && (localUser.id === found.id || localUser.email === found.email)) {
              localStorage.setItem(
                "nexus_local_user",
                JSON.stringify({ ...localUser, role: newRole }),
              );
              window.dispatchEvent(new Event("nexus-auth-update"));
            }
          }
          return {
            data: { ok: true, user_id: found.id, new_role: newRole, old_role: found.role },
            error: null,
          };
        }

        if (fn === "bootstrap_super_admin") {
          const localUser = getActiveAuthUser();
          if (!localUser) {
            return { data: null, error: new Error("Sign in required") };
          }
          if (isClient) {
            const next = { ...localUser, role: "super_admin" };
            localStorage.setItem("nexus_local_user", JSON.stringify(next));
            localStorage.setItem("nexus_demo_role", "super_admin");
            const overrides = JSON.parse(localStorage.getItem("nexus_user_roles") || "{}");
            overrides[next.id] = "super_admin";
            if (next.email) overrides[next.email] = "super_admin";
            localStorage.setItem("nexus_user_roles", JSON.stringify(overrides));
            window.dispatchEvent(new Event("nexus-auth-update"));
          }
          return { data: { ok: true }, error: null };
        }

        return { data: null, error: null };
      };
    }

    return Reflect.get(_supabase || {}, prop, receiver);
  },
});
