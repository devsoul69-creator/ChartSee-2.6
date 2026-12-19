# ChartSee — README

**Version:** v2.6 — Docs + Bat Refresh — 2026-12-12
**Source of Truth:** Live files on disk in `C:\ChartSee` + this file. Never trust chat copies.
**Status:** Old app retired. RW1 shell verified Step 8. Docs v2.6 refresh done. Launcher is v2.6.1 only. SeeLang Core v2.1 Spec Lock is next. No Lifecycle code until spec is locked.
**Vision:** Free public cross-platform trading platform. No paywall. No caps on indicators / charts / drawings / alerts. Powerful tools + SeeLang + auto-trade later.
**Stack:** Python FastAPI + MetaTrader 5 Bridge • Vanilla Canvas Frontend (ESM, no globals) • Tauri (later)
**Branches:** Working branch only. Never `main`. Main baseline: `fa33754`
**Dev Workflow:** `.bat` + browser only for testing. Installer only after full build.

---

## 0. Migration Status — Read This First

ChartSee is mid-migration from the old patched app to the RW1 rebuild. Both trees must not be mixed.

| | Old app — RETIRED | RW1 — CURRENT |
|---|---|---|
| Frontend entry | `frontend/Index.html` (56KB old, 8 script tags) — now `Index-backup-12-12-2026.html` on D: only | `frontend/Index.html` (5,038 bytes RW1) — root + importmap + boot only, no app logic |
| Frontend code | `frontend/js/01-08.js` — globals, monoliths | `frontend/src/` — ESM modules, pure, injected deps |
| Frontend style | `frontend/css/Style.css` — patched | Design tokens locked (Section 3), CSS file pending |
| Backend | `server/main.py` — ~75KB monolith | Not yet migrated — still `server/main.py` |
| Status | **Moved to backup. Not loaded. Do not run.** | **Verified Step 8. This is what loads.** |
| Backup | Manual backup on D: drive only | Same — no backup / dist / Docs / node_modules inside `C:\ChartSee` |

**Rule:** If a file is in `frontend/js/` or `phase3/`, it is history, not source. Do not patch it. Do not import it. RW1 files carry the marker `RW1-2026-12-12` in their header. On disk 2026-12-12 12:35, `frontend/js/` is EMPTY (0 files) — Step 8 delete is done, do not run delete again.

**Step 8 — Delete Smoke — VERIFIED 2026-12-12:**
`js/01-08.js` moved to backup, `frontend/js/` is EMPTY on disk, `Index.html` is 5,038 bytes RW1, RW1 shell still loads, XM 2 tabs, candles draw, XM <-> HFM switch works. Tree verified 2026-12-12 12:35.

---

## 1. Principles — Non-Negotiable

1. **Free & unlimited.** No primary symbol, timeframe, or indicator style. All symbols, all timeframes.
2. **Own style, no copy.** ChartSee has its own Design System. Do not copy layout / names / wording from any other charting platform in source or UI.
3. **SeeLang only.** Indicators / strategies are `.see` files only. No converter, no other scripting language names in source.
4. **Language, not template.** Base = language. New file starts blank. Basic indicators are optional deletable examples. Apex is one opinion, not the base.
5. **Engine stays neutral.** No OB / sweep / Plan / SMC dogma hardcoded in `seelang.py`. Freedom test: a non-SMC indicator must run with zero Apex code.
6. **Per-broker everything.** Tabs + Workspaces + favourites + symbols are per-broker, never global. Switching broker restores that broker's state.
7. **One locked fix per chat.** Root-cause before coding. No push to GitHub until local smoke passes. Working branch only, never `main`.
8. **MYT (UTC+8) everywhere.** Timestamps, sessions, scheduling.
9. **Demo vs Real protection.** Encrypted credentials is #1 requirement. Real account must be clearly marked, with extra confirm step.
10. **Dev workflow:** `.bat` + browser only for testing. Proper installer only after full build.
11. **No silent mixing.** RW1 modules never import old files. Old files never import RW1. One tree loads at a time.

---

## 2. What ChartSee Does — And What RW1 Does Today

### What works in RW1 right now (Step 8 verified)

