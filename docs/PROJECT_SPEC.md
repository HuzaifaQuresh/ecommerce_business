# NexusIoT Platform — Requirements & Environment Specification

Stack: React 19 + Vite 7 + TanStack Router/Start + Tailwind 4 + Supabase

See `docs/ARCHITECTURE.md`, `docs/ROLES.md`, and `docs/SUPER_ADMIN.md` for full details.

## Environment variables

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key

# Required for server uploads (PCB Gerber/BOM on /quote, admin attachments)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

Get **service_role** from Supabase → **Project Settings → API**. Restart `npm run dev` after editing `.env`.

## Install & run

```bash
npm install
npm run dev
npm run build
```
