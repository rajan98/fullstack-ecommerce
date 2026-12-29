---
name: implement-phase
description: "Workflow for implementing a ShopNest phase from docs/phases/. Use when: starting, continuing, or finishing a phase; asked to 'implement phase NN'; resuming partially done work; verifying a phase is complete and updating AGENTS.md, specs.md and phase status."
---

# Implement a Phase

## 1. Load minimal context (in this order, stop when enough)
1. `AGENTS.md` (always).
2. `docs/phases/README.md` → confirm dependencies are `done`. If not, stop and tell the user.
3. The phase file `docs/phases/phase-NN-*.md` (read fully, incl. **Implementation notes** of previous phases it depends on if relevant).
4. Only the `specs.md` sections listed in the phase header (search `## §N`).
5. Skills listed in the phase header, when you reach a task that needs them.

Do **not** read the whole repo. Use search for specific symbols.

## 2. Start
- Set the phase status to `in-progress` in `docs/phases/README.md` and in the phase file header.
- Create a todo list from the phase tasks (`NN.1`, `NN.2`, …).

## 3. Implement task by task
- Follow AGENTS.md §5 Golden Rules. Most important: config not hardcoded, vendor SDKs only in adapters, mutations via `defineAction`, money in minor units, storage keys not URLs, RLS on tables.
- Prefer the simplest solution that satisfies the acceptance criteria. No extra abstractions or dependencies beyond the phase file.
- For library APIs that may differ by version (Next.js caching, middleware vs proxy, Better Auth, Stripe), check the installed version's docs instead of guessing.
- After each task: `pnpm lint && pnpm typecheck && pnpm test`. Fix before moving on.
- Write tests listed in the phase's **Tests** section alongside the code.

## 4. When you must deviate
- Allowed if the plan is wrong or a library forces it. Choose the simplest fix.
- Record it: phase file **Implementation notes** (what/why) + `specs.md` §17 Decision Log row + update the affected spec section.

## 5. Finish (definition of done)
1. `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.
2. Tick every acceptance criterion in the phase file (leave unchecked + note if truly blocked).
3. Fill **Implementation notes**: deviations, gotchas, follow-ups for later phases (keep bullets short).
4. `docs/phases/README.md`: status → `done`.
5. `AGENTS.md`: §2 status (current/last/next), §3 new commands, §4/§6 new locations, §9 one changelog line (keep last 15).
6. `specs.md`: sections touched by the phase reflect reality.
7. If you created a reusable pattern, update the matching skill in `.github/skills/`.
8. Summarize to the user: what was built, deviations, anything they must do manually (env vars, dashboard settings).

## Resuming a partially done phase
Read the phase file's ticked criteria and Implementation notes, run the quality commands, then continue with the first unfinished task.