- Shell loads: top bar (broker switch + symbol label), tab bar, canvas, bottom bar (status + live). Entry is `Index.html` 5,038 bytes RW1. `frontend/js/` is empty — do not look for `js/01-08.js`.
- Per-broker tabs: XM defaults to XAUUSD M15 + EURUSD H1, HFM defaults to GOLD# M15 + #BTCUSD H1. Open / switch / close / duplicate tab. New tab starts 0-clean.
- Candles draw from backend via `src/api/` + `src/data/`. Tick upsert updates the forming bar. No full reload on tick.
- Broker switch reloads that broker's tabs + candles. XM <-> HFM swap restores correct state.
- Axis resizers + axis zoom (Section 4) — drag + double-click reset, per tab per broker.
- Drawings model (Section 5) — pure model, hit-test, pick, move, duplicate. Painting via `src/chart/drawings.js`.
- Crosshair — shows price / time at cursor, hides on leave.
- Persistence — store saves to injected storage, restores on reload. Storage is injected, never read directly from globals.
- Destroy — `initApp().destroy()` unsubscribes, disconnects live, removes shell. Safe to call twice.

### Not yet in RW1 (still to build, do not claim as done)

- Panels: Watchlist, SeeLang, Indicators, Account, Settings — `frontend/src/panels/` does not exist yet.
- Command Palette Ctrl+K — not wired in RW1 shell yet.
- Context menus (chart + drawing right-click) — spec locked (Section 5), implementation pending.
- Replay — not wired in RW1 shell yet.
- Multi-chart layouts, alerts engine, backtest engine — roadmap Phase 3 / 5 / 6, not started.
- Backend split — `server/main.py` still monolith. RW1 frontend talks to the old backend API as-is.

### Legacy baseline (old app, archived)

P8.3 PASS on the old app (Ctrl+K, symbol button, Workspaces search, Clear, XM <-> HFM swap). SeeLang Batch 1 G0-G5 PASS, Batch 2 PASS, FVG v1.1, Align v1.2-v1.5, disappearing / black-chart v1.6, hardcoded removal v1.7, Apex Core 11 PASS, QML/QMC 11 PASS, Engine V2 `use` / modules 18 PASS. Library showed SMC Apex as 7th entry, Attached 1, one panel verified. These results are history — they prove the old app worked, they do not prove RW1. RW1 has its own smoke (Section 10).

---

## 3. Design — ChartSee Own Style

- **Chart is hero.** Default: chart full width, no right panel open.
- **One panel at a time** on the right — Watchlist OR SeeLang OR Account. Tabs inside panel, not 3 panels stacked. (Panel system pending in RW1.)
- **Command first.** Ctrl+K is primary navigation — symbol, timeframe, indicator, workspace. Top bar stays slim, not crowded. (Ctrl+K pending in RW1.)
- **Floating, not docked.** Panels float with soft shadow + 12px radius, not hard docked boxes.
- **Order panel hidden by default**, shown only on click.
- **No scrollbar on Replay.** Clean GUI, readable at human size.
- **Left rail:** `#left` stays hidden by default. Floating card + Indicators dialog covers attach/detach + drawings.
- **Account:** No red-box Account card. Account info only under Settings + bottom bar + Account panel. Account switcher = modern card with Balance / Equity / Margin / Free Margin + LIVE/DEMO badge, NOT old blue dropdown.

### Design Tokens — Locked

| Token | Value |
|---|---|
| Chart bg | `#0B0E11` |
| Panel bg | `#12161C` |
| Card bg | `#1A1F27` |
| Text primary | `#E6E9EF` |
| Text secondary | `#8A93A6` |
| Accent BUY / primary | `#2BD598` |
| Accent SELL / danger | `#F6465D` |
| Font | Inter, 13px base, 12px secondary. No 10px tiny text. |
| Radius | 12px cards, 8px buttons |
| Spacing | 8pt grid |
| Themes | Dark (default), Light, System |

**Rule:** If a new UI does not use these tokens, it does not ship.

---

## 4. Axis Resizers — Implemented in RW1 (P-AXIS-01 + P-AXIS-02)

Previously: `chartWidth = total - 72px fixed`, `chartHeight = total - 28px fixed`. No drag possible. That is gone in RW1.

