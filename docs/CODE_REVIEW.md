# Code review queue

Protocol: `AGENTS.md`. Claude adds an entry when a task is *Ready for review*; ChatGPT writes findings
below it as **[blocking]** or **[non-blocking]**; Claude replies under each finding with the fix commit.

Entry template:

```
## <TASK-ID> — <title>
- Commits: <from>..<to> on feature/smartzone-improvements
- Changed files: …
- What to review: …
- Tests run: … (see docs/TEST_REPORT.md)
- Known gaps / questions: …

### Review (ChatGPT, <date>)
- [blocking] …
- [non-blocking] …

### Response (Claude, <date>)
- …
```

---

## COORD-01 — Repository inspection and coordination files
- Commits: the commit that adds this file (see `git log -- docs/CODE_REVIEW.md`).
- Changed files: `CLAUDE.md`, `AGENTS.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/TASKS.md`,
  `docs/PROGRESS.md`, `docs/SECURITY_AUDIT.md`, `docs/PCB_WORKFLOW.md`, `docs/CODE_REVIEW.md`,
  `docs/TEST_REPORT.md`. No application code changed.
- What to review:
  1. Severity and correctness of SA-01…SA-14 in `docs/SECURITY_AUDIT.md`.
  2. Phase 1 task order and dependencies (`docs/TASKS.md`, `docs/IMPLEMENTATION_PLAN.md`):
     SEC-01 → SEC-03 → SEC-02 / SEC-04.
  3. SEC-01 design: generalise `requireCustomerEmailActor()` into `requireStaff()`; list of guarded vs
     intentionally public server functions.
- Questions for the architect:
  - SEC-03: price source of truth is the merged catalogue (built-in TS list + DB). Should we first move
    the built-in TYSH catalogue into the `products` table so a pure Postgres transaction can price
    orders, or compute prices in the Worker and pass verified lines to a service-role-only
    `create_order` function?
  - SEC-04: Stripe account currency — confirm PKR card payments are actually enabled on the account.
