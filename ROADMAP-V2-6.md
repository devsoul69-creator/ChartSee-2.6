# ChartSee — ROADMAP

**Version:** v2.6 — Docs + Bat Refresh — 2026-12-12
**Source of Truth:** Live files on disk in `C:\ChartSee` + `ChartSee-README.md` — never trust chat copies.
**Status:** Old app retired. RW1 Steps 1-8 PASS, Step 8 delete smoke VERIFIED, `frontend/js/` EMPTY, `Index.html` 5,038 bytes RW1. Docs v2.6 refresh done. Launcher is v2.6.1 only. SeeLang Core v2.1 Spec Lock is next. No Lifecycle code until spec is locked.
**Vision:** Free public cross-platform trading platform. No paywall. No caps on indicators / charts / drawings / alerts. Powerful tools + SeeLang + auto-trade later.

---

## 1. Principles — Non-Negotiable

1. **Free & unlimited.** No primary symbol, timeframe, or indicator style. All symbols, all timeframes.
2. **Own style, no copy.** ChartSee has its own Design System. Do not copy layout / names / wording from any other charting platform in source or UI.
3. **SeeLang only.** Indicators / strategies are `.see` files only. No converter, no other scripting language names in source.
4. **Language, not template.** Base = language. New file starts blank. Basic indicators are optional deletable examples. Apex is one opinion, not the base.
5. **Engine stays neutral.** No OB / sweep / Plan / SMC dogma hardcoded in `seelang.py`. Freedom test: a non-SMC indicator must run with zero Apex code.
6. **Per-broker everything.** Tabs + Workspaces + favourites + symbols are per-broker, never global. Switching broker restores that broker's state.
7. **One locked fix per chat.** Root-cause before coding. No push to GitHub until local smoke passes. Working branch only, never `main`. Main baseline: `fa33754`.
8. **MYT (UTC+8) everywhere.** Timestamps, sessions, scheduling.
9. **Demo vs Real protection.** Encrypted credentials is #1 requirement. Real account must be clearly marked, with extra confirm step.
10. **Dev workflow:** `.bat` + browser only for testing. Proper installer only after full build.
11. **No silent mixing.** RW1 modules never import old files. Old files never import RW1. One tree loads at a time.

---

## 2. Where We Are — Current Baseline (RW1 Step 8 VERIFIED)

### RW1 — Current (this is what loads)

- **Step 8 Delete Smoke VERIFIED 2026-12-12:** `js/01-08.js` moved to backup, RW1 shell still loads, XM 2 tabs, candles draw, XM <-> HFM switch works.
- **Step 7 Shell + Init PASS:** `src/shell/shell.js` (DOM only) + `src/shell/init.js` (only wiring point). Node test 51/51 with fake DOM / API / storage. Real-DOM harness passes divider drag.
- **Step 6 Drawings PASS + Patch-6A:** Pure drawing model, `{t,p}` source of truth, dedupe by `id`, `dt` in seconds, duplicate `dt` pass-through. Geometry null-center blocker fix included.
- **Chart engine core PASS:** `geometry.js` + `scale.js` + `coords.js` + `render.js` + `crosshair.js` + `chart.js`. Axis resizers + axis zoom implemented, not just specced.
- **State / Tabs / Data PASS:** `store.js` + `persist.js` + `broker.js` + `tabs.js` + `workspaces.js` + `api.js` + `data.js` + `live.js`. Per-broker tabs, tick upsert, persist/restore.
- **Shell skeleton:** Top bar (broker switch + symbol), tab bar (all tabs incl. New Tab page + plus), canvas, bottom bar (status + live). No panels yet, no Ctrl+K yet, no replay yet.
- **File hygiene:** RW1 files carry `RW1-2026-12-12` header. Canonical files only — delete `*_1.js` / `*_2.js` sync duplicates.

### Old app — Archived (do not run, do not patch)