| Resizer | Drag | Default | Min / Max | Reset |
|---|---|---|---|---|
| Price bar width | Left / Right on divider | 72px | 56px / 180px | Double-click divider = 72px |
| Time bar height | Up / Down on divider | 28px | 20px / 56px | Double-click divider = 28px |
| Price axis zoom | Drag inside price axis body (up / down) | Zoom 1, auto-center | Clamped | Double-click price body = reset scale |
| Time axis zoom | Drag inside time axis body (left / right) | Full view | Min span 20 bars | Double-click time body = reset view |

**Rules:**
- Hit zone 8px (4px chart + 4px axis). Cursor: `ew-resize` on price divider, `ns-resize` on time divider.
- Divider drag changes panel size only. Body drag changes zoom only. Never mix the two.
- Per tab, per broker. Saved in Workspace, restored on broker switch.
- Live redraw while dragging. Candles, SeeLang boxes/lines, drawings stay anchored to price/time, not pixels.
- Touch + mouse supported. Works on Windows / macOS / mobile web.
- Implementation: `src/chart/chart.js` (`classifyPointerZone`, `applyAxisDrag`, `applyAxisDoubleClick`) + `src/chart/geometry.js` + `src/chart/scale.js`. Verified Step 7: divider drag grows panel without touching zoom, body drag zooms, both double-click resets pass.

---

## 5. Drawings + Context Menus

### Drawings — Model done in RW1 (Step 6 + Patch-6A)

- Owner: `src/chart/drawings.js`. Pure except canvas painting. Never reads/writes storage, DOM, network, or global state. Never touches scale. Never mutates inputs.
- Time is source of truth: points are `{ t, p }` (epoch seconds, price). Bar index `{ i }` is derived via `coords.js` and is never persisted.
- Legacy shapes (`i1/p1`, `idx/price`, `x/y` points) are migrated by `migrateDrawings()`, never by mutating the caller.
- Types: trend, ray, extline, info, angle, hline, hray, vline, crossline, rect, rotatedRect, circle, ellipse, triangleShape, trianglePat, fib, fibExt, fibChannel, and the rest from the old app — same coverage, new model.
- Patch-6A (locked): `addDrawing` dedupes by `id` (same id replaces in place, never appends a second copy). `moveDrawing` accepts `dt` in seconds (`t += dt + di * tf`). `duplicateDrawing` passes `dt` through — `dt` alone means `di 0`, no +5-bar surprise. Default duplicate still +5 bars.
- Geometry blocker fix (Step 7): `Number(null)` is `0`, so a null `priceCenter` was read as price `0` and centred the range on `0`. Fixed in `src/chart/geometry.js` — null/undefined = auto-center.

### Context Menus — Spec locked, implementation pending in RW1

SIMPLE + OWN STYLE: Max 7 items per menu. No nesting. If it needs a submenu, it goes in the Settings dialog, not the right-click menu. Esc or click outside closes. Long-press on touch opens same menu. Uses ChartSee tokens, not browser default.

**Chart right-click (empty chart) — 7 items, flat:**
1. Header: Price + Time at click
2. Add Alert at Price
3. Add to Watchlist
4. Paste Drawing (Ctrl+V)
5. Reset View (Alt+R)
6. Chart Settings
7. Remove All Indicators (red)

**Drawing right-click (drawing selected) — 7 items, flat:**
1. Header: Drawing name
2. Add Alert on Drawing (Alt+A)
3. Duplicate
4. Copy (Ctrl+C)
5. Lock / Unlock
6. Hide
7. Settings… / Delete (Delete in red at bottom)

Floating toolbar when drawing selected: Colour + Width + Style + Lock + Delete only, 5 icons max.

**Two Settings are DIFFERENT and must never be mixed:**
- **Drawing Settings = Tool Settings** for that one drawing only. Dialog title = tool name, e.g. Horizontal Line. 4 tabs only: Style / Text / Coordinates / Visibility. Style = Line colour + width + style + Price label. Text = Colour + size + Bold / Italic + Add text + alignment. Coordinates = #1 (price) editable. Visibility = Ticks, Seconds 1-59, Minutes 1-59, Hours 1-24, Days 1-366, Weeks 1-52, Months 1-12, Ranges. Bottom: Template + Cancel + Ok. Affects ONLY that drawing.
- **Chart Settings = Chart Settings** for the whole chart. Dialog title = Settings. Left nav: Symbol / Status line / Scales and lines / Canvas / Trading / Alerts / Events. Right pane shows options for selected section. Example Events: Ideas, Session breaks, Economic events + Only future events, Events breaks, Latest news, News notification. Bottom: Template + Cancel + Ok. Affects WHOLE chart, not one drawing.

