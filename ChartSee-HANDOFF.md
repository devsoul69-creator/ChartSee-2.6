# ChartSee — HANDOFF — Living doc, update after EVERY BUILD fix
# This is the ONLY shared memory between BUILD and BRAIN. They share zero memory otherwise.
# BUILD writes the "what changed" block. BRAIN updates this file. User uploads this file to BUILD at the start of every fix.

**Docs:** README v2.6 + ROADMAP v2.6 + Bat v2.6.1 (+ bat fixes in Prompts file, v2.6.2 pending)
**RW1:** `frontend/src/` 21 files, `frontend/js/` EMPTY, `frontend/Index.html` 5,038 bytes RW1, importmap `?v=RW1-2026-12-12`
**Backend:** `server/main.py` monolith, token UNSET in BOTH places OR set in BOTH `.env` + Settings > Gateway
**Last verified smoke:** [date + time + result — e.g. 2026-12-12 Step 8 PASS: XM 2 tabs, candles draw, XM<->HFM works]

## Current fix (one at a time)
- **Locked fix:** [e.g. Panels / Ctrl+K / SeeLang Spec Lock]
- **Owner:** [BUILD / BRAIN]
- **Status:** [Not started / In BUILD / In BRAIN review / PASS / Blocked]
- **Files BUILD must use:** [list live files]
- **Smoke that proves it:** [RW1-today items]

## Last BUILD output (paste BUILD's "what changed" block here, verbatim)
- Files changed (file + line):
- Why it fixes root cause:
- How to verify (bat + URL + clicks):
- RW1-today smoke result:
- Found, not fixed (BUILD saw but did not fix):

## BRAIN review
- Does it fix root cause? [Yes / No + why]
- Does it break per-broker / smoke? [Yes / No]
- Scope creep? [Yes / No]
- Doc drift flagged? [file + line to fix in next fix]

## Next fix (BRAIN picks ONE)
- Next locked fix:
- Files BUILD will need:
- Smoke that proves it:

## Do NOT build (Future, parked)
- Phase 8+ / Phase 9+ items — see ROADMAP Section 7. Never pull forward mid-phase.

## Dead / Do NOT recreate
- `__init__.py` in `server/` — do not create
- `mt5_worker.py` / `worker_adapter.py` — dead, do not wire
- `server/db/store.py` — use on-disk file only, do not recreate from memory
- `frontend/js/01-08.js` — retired, do not run, do not patch