- **P8.3 PASS (old app):** Ctrl+K chart + Workspaces, symbol button, Workspaces search, Clear, XM <-> HFM swap stay green — on the old tree only.
- **SeeLang (old engine):** Batch 1 G0-G5 PASS, Batch 2 SMC_BOS_Sweep PASS, FVG v1.1 + draw order + console v1.1, Align v1.2-v1.5, disappearing / black-chart v1.6, hardcoded removal v1.7, SMC Apex Core 11 PASS, QML/QMC 11 PASS, Engine V2 `use` / modules 18 PASS.
- **Library (old app):** `seelang-list` showed SMC Apex as 7th entry. Attached 1, one panel verified.
- **Cleanup:** Working folder clean. Manual backup sits on D: drive only. No backup / dist / Docs / node_modules inside `C:\ChartSee`.
- **Known mess (old app, why we migrated):** GUI built by patching. Top bar crowded, 3 panels open at once, Account dropdown old-style, chart layout hardcoded, `main.py` ~75KB monolith, frontend 8 JS files with globals.

### Migration map — Old -> RW1

| Old file (retired) | RW1 replacement | Status |
|---|---|---|
| `frontend/js/01-Api.js` | `frontend/src/api/api.js` | Done |
| `frontend/js/02-Live.js` | `frontend/src/data/live.js` + `frontend/src/data/data.js` | Done |
| `frontend/js/03-Tabs.js` | `frontend/src/tabs/tabs.js` + `frontend/src/state/broker.js` + `frontend/src/tabs/workspaces.js` | Done |
| `frontend/js/04-Core.js` | `frontend/src/chart/*` + `frontend/src/state/store.js` + `frontend/src/state/persist.js` | Done (core split) |
| `frontend/js/05-Data.js` | `frontend/src/data/data.js` | Done |
| `frontend/js/06-Drawings.js` | `frontend/src/chart/drawings.js` | Done (Step 6 + Patch-6A) |
| `frontend/js/07-Toolbar.js` | Panels + shell toolbar | Pending |
| `frontend/js/08-Init.js` | `frontend/src/shell/init.js` + `frontend/src/shell/shell.js` | Done (Step 7) |
| `frontend/Index.html` (56KB old) | `frontend/Index.html` (5,038 bytes RW1) — root + importmap + boot | Done — cutover verified, harness is NOT the loader |
| `frontend/css/Style.css` | Tokens locked on paper only, CSS file pending | Pending — `Style.css` on disk is still P3 styles, no RW1 CSS yet |
| `server/main.py` (~75KB) | Split into routers | Not started |

---

## 3. Target Architecture

### 3.1 Frontend — `frontend/src/` (RW1, current)

```
frontend/
  Index.html            # root + importmap (?v=RW1-2026-12-12) + boot only — calls initApp(), no app logic
  src/
    shell/              # shell.js (DOM only) + init.js (ONLY wiring point)
    chart/              # canvas engine only: geometry, scale, coords, render, crosshair, drawings, chart
    state/              # store.js (ONE store) + persist.js + broker.js (per-broker tabs/state)
    tabs/               # tabs.js (tab ops) + workspaces.js
    api/                # api.js — all REST / WS calls in one place
    data/               # data.js (candle load) + live.js (tick / WS)
    utils/              # dom.js, format.js, log.js, time.js (MYT)
    panels/             # PENDING — Watchlist, SeeLang, Indicators, Account, Settings, one panel at a time
  css/                  # PENDING — design tokens + components
```

Canonical `src/` count is 21 files: `api/` 1 + `chart/` 7 + `data/` 2 + `shell/` 2 + `state/` 3 + `tabs/` 2 + `utils/` 4. `drawings - Copy.js` / `geometry - Copy.js` are duplicates, not source.

**Rules:** Chart never talks to MT5 directly. Panel never talks to SeeLang engine directly. Shell never reads storage / fetch / globals — init injects everything. Nothing runs on import. `initApp()` runs. `destroy()` undoes it.