---

## 6. Architecture

### 6.1 Frontend — RW1 `frontend/src/` (current)

```
frontend/
  Index.html            # root + importmap (?v=RW1-2026-12-12) + boot only — calls initApp(), no app logic
  src/
    shell/              # shell.js (DOM only) + init.js (ONLY place that wires modules)
    chart/              # canvas engine only: geometry, scale, coords, render, crosshair, drawings, chart
    state/              # store.js (ONE store) + persist.js + broker.js (per-broker tabs/state)
    tabs/               # tabs.js (tab ops) + workspaces.js
    api/                # api.js — all REST / WS calls in one place
    data/               # data.js (candle load) + live.js (tick / WS)
    utils/              # dom.js, format.js, log.js, time.js (MYT)
```

**Module rules (RW1, enforced by construction):**
- Chart never talks to MT5 directly. Panel never talks to SeeLang engine directly.
- Shell never reads storage, never calls fetch, never imports api/data/live. Callbacks are injected by init.
- Every module is pure or injected: no globals, no direct `localStorage` / `fetch` / `window` inside modules. External resources are injected by init.
- Nothing runs on import. `initApp()` runs. `destroy()` undoes it.
- Canonical files only. Delete `*_1.js` / `*_2.js` sync duplicates — they are not source.

**Old -> New mapping (so nothing gets lost):**

Canonical `src/` count is 21 files: `api/` 1 + `chart/` 7 + `data/` 2 + `shell/` 2 + `state/` 3 + `tabs/` 2 + `utils/` 4. `drawings - Copy.js` / `geometry - Copy.js` are duplicates, not source — delete only the Copy after diff.

| Old file (retired) | RW1 replacement |
|---|---|
| `js/01-Api.js` | `src/api/api.js` |
| `js/02-Live.js` | `src/data/live.js` + `src/data/data.js` |
| `js/03-Tabs.js` | `src/tabs/tabs.js` + `src/state/broker.js` + `src/tabs/workspaces.js` |
| `js/04-Core.js` | `src/chart/*` + `src/state/store.js` + `src/state/persist.js` |
| `js/05-Data.js` | `src/data/data.js` |
| `js/06-Drawings.js` | `src/chart/drawings.js` (Step 6 + Patch-6A) |
| `js/07-Toolbar.js` | Pending — panels + shell toolbar, not yet migrated |
| `js/08-Init.js` | `src/shell/init.js` + `src/shell/shell.js` (Step 7) |
| `Index.html` (56KB) | `frontend/index.html` — shell only |
| `css/Style.css` | Pending — tokens locked, CSS file not yet in RW1 |

### 6.2 Backend — `server/` (not yet migrated)

```
server/
  main.py               # ~75KB monolith TODAY — split is Phase 1, not started
  config.py
  api/                  # TARGET: accounts.py, candles.py, seelang.py (API only), orders.py, health.py
  core/                 # TARGET: seelang.py (neutral engine), mt5.py, symbols.py (XAUUSD <-> GOLD#)
  seelang_lib/          # .see files ONLY here. No .see in server root or frontend.
  db/
  adapters/
```

**Target for `main.py`:** ~80 lines: create app + include routers only. Do not start the backend split until RW1 frontend smoke stays green.

### 6.3 Target Root — Keep Clean

```
C:\ChartSee\
  ChartSee-README.md
  ROADMAP.md
  PRODUCT.md / ARCHITECTURE.md / DESIGN.md (Phase 0 docs, if kept)
  Requirements.txt
  ChartSee-Dev-Start-v2.6.1.bat  # ONLY launcher. v2.5 / v2.6 / v8-1 are archived to D: — never keep two launchers in root
  frontend/  server/  mq5/  src-tauri/
  ChartSee-TREE-Clean.txt  # clean tree for new chats — never paste raw dir /s (16k lines)
  (no backup, no dist, no Docs, no node_modules, no FIX / zip at root, no versioned README/ROADMAP copies)
```

---

## 7. SeeLang — Language, Not Template

**Status:** Core v2.1 Spec Lock is NEXT. No Lifecycle code until spec is locked. The spec file is the gate.

