# ChartSee — ROADMAP
**Version:** v2.0 Revamp Plan — Locked 2026-12-11
**Source of Truth:** Live files on disk in `C:\ChartSee` — never trust chat copies.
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

---

## 2. Where We Are — Current Baseline (PASS)

- **P8.3 PASS:** Ctrl+K chart + Workspaces, symbol button, Workspaces search, Clear, XM <-> HFM swap stay green.
- **SeeLang:** Batch 1 G0-G5 PASS, Batch 2 SMC_BOS_Sweep PASS, FVG v1.1 + draw order + console v1.1, Align v1.2-v1.5, disappearing / black-chart v1.6, hardcoded removal v1.7, SMC Apex Core 11 PASS, QML/QMC 11 PASS, Engine V2 `use` / modules 18 PASS.
- **Library:** `seelang-list` shows SMC Apex as 7th entry. Attached 1, one panel verified.
- **Cleanup:** Working folder clean. Manual backup sits on D: drive only. No backup / dist / Docs / node_modules inside `C:\ChartSee`.
- **Known mess:** GUI built by patching. Top bar crowded, 3 panels open at once, Account dropdown old-style, chart layout hardcoded, `main.py` ~75KB monolith, frontend 8 JS files with globals.

---

## 3. Target Architecture — Module Split (Strangler, No Rewrite)

Do NOT rewrite from scratch. Keep working app, extract module by module. Each extraction must keep P8.3 + EngineV2 tests green.

### 3.1 Frontend — `frontend/src/`
```
frontend/
  index.html            # shell only, no logic
  src/
    shell/              # top bar, bottom bar, command palette, layout
    chart/              # canvas engine only: candles, scales, crosshair, zoom/pan
    panels/             # Watchlist, SeeLang, Indicators, Account, Settings — one panel at a time
    state/              # ONE store: broker, symbol, timeframe, tabs, workspaces
    api/                # all REST / WS calls in one place
    utils/              # formatting, MYT time, colours
  css/                  # design tokens + components
```

**Rule:** Chart never talks to MT5 directly. Panel never talks to SeeLang engine directly. Module talks only to layer below it.

### 3.2 Backend — `server/`
```
server/
  main.py               # ~80 lines: create app + include routers only
  config.py
  api/
    accounts.py
    candles.py
    seelang.py          # API only, not engine
    orders.py
    health.py
  core/
    seelang.py          # engine — stays neutral, no hardcoded indicators
    mt5.py              # MT5 connection only
    symbols.py          # broker symbol map: XAUUSD <-> GOLD# etc.
  seelang_lib/         # .see files ONLY here. No .see in server root or frontend.
  db/
  adapters/
```

### 3.3 Target Root — Keep Clean
```
C:\ChartSee\
  ChartSee-README.md
  ROADMAP.md
  PRODUCT.md / ARCHITECTURE.md / DESIGN.md (Phase 0 docs)
  Requirements.txt
  ChartSee-Dev-Start-v8-1.bat
  frontend/  server/  mq5/  src-tauri/
  (no backup, no dist, no Docs, no node_modules, no FIX / zip at root)
```

---

## 4. Design System — ChartSee Own Style

### 4.1 Principles
- **Chart is hero.** Default: chart full width, no right panel open.
- **One panel at a time.** Right side holds ONE panel — Watchlist OR SeeLang OR Account. Tabs inside panel, not 3 panels stacked.
- **Command first.** Ctrl+K is primary navigation — symbol, timeframe, indicator, workspace. Top bar gets slim, not crowded.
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

### 4.3 Shell Layout (New)
```
[ Slim Top Bar: Logo | Symbol | Timeframes | Search Ctrl+K | Indicators | Workspace | SeeLang | Replay ]
[ Left Rail (icons only, collapsible) | CHART (hero) | Right Panel (ONE, collapsible to rail) ]
[ Bottom Bar: Broker + Account (DEMO/REAL badge) | Backend • MT5 | MYT Clock | Status ]
```
- **Left rail:** `#left` stays hidden by default. Floating card + Indicators dialog covers attach/detach + drawings.
- **Account:** No red-box Account card. Account info only under Settings + bottom bar + Account panel. Account switcher = modern card with Balance / Equity / Margin / Free Margin + LIVE/DEMO badge, NOT old blue dropdown.
- **SeeLang panel:** Right side. Hide to rail, Close fully closes, Esc hides to rail.
- **Attached card:** Draggable, Detach All = clean chart. Must not cover half chart.