### 3.2 Backend — `server/` (not yet migrated)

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

**Target for `main.py`:** ~80 lines: create app + include routers only.

### 3.3 Target Root — Keep Clean

```
C:\ChartSee\
  ChartSee-README.md
  ROADMAP.md
  PRODUCT.md / ARCHITECTURE.md / DESIGN.md (Phase 0 docs, if kept)
  Requirements.txt
  ChartSee-Dev-Start-v2.6.1.bat  # ONLY launcher. v2.5 / v2.6 / v8-1 archived to D:
  frontend/  server/  mq5/  src-tauri/
  (no backup, no dist, no Docs, no node_modules, no FIX / zip at root)
```

---

## 4. Design System — ChartSee Own Style

### 4.1 Principles
- **Chart is hero.** Default: chart full width, no right panel open.
- **One panel at a time.** Right side holds ONE panel — Watchlist OR SeeLang OR Account. Tabs inside panel, not 3 panels stacked. (Pending in RW1.)
- **Command first.** Ctrl+K is primary navigation — symbol, timeframe, indicator, workspace. Top bar gets slim, not crowded. (Pending in RW1.)
- **Floating, not docked.** Panels float with soft shadow + 12px radius, not hard docked boxes.
- **Order panel hidden by default**, shown only on click.
- **No scrollbar on Replay.** Clean GUI, readable at human size.

### 4.2 Tokens — Locked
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

### 4.3 Shell Layout (RW1 skeleton today, full layout when panels land)

```
[ Slim Top Bar: Logo | Symbol | Timeframes | Search Ctrl+K | Indicators | Workspace | SeeLang | Replay ]
[ Left Rail (icons only, collapsible) | CHART (hero) | Right Panel (ONE, collapsible to rail) ]
[ Bottom Bar: Broker + Account (DEMO/REAL badge) | Backend • MT5 | MYT Clock | Status ]
```

- **Today in RW1:** Top bar = broker switch + symbol label. Tab bar below it. Bottom bar = status + live. Left rail hidden. Right panel not yet built.
- **Left rail:** `#left` stays hidden by default. Floating card + Indicators dialog covers attach/detach + drawings.
- **Account:** No red-box Account card. Account info only under Settings + bottom bar + Account panel. Account switcher = modern card with Balance / Equity / Margin / Free Margin + LIVE/DEMO badge, NOT old blue dropdown.
- **SeeLang panel:** Right side. Hide to rail, Close fully closes, Esc hides to rail. (Pending in RW1.)
- **Attached card:** Draggable, Detach All = clean chart. Must not cover half chart.

---

## 5. Axis Resizers — P-AXIS-01 + P-AXIS-02 (Implemented in RW1)

Previously: `chartWidth = total - 72px fixed`, `chartHeight = total - 28px fixed`. No drag possible. That is gone.

| Resizer | Drag | Default | Min / Max | Reset |
|---|---|---|---|---|
| Price bar width | Left / Right on divider | 72px | 56px / 180px | Double-click divider = 72px |
| Time bar height | Up / Down on divider | 28px | 20px / 56px | Double-click divider = 28px |

**Rules:**
- Hit zone 8px (4px chart + 4px axis). Cursor: `ew-resize` on price divider, `ns-resize` on time divider.
- Per tab, per broker. Saved in Workspace, restored on broker switch.
- Live redraw while dragging. Candles, SeeLang boxes/lines, drawings stay anchored to price/time, not pixels.
- **P-AXIS-01 = resize bar.** **P-AXIS-02 = axis zoom** (drag inside price axis = vertical price zoom, drag inside time axis = horizontal bar-spacing zoom). Divider drag changes size only, body drag changes zoom only — do not mix gestures.
- Touch + mouse supported. Works on Windows / macOS / mobile web.
- Implementation: `src/chart/chart.js` + `geometry.js` + `scale.js`. Verified Step 7.