- Header: `# @seelang=2.1` (v2.1 locks the header — v2 header `# @seelang=2` is superseded, do not mix them).
- Hybrid execution. Built-in `_ema()` must be used — users cannot write `my_ema()` from scratch. No backwards compat for v1/v2/v3 — build true V1 engine, not yet released.
- Architecture: One logical indicator = one entry + modules via `use`. Modules are NOT separate indicators. User may fork / swap one module. Split: 80% tweak inputs, 15% fork / swap module, 5% write from scratch.
- Budgets as inputs: `maxBars`, `maxBoxes`, `maxLines`, `maxLabels`, `maxTFs`.
- Core covers: series, timeframe contract, drawing + lifecycle, stdlib, sandbox + source map.
- Conformance: one small `.see` per primitive for S&R, oscillator, dashboard, multi-TF must PASS. Apex must still attach as 1, 1 panel.
- Stage 3 Lifecycle as module inside Apex, not separate attach.
- `.see` files live ONLY in `server/seelang_lib/`. No `.see` in server root or frontend. No indicators hardcoded in `seelang.py`.

What v2.1 must freeze (checklist — confirm, do not re-decide mid-implementation): header + version, `.see` format + metadata + `use`, keywords / types / operators, builtins list with exact signatures, execution model (per-bar vs per-tick, state, history), Lifecycle hook names / order / what each can and cannot do (definition only), indicator API (inputs, plot, overlay, attach/detach), error + validation model, determinism + limits, integration (attach to tab, per-broker, persistence).

---

## 8. Roadmap Summary — CURRENT Roadmap Only

| Phase | Focus | Status 2026-12-12 |
|---|---|---|
| Phase 0 — Plan Lock | PRODUCT + ARCHITECTURE + DESIGN + ROADMAP + README locked | Done, this update is the v2.6 Docs + Bat refresh |
| Phase 1 — Foundation | Split `main.py` + RW1 `state/` + `api/` | Frontend part done (RW1 Steps 1-8). Backend split not started |
| Phase 2 — Shell Revamp | Slim top/bottom bar, one-panel system, Account card, Ctrl+K | Shell skeleton done (Step 7). Panels + Ctrl+K pending |
| Phase 3 — Chart Engine | Canvas + Axis + Drawings + Context Menus + Replay | Geometry / scale / drawings / axis / crosshair done. Context menus, replay, multi-chart pending |
| Phase 4 — SeeLang v2.1 | Spec Lock + engine upgrade + conformance | NEXT — spec lock first, no Lifecycle code until locked |
| Phase 5 — Apps on SeeLang | Apex + S&R / CRT / TBS / Swing / Coil / Oscillators / Dashboard | Not started |
| Phase 6 — Trading + EA | Order panel + risk + paper trading + backtest + auto-trade | Not started |
| Phase 7 — Cross-Platform | Tauri installer Windows / macOS / iOS / Android + open-source | Not started |

Full phase detail, exit criteria, and per-phase checklists live in `ROADMAP.md`. This README is the summary — if they disagree, `ROADMAP.md` + live files win.

---

## 9. Features Added to CURRENT Roadmap — Must-Have Only

These are part of the CURRENT roadmap (Phase 0-7). Built inside Phase 2-6, not after.

- **Alerts Engine** — price, indicator (SeeLang), time, session. Sound + push + history. (Phase 5)
- **Backtest Engine** — win rate, RR, max drawdown, equity curve, per-symbol / per-TF. (Phase 6)
- **Drawing Templates + Undo/Redo** — save sets, Ctrl+Z / Ctrl+Y. (Phase 3)
- **Multi-Chart Layouts** — 1 / 2 / 4 charts, linked symbol / crosshair / TF. (Phase 3)
- **Keyboard Shortcuts + Command Palette** — full map + custom shortcuts. (Phase 2)
- **Screenshot / Export** — one-click snapshot, CSV for candles / trades / backtest. (Phase 3)
- **Offline Cache + Reconnect** — MT5 disconnect handling, cached candles. (Phase 1-2)
- **Error / Log UX** — LOG only in bottom bar, full log on click. (Phase 2)
- **Onboarding / Empty State** — blank chart + Add Symbol + Try Example (deletable). (Phase 2)
- **Versioning for .see** — version, changelog, rollback. (Phase 4-5)
- **Context Menus** — Chart + Drawing Right-Click, ChartSee SIMPLE (Section 5). (Phase 3)

