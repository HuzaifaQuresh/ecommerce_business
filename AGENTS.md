# AGENTS.md — roles and hand-off protocol

| Agent | Role | Owns |
| --- | --- | --- |
| **Owner** (Muhammad Huzaifa) | Product decisions, approvals, runs DB migrations, approves deploys and merges to `main` | Final say |
| **ChatGPT** | Software architect, security auditor, code reviewer | Reviews in `docs/CODE_REVIEW.md`, audit sign-off in `docs/SECURITY_AUDIT.md`, plan changes in `docs/IMPLEMENTATION_PLAN.md` |
| **Claude** (Claude Code) | Implementation engineer | Code, migrations, tests, `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/TEST_REPORT.md` |

Shared source of truth: GitHub `HuzaifaQuresh/ecommerce_business`, branch
`feature/smartzone-improvements`. `main` = production; only the owner approves merges/deploys.

## Task lifecycle

```
Planned → In progress (Claude) → Ready for review (Claude) → Changes requested / Approved (ChatGPT)
        → Awaiting owner (migration run / deploy approval) → Done
```

1. **Pick up** — Claude takes the next task from `docs/TASKS.md` (lowest ID in the current phase whose
   dependencies are Done) and marks it *In progress*.
2. **Implement** — small, focused commits; message format `SEC-01: short summary`.
3. **Verify** — run the checks listed in the task; record results in `docs/TEST_REPORT.md`.
4. **Hand off** — Claude adds an entry to `docs/CODE_REVIEW.md` (task ID, commit range, changed files,
   what to review, known gaps), updates `docs/PROGRESS.md`, sets the task to *Ready for review*, pushes.
5. **Review** — ChatGPT reviews the commit range on GitHub and writes findings under that entry
   (blocking / non-blocking). Security tasks also get a status update in `docs/SECURITY_AUDIT.md`.
6. **Fix** — Claude addresses blocking findings in follow-up commits and replies under each finding.
7. **Release** — owner runs any migration from `supabase/migrations/` in the Supabase SQL editor and
   approves deploy/merge. Claude never deploys or merges to `main` on its own.

## Rules for both agents

- Do not rewrite another agent's section; append below it with date and author.
- Reference code as `path/to/file.ts:line`.
- Security findings use severities **Critical / High / Medium / Low** and IDs `SA-xx`.
- A task touching auth, payments, orders, inventory or RLS cannot be marked Done without ChatGPT
  approval in `docs/CODE_REVIEW.md`.