---

## 6. Roadmap — Phases

### Phase 0 — Plan Lock
- [x] Lock PRODUCT.md + ARCHITECTURE.md + DESIGN.md + ROADMAP.md + README
- [x] Lock tokens, shell, module boundaries, Axis spec, SeeLang v2.1 scope
- [x] v2.6 refresh: Docs + Bat refresh, Step 8 verified, `js/` empty, launcher v2.6.1 only
- **Exit:** User says "Phase 0 LOCKED". — Met, v2.6 is the refresh.

### Phase 1 — Foundation
- [x] RW1 frontend: `state/` + `api/` + `data/` + `tabs/` + `utils/` — ONE store, injected deps, no globals
- [ ] Split `main.py` into routers (`accounts`, `candles`, `seelang`, `orders`, `health`) — NOT started
- [ ] One store for broker / symbol / TF / tabs / workspaces — done in RW1 frontend, backend still monolith
- **Exit:** RW1 smoke green + old backend still serving candles + app looks identical from user view. — Frontend part met. Backend split is the remaining exit item.

### Phase 2 — Shell Revamp (Own Style)
- [x] RW1 shell skeleton: slim top bar (broker + symbol), tab bar, bottom bar (status + live) — Step 7
- [ ] New right-panel system: one panel at a time, Hide to rail / Close / Esc — pending
- [ ] New Account card (modern, no blue dropdown) — pending
- [ ] New Command Palette Ctrl+K — pending
- [ ] Design tokens applied everywhere (CSS file) — pending
- **Exit:** Screenshots show ChartSee style, not clone. RW1 smoke still green.

### Phase 3 — Chart Engine
- [x] Canvas cleanup: candle forming animation (via tick upsert), crosshair, zoom/pan — RW1 core
- [x] **P-AXIS-01 Axis Resizers** + P-AXIS-02 Axis Zoom — implemented + verified Step 7
- [x] Drawings model: select + pick, move, duplicate, Patch-6A — Step 6
- [ ] Drawings: lock, templates, undo/redo, magnet — pending
- [ ] Context menus: chart + drawing right-click (spec locked in README Section 5) — pending
- [ ] Replay: 2000 bars (plan to increase), speed control, no scrollbar — pending
- [ ] Multi-chart layouts: 1 / 2 / 4, linked symbol / crosshair / TF — pending
- [ ] Performance budget: 2000 bars < 0.5s, 60fps pan/zoom — to verify when replay + panels land
- **Exit:** Resizers + replay + drawings + context menus pass smoke.

### Phase 4 — SeeLang Core v2.1 Spec Lock + Engine Upgrade
- [ ] **Spec locked as Source of Truth FIRST: header `# @seelang=2.1`, syntax, hybrid execution — NEXT, no Lifecycle code until locked**
- [ ] Core: series, timeframe contract, drawing + lifecycle, stdlib, sandbox + source map
- [ ] Budgets as inputs: `maxBars`, `maxBoxes`, `maxLines`, `maxLabels`, `maxTFs`
- [ ] Built-in `_ema()` must be used — users cannot write `my_ema()` from scratch
- [ ] No backwards compat for v1/v2/v3 — build true V1 engine, not yet released
- [ ] Conformance: one small `.see` per primitive for S&R, oscillator, dashboard, multi-TF must PASS. Apex must still attach as 1, 1 panel.
- [ ] Stage 3 Lifecycle as module inside Apex, not separate attach
- **Exit:** Spec file says LOCKED + conformance suite green + Apex still 1 attach / 1 panel.

