# ecommerce_business

An e-commerce business website — a Vite + React + TypeScript app (package name `nexusiot`), with Supabase integration.

## What is in the repo

- `src/` — app source (`api/`, `components/`, `contexts/`, `hooks/`, `routes/`, `router.tsx`, `server.ts`)
- `server.js` — Node server entry point (`npm start` runs it)
- `workers/` — worker scripts
- `supabase/` — Supabase configuration, plus `supabase_rbac_schema.sql` (role-based access schema)
- `docs/` — project docs
- `CNAME`, `vite.config.ts`, `vercel.json`, `wrangler.jsonc`, `wrangler.inbox.jsonc` — hosting / Cloudflare configuration
- `.env.example` — example environment variables (copy to `.env` and fill in your own Supabase values; do not commit `.env`)

## How to run

```bash
npm install
npm run dev
```

Other scripts in `package.json`: `npm run build` (also generates the sitemap), `npm start` (Node server), `npm run preview`, `npm run deploy` (build + `wrangler deploy`), `npm run lint`.

Note: this repo shares the same package name and `src/` layout as `ecommerce_iot_website` and `IOT_website_Complete` — whether they are stages of one project or three separate ones was not verified from the file listings, so no claim is made here.