---

## 5. Axis Resizers — P-AXIS-01 (NEW, Never Implemented)

Previously: `chartWidth = total - 72px fixed`, `chartHeight = total - 28px fixed`. No drag possible.

Now: layout is state-driven.

| Resizer | Drag | Default | Min / Max | Reset |
|---|---|---|---|---|
| Price bar width | Left / Right on divider | 72px | 56px / 180px | Double-click divider = 72px |
| Time bar height | Up / Down on divider | 28px | 20px / 56px | Double-click divider = 28px |

**Rules:**
- Hit zone 8px (4px chart + 4px axis). Cursor: `ew-resize` on price divider, `ns-resize` on time divider.
- Per tab, per broker. Saved in Workspace, restored on broker switch.
- Live redraw while dragging. Candles, SeeLang boxes/lines, drawings stay anchored to price/time, not pixels.
- **P-AXIS-01 = resize bar.** **P-AXIS-02 = axis zoom** (drag inside price axis = vertical price zoom, drag inside time axis = horizontal bar-spacing zoom). Do resize first, zoom second — do not mix gestures.
- Touch + mouse supported. Works on Windows / macOS / mobile web.

---

## 6. Roadmap — Phases

### Phase 0 — Plan Lock (THIS CHAT)
- [ ] Lock PRODUCT.md + ARCHITECTURE.md + DESIGN.md + ROADMAP.md + README
- [ ] Lock tokens, shell, module boundaries, Axis spec, SeeLang v2.1 scope
- **Exit:** User says “Phase 0 LOCKED”.

### Phase 1 — Foundation (No Visual Change)
- Split `main.py` into routers (`accounts`, `candles`, `seelang`, `orders`, `health`)
- Split frontend globals into `state/` + `api/` + `chart/layout`
- One store for broker / symbol / TF / tabs / workspaces
- **Exit:** P8.3 green + EngineV2 18 PASS + app looks identical.

### Phase 2 — Shell Revamp (Own Style)
- New slim top bar, new bottom bar (broker + status only)
- New right-panel system: one panel at a time, Hide to rail / Close / Esc
- New Account card (modern, no blue dropdown)
- New Command Palette Ctrl+K
- Design tokens applied everywhere
- **Exit:** Screenshots show ChartSee style, not clone. P8.3 still green.

### Phase 3 — Chart Engine
- Canvas cleanup: candle forming animation, crosshair, zoom/pan, infinite scroll
- **P-AXIS-01 Axis Resizers** + P-AXIS-02 Axis Zoom
- Drawings: select + delete, magnet, lock, templates, undo/redo
- Replay: 2000 bars (plan to increase), speed control, no scrollbar
- Performance budget: 2000 bars < 0.5s, 60fps pan/zoom
- **Exit:** Resizers + replay + drawings pass smoke.

### Phase 4 — SeeLang Core v2.1 Spec Lock + Engine Upgrade
- Spec locked as Source of Truth: header `# @seelang=2`, syntax, hybrid execution
- Core: series, timeframe contract, drawing + lifecycle, stdlib, sandbox + source map
- Budgets as inputs: `maxBars`, `maxBoxes`, `maxLines`, `maxLabels`, `maxTFs`
- Built-in `_ema()` must be used — users cannot write `my_ema()` from scratch
- No backwards compat for v1/v2/v3 — build true V1 engine, not yet released
- Conformance: one small `.see` per primitive for S&R, oscillator, dashboard, multi-TF must PASS. Apex must still attach as 1, 1 panel.
- Stage 3 Lifecycle as module inside Apex, not separate attach
- **Exit:** Conformance suite green + Apex still 1 attach / 1 panel.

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

These were not in the old plan. They are needed for a real public platform:

### Must-Have (Add Now)
1. **Alerts Engine** — Price, indicator (SeeLang), time, session alerts. Sound + push + in-app. Alert history.
2. **Backtest Engine** — SeeLang strategy tester: win rate, RR, max drawdown, equity curve, per-symbol / per-TF report.
3. **Drawing Templates + Undo/Redo** — Save drawing sets, Ctrl+Z / Ctrl+Y for drawings + indicators.
4. **Multi-Chart Layouts** — 1 / 2 / 4 charts, linked symbol / linked crosshair / sync TF toggle.
5. **Keyboard Shortcuts System** — Full shortcut map + custom shortcuts + Command Palette. Essential for traders.
6. **Screenshot / Export** — One-click chart snapshot, CSV export for candles / trades / backtest.
7. **Offline Cache + Reconnect** — MT5 disconnect handling, cached candles, auto-reconnect, status in bottom bar.
8. **Error / Log UX** — “LOG” only in bottom bar. Full log opens in terminal by click. No clutter.
9. **Onboarding / Empty State** — First-run: blank chart + “Add Symbol” + “Try Example” (deletable). No confusing defaults.
10. **Versioning for .see** — Library shows version, changelog, rollback. Prevents breaking Apex updates.

### Should-Have (Phase 5-6)
11. **Watchlist Groups + Screener** — Groups per broker, sort by change / volume, alert on watchlist.
12. **Economic Calendar + News Panel** — MYT times, filter by impact, link to chart sessions.
13. **Sessions / Killzones Overlay** — Asian / London / NY, configurable, MYT.
14. **Risk Calculator in Order Ticket** — Lot from SL + risk %, RR preview.
15. **Community Library** — Share `.see` files, ratings, fork. Free open-source only, like community model.
16. **Cloud Sync (Optional)** — Workspaces / settings sync, local-first. Never force cloud.
17. **Mobile Gestures** — Pinch zoom, long-press crosshair, drag drawings on touch.
18. **Accessibility** — Font scaling, high-contrast, keyboard-only navigation.

### Later / Nice-to-Have
19. **Depth / DOM + Time & Sales** — Only if MT5 provides it reliably.
20. **Multi-Monitor / Pop-out Charts** — Detach chart to second window.
21. **AI Assistant in Chart** — Explain indicator, suggest inputs (free local models, no paid API lock-in).
22. **Themes Marketplace** — User themes, shareable token files.

---

## 8. Per-Broker Matrix — Locked

| Broker | Example Tabs | Example Symbols | Workspaces |
|---|---|---|---|
| XM | Tabs 1,4,6,23,33 | XAUUSD M15, EURUSD H1 | Separate |
| HFM | Tabs 12,34,6 | GOLD# M15, #BTCUSD H1 | Separate |

Switch via bottom bar. New tab = 0-clean. Saved Workspace restores indicators + drawings. Favourite symbols per broker.

---

## 9. Smoke Test — Must Stay Green Every Phase

- [ ] Ctrl+K chart + Workspaces works
- [ ] Symbol button works
- [ ] Workspaces search works
- [ ] Clear works
- [ ] XM <-> HFM swap restores correct tabs + workspaces
- [ ] SeeLang panel: Hide to rail, Close fully closes, Esc hides to rail
- [ ] Axis Resizers: drag + double-click reset + persist per tab
- [ ] Apex attaches as 1, 1 panel, no duplicate exec
- [ ] Demo badge always visible. Real account shows extra confirm.
- [ ] No scrollbar on Replay. No panel covers half chart.

---

## 10. Next Chat — How to Start

User uploads live files from `C:\ChartSee` for the locked phase ONLY (e.g. Phase 1: `server/main.py` + `frontend/js/*.js`).
Assistant does root-cause first, then ONE locked fix.
No GitHub push until local smoke passes.

**New-Chat Prompt (copy-paste):**
> Working on ChartSee revamp. ROADMAP.md + README are locked. Start Phase [X]: [Phase Name]. Live files on disk are ground truth. Root-cause before coding. One locked fix only. Keep P8.3 + EngineV2 green. Do not mention any other platform / language in source. SeeLang only, `.see` in `server/seelang_lib/` only. MYT everywhere. Per-broker tabs/workspaces separate.

---
*End of ROADMAP.md*