### Phase 5 — Apps on SeeLang
- Apex stays as one app (Core + QML/QMC + Lifecycle modules via `use`)
- New apps: S&R / CRT / TBS / Swing / Coil / Oscillator apps, HTF/Macro, Dashboard + Alerts, Sessions / News
- Each app = one entry + modules via `use`, one attach, one exec, one panel. Modules are NOT separate indicators.
- 80% tweak inputs, 15% fork/swap module, 5% write from scratch
- Library starts blank + optional deletable examples. No hardcoded indicators in `seelang.py`.
- **Exit:** Each app attaches as 1, runs with zero Apex code if non-SMC.

### Phase 6 — Trading + Auto-Trade EA
- Order panel redesign (hidden by default), risk calculator, bracket orders, positions / history
- Demo vs Real protection: encrypted credential storage, Real confirm step
- Paper trading mode
- Auto-trade EA on same SeeLang base (later)
- Backtest engine for SeeLang strategies (see Section 7)
- **Exit:** Demo order flows pass, Real blocked without confirm.

### Phase 7 — Cross-Platform + Open-Source
- Tauri installer: Windows / macOS / iOS / Android. Backend sidecar auto-starts, no `python -m server.main` needed.
- Icon generated locally, verified 32038-byte BMP format
- Open-source release if successful, donation options, copyright
- **Exit:** Installer runs on clean machine, backend auto-starts, chart loads.

---

## 7. Features You Missed — Added to Roadmap

### Must-Have (CURRENT roadmap, Phase 2-6)
1. **Alerts Engine** — Price, indicator (SeeLang), time, session alerts. Sound + push + in-app. Alert history.
2. **Backtest Engine** — SeeLang strategy tester: win rate, RR, max drawdown, equity curve, per-symbol / per-TF report.
3. **Drawing Templates + Undo/Redo** — Save drawing sets, Ctrl+Z / Ctrl+Y for drawings + indicators.
4. **Multi-Chart Layouts** — 1 / 2 / 4 charts, linked symbol / linked crosshair / sync TF toggle.
5. **Keyboard Shortcuts System** — Full shortcut map + custom shortcuts + Command Palette. Essential for traders.
6. **Screenshot / Export** — One-click chart snapshot, CSV export for candles / trades / backtest.
7. **Offline Cache + Reconnect** — MT5 disconnect handling, cached candles, auto-reconnect, status in bottom bar.
8. **Error / Log UX** — "LOG" only in bottom bar. Full log opens in terminal by click. No clutter.
9. **Onboarding / Empty State** — First-run: blank chart + "Add Symbol" + "Try Example" (deletable). No confusing defaults.
10. **Versioning for .see** — Library shows version, changelog, rollback. Prevents breaking Apex updates.
11. **Context Menus** — Chart + Drawing right-click, ChartSee SIMPLE, max 7 items, no nesting. Two Settings never mixed (see README Section 5).

### Should-Have (FUTURE — Phase 8+, do not build now)
12. **Watchlist Groups + Screener** — Groups per broker, sort by change / volume, alert on watchlist.
13. **Economic Calendar + News Panel** — MYT times, filter by impact, link to chart sessions.
14. **Sessions / Killzones Overlay** — Asian / London / NY, configurable, MYT.
15. **Risk Calculator in Order Ticket** — Lot from SL + risk %, RR preview.
16. **Community Library** — Share `.see` files, ratings, fork. Free open-source only, like community model.
17. **Cloud Sync (Optional)** — Workspaces / settings sync, local-first. Never force cloud.
18. **Mobile Gestures** — Pinch zoom, long-press crosshair, drag drawings on touch.
19. **Accessibility** — Font scaling, high-contrast, keyboard-only navigation.

### Later / Nice-to-Have (FUTURE — Phase 9+)
20. **Depth / DOM + Time & Sales** — Only if MT5 provides it reliably.
21. **Multi-Monitor / Pop-out Charts** — Detach chart to second window.
22. **AI Assistant in Chart** — Explain indicator, suggest inputs (free local models, no paid API lock-in).
23. **Themes Marketplace** — User themes, shareable token files.