**Scope rule:** If it is not in Phase 0-7 + this Must-Have list, it is NOT built now. No scope creep.

---

## 10. FUTURE Roadmap — After CURRENT Roadmap Completes

Do NOT build any item below until Phase 0-7 + Must-Have are PASS + smoke green. Future items are parked here so we do not lose the ideas, and so a new chat does not get distracted.

**Future — Should-Have (Phase 8+)**
Watchlist Groups + Screener. Economic Calendar + News Panel. Sessions / Killzones Overlay. Risk Calculator in Order Ticket. Community Library. Cloud Sync (Optional). Mobile Gestures. Accessibility.

**Future — Later / Nice-to-Have (Phase 9+)**
Depth / DOM + Time & Sales. Multi-Monitor / Pop-out Charts. AI Assistant in Chart. Themes Marketplace.

How Future starts: Only after Current Roadmap is complete, open a new planning chat, pick ONE Future item, move it into Current, and lock it. Never pull Future items forward mid-phase.

---

## 11. Getting Started (Dev Only)

**RW1 (current):**
1. Keep live files in `C:\ChartSee`. Manual backup stays on D: drive only.
2. Run ONLY `ChartSee-Dev-Start-v2.6.1.bat` — it starts backend + opens UI. Do NOT use v2.5 / v2.6 / v8-1 — they are archived to D:. If testing shell only without backend, open the harness — no backend needed.
3. Open `http://127.0.0.1:8000/` (backend serves frontend). Hard-refresh. Do NOT open harness as the live app — harness is interim loader only. Do NOT open backup Index files (`Index-backup-*.html`, `index-v41*`, `Index-v42*`) — retired.
4. Run RW1 smoke (Section 12). Current `frontend/Index.html` IS RW1 (5,038 bytes) — do not confuse it with the old 56KB backup.

**Old app:** Do not run. Files are in backup. If you need an old behaviour, read the backup file, then implement it in RW1 — never patch the old file.

**For a new chat:** Upload ONLY the live files for the locked phase + the locked spec. Root-cause before coding. One locked fix per chat.

---

## 12. Smoke Test — RW1 (Must Stay Green Every Phase)

**RW1-today smoke — must pass NOW (run every phase):**
- [ ] Shell loads: top bar, tab bar, canvas, bottom bar
- [ ] XM defaults: XAUUSD M15 + EURUSD H1. HFM defaults: GOLD# M15 + #BTCUSD H1
- [ ] Candles draw, tick upserts forming bar, no full reload on tick
- [ ] XM <-> HFM swap restores correct tabs + candles
- [ ] Open / switch / close / duplicate tab works. New tab starts 0-clean
- [ ] Axis: divider drag grows panel without touching zoom. Body drag zooms. Both double-click resets pass
- [ ] Drawing pick selects. Drawing move / duplicate follows Patch-6A (`dt` in seconds)
- [ ] Crosshair shows on move, hides on leave
- [ ] Persist + reload restores tabs

**Full smoke — test ONLY when those features land, do NOT fail RW1-today for them:**
- [ ] Demo badge always visible. Real account shows extra confirm. (When Account panel lands)
- [ ] No scrollbar on Replay. No panel covers half chart. (When Replay / panels land)

Legacy P8.3 smoke (old app) is archived in Section 2 and is NOT run against RW1. Do not mix the two checklists.

---

## 13. New-Chat Prompt — Copy-Paste

> Working on ChartSee revamp. ROADMAP.md + README are locked (v2.6 Docs + Bat Refresh, 2026-12-12). RW1 `frontend/src/` (21 files) is source of truth. `frontend/js/` is EMPTY, `Index.html` is 5,038 bytes RW1. Launcher is `ChartSee-Dev-Start-v2.6.1.bat` only. Start Phase [X]: [Phase Name]. Live files on disk are ground truth. Root-cause before coding. One locked fix only. Keep RW1-today smoke green. Do not mention any other platform / language in source. SeeLang only, `.see` in `server/seelang_lib/` only. MYT everywhere. Per-broker tabs / workspaces separate. Do NOT build Future Roadmap items. No Lifecycle code until SeeLang Core v2.1 spec is locked.

---

*End of README — ChartSee v2.6 Docs + Bat Refresh — 2026-12-12*