**Future rule:** Only after Current Roadmap is complete, open a new planning chat, pick ONE Future item, move it into Current, and lock it. Never pull Future items forward mid-phase.

---

## 8. Per-Broker Matrix — Locked

| Broker | Example Tabs | Example Symbols | Workspaces |
|---|---|---|---|
| XM | Tabs 1,4,6,23,33 | XAUUSD M15, EURUSD H1 | Separate |
| HFM | Tabs 12,34,6 | GOLD# M15, #BTCUSD H1 | Separate |

Switch via bottom bar. New tab = 0-clean. Saved Workspace restores indicators + drawings. Favourite symbols per broker. RW1 implementation: `src/state/broker.js` + `src/tabs/tabs.js` — broker switch restores that broker's tabs + candles, verified Step 7/8.

---

## 9. Smoke Test

### RW1 Smoke — Must Stay Green Every Phase (current)
**RW1-today — must pass NOW:**
- [ ] Shell loads: top bar, tab bar, canvas, bottom bar
- [ ] XM defaults: XAUUSD M15 + EURUSD H1. HFM defaults: GOLD# M15 + #BTCUSD H1
- [ ] Candles draw, tick upserts forming bar, no full reload on tick
- [ ] XM <-> HFM swap restores correct tabs + candles
- [ ] Open / switch / close / duplicate tab works. New tab starts 0-clean
- [ ] Axis Resizers: divider drag + double-click reset + body-drag zoom + double-click reset, per tab
- [ ] Drawing pick selects. Move / duplicate follows Patch-6A
- [ ] Crosshair shows on move, hides on leave
- [ ] Persist + reload restores tabs

**Full smoke — test ONLY when those features land:**
- [ ] Demo badge always visible. Real account shows extra confirm. (When Account panel lands)
- [ ] No scrollbar on Replay. No panel covers half chart. (When Replay / panels land)

### Legacy Smoke — Archived (old app only, do not run against RW1)
- Ctrl+K chart + Workspaces, symbol button, Workspaces search, Clear, XM <-> HFM swap (old tree)
- SeeLang panel: Hide to rail, Close fully closes, Esc hides to rail (old tree)
- Apex attaches as 1, 1 panel (old tree)

### Future Smoke (when those features land)
- Chart right-click menu opens with correct price/time + actions, Esc closes
- Drawing right-click menu opens with Settings / Duplicate / Lock / Hide / Delete, Delete removes drawing

---

## 10. Next Chat — How to Start

User uploads live files from `C:\ChartSee` for the locked phase ONLY (e.g. SeeLang v2.1: `server/core/seelang.py` + `server/seelang_lib/*.see` + spec draft).

Assistant does root-cause first, then ONE locked fix. No GitHub push until local smoke passes.

**New-Chat Prompt (copy-paste):**
> Working on ChartSee revamp. ROADMAP.md + README are locked (v2.6 Docs + Bat Refresh, 2026-12-12). RW1 `frontend/src/` (21 files) is source of truth. `frontend/js/` is EMPTY, `Index.html` is 5,038 bytes RW1. Launcher is `ChartSee-Dev-Start-v2.6.1.bat` only. Start Phase [X]: [Phase Name]. Live files on disk are ground truth. Root-cause before coding. One locked fix only. Keep RW1-today smoke green. Do not mention any other platform / language in source. SeeLang only, `.see` in `server/seelang_lib/` only. MYT everywhere. Per-broker tabs/workspaces separate. Do NOT build Future Roadmap items. No Lifecycle code until SeeLang Core v2.1 spec is locked.

**SeeLang v2.1 handoff (when you open the new chat):** Bring `SEE-LANG-CORE-v2.1-SPEC-LOCK.md` (once locked) + `frontend/src/` tree + `server/core/seelang.py` + `server/seelang_lib/*.see`. Do not re-derive the spec in the new chat.

---

*End of ROADMAP.md — ChartSee v2.6 Docs + Bat Refresh — 2026-12-12*
