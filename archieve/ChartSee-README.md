# ChartSee — README (source of truth)

> Free public trading platform. No paywall, no caps on indicators / charts / drawings / alerts. Local MT5 charting app first, open-source later if it goes well, with voluntary donations only.
> Last updated: 2026-12-11. Frontend stamp: `P8.6-2026-12-11`. Backend: SeeLang Engine V2 + List fix (Apex in Library). Local only, not yet pushed.
> Focus now: **SeeLang Core v2.1 Spec Lock** — general-purpose base, not new indicator logic. See §2 Roadmap.
> GitHub: https://github.com/devsoul69-creator/ChartSee.git — public, no license for now. No `.env`, no private data, no credentials in the repo.

---

## 1. What ChartSee is

ChartSee is a self-built, unlimited charting platform that connects to MetaTrader 5. It was started because hosted charting tools cap indicators, charts, drawings, and alerts. ChartSee has no such caps.

- **Instruments:** Any broker symbol — Forex, Crypto, Metals, Indices, Commodities, Stocks. No primary symbol, no primary timeframe. The user picks any symbol + any timeframe. XAUUSD / GOLD# is only one example, not the default.
- **No limits, no primary:** ChartSee never limits the user to one symbol, one timeframe, or one style. No primary, no default bias, no cap. What was once a personal XAUUSD-only idea is now a public platform for everyone.
- **Broker symbol variants:** Same instrument, different broker names. Examples: XAUUSD ↔ GOLD#, BTCUSD# (XM-style suffix) ↔ #BTCUSD (HFM-style prefix). A translation layer maps display symbol ↔ broker symbol for ticks, candles, orders, symbol search, and tabs. When candles are empty, the frontend retries all variants before showing "No candles".
- **Timezone:** Times are auto-detected via `Intl` in the frontend. Session / killzone logic uses exchange time.
- **Modes:** Demo by default. Live trading is PIN-gated.
- **Vision:** Powerful trading platform with powerful tools + own scripting tools (SeeLang) + auto-trade EA later. Free for public use. Built to be powerful, not boxed into one symbol, one timeframe, or one style.
- **Cross-platform:** ChartSee is a cross-platform application — Windows, macOS, iOS, Android. Dev is browser + `.bat` on Windows. Final release is a proper installer for all four, not an EXE built for testing.
- **Design reference:** a well-known hosted charting platform (its docs/UI patterns). **NEVER put that platform's name, or its scripting language name, in any source file** (`.html` / `.js` / `.py` / `.bat`). Docs avoid those names too — this README refers to them only as "paid platform" / "paid-version language".

---

## 2. Status + Roadmap

### Done — Verified 2026-12-11

- **P8.2 — Tabs + Workspaces per-broker, locked.** XM keeps its own tabs + Workspaces (`chartsee_tabs_xm` + `chartsee_layouts_xm`). HFM keeps its own (`chartsee_tabs_hfm` + `chartsee_layouts_hfm`). Switching broker swaps the whole tab bar + Workspace list. New tab starts 0-clean. Saved Workspace restores state.
- **P8.3 — Ctrl+K / Watchlist / Workspaces search / Clear.** Symbol button, Ctrl+K on chart + on Workspaces, Workspaces search, Clear resets to All. Guarded `symSearch` so one missing element cannot kill the file. All `?v=` in sync.
- **P8.6 — Remove hardcoded indicators (v1.7).** Deleted hardcoded EMA/RSI/ATR/SMC from `server/core/indicators.py`, `GET /indicators`, `04-Core.js` draw blocks, left list, and Indicators dialog BUILTIN. Fresh chart = 0 indicators, 0 BOS flood. All custom indicators are `.see` files. Detach All = clean chart.
- **Engine V2 — `use` composition, 1 attach.** `SMC Apex` is ONE attach, ONE card, ONE panel, ONE exec. Inside: `SMC_Apex_Core` + `SMC_Apex_QML_QMC` via `use`. Golden 18 PASS, 0 FAIL: Core 27 inputs, QML standalone, Apex labels = Core + QML, Apex 1 table unified, 35 inputs deduped, no repaint margin 80, 2000 bars <0.5s, cycle guard, missing module, dedup `use`, 10k lines via `use`, source map.
- **List fix — Apex in Library.** `seelang-list` now merges `seelang_lib` ENTRY files (those with `use "..."`) into the list. Leaf modules (Core, QML) are NOT listed — not attachable. Root cause fixed: `main.py` had no `import re`, helper swallowed `NameError` and returned []. Verified live: list shows 7, Library shows SMC Apex, Attached 1, 1 panel (Core SELL + QML Signal QMC SELL).

### Next — Locked order, one fix per chat

1. **Core v2.1 Spec Lock (next chat).** No new indicator logic. Lock SeeLang as general-purpose base: core syntax, series, timeframe contract, drawing + lifecycle, stdlib list, sandbox + source map, budget inputs. Plus conformance tests — one small `.see` per primitive (S&R, oscillator, dashboard, multi-TF) must all PASS. Apex must still attach as 1, P8.3 stays green.
2. **Stage 3 Lifecycle as first consumer.** Lifecycle becomes a module inside Apex, using only locked general primitives. No new engine special cases. If Lifecycle needs a primitive the spec doesn't have, add it to the spec, not to Apex.
3. **More apps on same base.** S&R / CRT / TBS, swing / coil trackers, oscillators, custom dashboards — each as `.see` apps / modules on the same base, same `use` pattern as Apex. No engine rewrite per style.
4. **Budgets as inputs.** `maxBars`, `maxBoxes`, `maxLines`, `maxLabels`, `maxTFs` — defaults that keep UI responsive, user-togglable, warning in Output when hit, oldest dropped, never crash / freeze.

### Later (deferred)

- Replay beyond 2000 bars.
- Undo toast on Connect, per-row quick-connect, Settings auto-launch toggle.
- **Cross-platform installer — after full build only.** One installer that installs ChartSee on Windows, macOS, iOS, Android. Not built during development. When built: icon must be a 32038-byte BMP-format `.ico` generated locally (`generate-icons.py`), backend sidecar must auto-start without requiring `python -m server.main`.
- **Auto-trade EA — planned later part.** ChartSee is charting + scripting now. Auto-trade EA comes later, built on the same SeeLang base. Not in this phase, not cut.
- Open-source release (only if the app goes well).

---

## 3. SeeLang — General-purpose base, not a template

**Locked principle (2026-12-11): Base = language, not template.**

- Base is only syntax + series + math + drawing + safety. No OB, no sweep, no Plan / Entry / SL / TP in the engine.
- New file starts **blank** — `script "My Idea" on chart` + empty editor. Not Apex as template.
- Basic indicators are **optional, deletable examples** in Library. Not parent classes. Engine doesn't know they exist.
- Apex is **one opinion**. A user's OB, QML, CRT, S&R is another opinion. Both run on the same base.

**Freedom test for every future change:** Can a non-SMC indicator run with zero Apex code, zero Apex structure? If yes, we kept the principle. If no, we broke it.

**Who uses it, and how:**

- **80% — Tweak inputs.** Pivot, ATR, lookback, colors, show/hide. No code. Inputs must be first-class: grouped, ranged, with defaults.
- **15% — Fork / swap one module.** They agree with 90% of Apex but define OB / QML shoulder / CRT differently. They duplicate one `.see` file, change that block, swap one `use` line in Apex. No ChartSee patch needed.
- **5% — Write from scratch.** They define everything differently. They need the full language, no template, no forced "true OB".

**Engine stays neutral on trading dogma.** It provides series data, math / indicator helpers, timeframe access, and drawing / lifecycle primitives. It never decides what a "true" OB or "valid" sweep is.

**Realistic boundaries vs. artificial limitations:** No cap on *what* you can invent. Only configurable budgets on *how much* is drawn at once (bars, TFs, objects) — see Roadmap step 4. Budgets are inputs / toggles, not hard caps on indicator types.

---

## 4. Quick start (dev)

**Requirements (DEV machine):** Windows 11, MT5 terminal installed and logged in, Python 3.9+ (miniconda3), `MetaTrader5` Python package, FastAPI / uvicorn, pandas, numpy. Dev machine is Windows — final app is cross-platform (see §1).

**Run (DEV ONLY):** double-click `ChartSee-Dev-Start-v8-1.bat` (starts the backend and serves the frontend in the web browser). This `.bat` is for development / testing / debugging ONLY. No EXE is built to test and debug — browser + `.bat` is the dev loop.

**After replacing frontend files:** hard refresh with **Ctrl+F5** (cache-busting uses `?v=` query strings — see §10).

**MT5 must be running.** If the terminal is closed, backend `initialize` fails and the frontend shows the "Launch MT5 & retry" panel (§7).

**Golden tests:**
- Engine V1: `python server/seelang_golden_tests.py`
- Engine V2: `python server/Seelang-Golden-Tests-EngineV2.py` — must be 18 PASS, 0 FAIL.
- List check: `Invoke-RestMethod http://127.0.0.1:8000/indicators/seelang-list` must include `SMC Apex`.

---

## 5. Project layout

```
C:\ChartSee\
  frontend\
    Index.html
    css\
      Style.css
    js\
      01-Api.js
      02-Live.js
      03-Tabs.js
      04-Core.js
      05-Data.js
      06-Drawings.js
      07-Toolbar.js
      08-Init.js
  server\
    main.py            <- LIVE backend (accounts + seelang-run + launch-terminal + seelang-list merge)
    config.py
    core\
      seelang.py       <- SeeLang Engine V2 (validator + line map + compile cache + use + O(N) + Wilder RSI)
    db\
      store.py         <- My Scripts save / list / delete (files + DB)
    seelang_lib\       <- .see files (NOT hardcoded in seelang.py)
      SMC_Apex.see            <- Entry, 1 attach (use Core + QML)
      SMC_Apex_Core.see       <- Stage 1: Sweep / Shift / FVG / OB / PD / Plan
      SMC_Apex_QML_QMC.see    <- Stage 2: QML / QMC
    Seelang-Golden-Tests-EngineV2.py
  .env.example.txt     <- template only. NEVER commit or share the real .env.
  ChartSee-Dev-Start-v8-1.bat
  ChartSee_TickPush.mq5.txt   <- MT5-side tick helper (check the file for its exact role)
```

---

## 6. Architecture

- **Frontend:** vanilla JS, single canvas, no framework. Talks to the backend via REST + WebSocket.
- **Backend:** FastAPI + uvicorn. Owns the single MT5 connection via the MetaTrader5 Python API. One account is connected at a time; switching accounts reconnects.
- **MT5:** the terminal must be running. The backend connects to that terminal's MT5 instance.
- **Brokers:** XMGlobal and HFM. Same instrument, different symbol names — see §1. Translation layer maps display symbol ↔ broker symbol for ticks, candles, orders, symbol search, and tabs.
- **Tabs / Workspaces:** Per-broker. Switching brokers saves the old broker's tabs/workspaces under that broker's key, then loads the new broker's tabs. Workspaces replace the old Supercharts concept.
- **Timezone:** auto-detected via `Intl` in the frontend. Session logic uses exchange time.

---

## 7. Backend API (confirmed from frontend calls)

Accounts:
- `GET /accounts` — list accounts (id, label, login, server, path, trade_mode). **Never passwords.**
- `POST /accounts` — create/update account `{id, label, login, password, server, path}`.
- `DELETE /accounts/{id}`.
- `POST /accounts/test` — verify credentials in an isolated process → `{ok, trade_mode, balance, equity, currency}`.
- `GET /accounts/detect-terminals` → `{ok, terminals: [{name, path}]}`.
- `POST /accounts/launch-terminal` `{path, account_id}` → `{ok, path, error}`.
- `POST /connect?account_id=...` — make an account active.
- `GET /account` — active account info (balance, equity, currency, trade_mode).

SeeLang:
- `GET /indicators/seelang-example` → `{example, docs, language: "SeeLang v1", extension: ".see"}`.
- `POST /indicators/seelang-run` `{name, code, symbol, timeframe, account_id, inputs_override, is_live}` → `{ok, plots, shapes, zones, tables, hlines, bg, barcolors, labels, alerts, inputs, strategy, trades, label_objs, line_objs, box_objs, table_objs, strat_cfg, candles, warnings, seelang_version}`. On validator error: `{ok:false, error, line}`.
- `POST /indicators/seelang-save` / `seelang-delete` / `GET /indicators/seelang-list` — library in `%APPDATA%/ChartSee/scripts/` + DB, plus `seelang_lib` ENTRY files merged in (Apex).

Other areas (health/status, candles, ticks/WebSocket, symbols, watchlist, settings, state, orders/positions) exist in `server/main.py` — **read that file for the exact list; do not guess**.

Auth: optional `API_TOKEN`. If set, the frontend must send the token header. Dev mode leaves it unset.

---

## 8. Frontend modules

| File | Role |
|---|---|
| `Index.html` | Shell: top bar (locked), bottom bar, dialogs (accounts, indicators, symbol search, settings), script/link tags with `?v=` cache-busting. Symbol is a BUTTON `symbolBtn` (not an input). `#left` is hidden (`display:none !important`). |
| `css/Style.css` | Theme, layout, dialog styles, toast, sticky footer (`.accFooter`), ghost button (`.accGhost`), connecting spinner. `#left` hidden at the end of the file. |
| `js/01-Api.js` | REST helpers (API base, fetch wrappers). |
| `js/02-Live.js` | Live tick / WebSocket handling, candle forming animation (dot at open → full candle). |
| `js/03-Tabs.js` | Chart tabs (per-broker, show price). |
| `js/04-Core.js` | Canvas chart engine, scales, crosshair, rendering. |
| `js/05-Data.js` | Data loading, account state, Accounts dialog logic (Verify / Save / Connect), dropdown, watchlist, per-account symbol memory, symbol search (`symbolBtn` + Ctrl+K + `symDialog`), SeeLang Run/Save. |
| `js/06-Drawings.js` | Drawing tools. |
| `js/07-Toolbar.js` | Toolbar, chart settings UI. |
| `js/08-Init.js` | Boot, version stamp, init sequence. **Fast load:** `draw(); loadAll(); loadWatchlist(); liveConnect();` immediately, `populateAccountsDropdown()` in background. |

---

## 9. Features

- Symbols: All symbols. No primary symbol. Symbol search via Symbol button / Ctrl+K, per-account symbol memory, broker variant retry.
- Timeframes: All timeframes. No primary. User picks any timeframe via toolbar — M1 to Monthly, all equal.
- Chart: candles with forming animation, scales/lines, status line, crosshair.
- Indicators: via SeeLang (see §3). No hardcoded indicators in `seelang.py`. All custom indicators are `.see` files.
- Drawing tools (see `06-Drawings.js`).
- Replay: 2000 bars (plan to raise), clean GUI, no scrollbar on replay.
- Alerts, events, trading panel, order panel (hidden by default, shown only on click).
- Chart settings UI: Symbols / Status line / Scales & Lines / Canvas / Trading / Alerts / Events.
- Chart tabs + infinite scroll. Watchlist.
- **Workspaces:** Save Workspace / Chart Style / Drawing Style. New Workspace creates a blank tab — user picks symbol + timeframe, no forced default. Workspaces are per-broker.
- **Top bar (locked):** Symbol button (compact, shows symbol + description + ▾), timeframe bar, Quick chart (always shows), Alert button, chart settings. No Account card in the top bar — account lives only in the bottom bar + Settings popup (see §10).
- Demo by default; PIN-gated live.

---

## 10. Broker Accounts (the dialog)

Master-detail dialog: account list left, form right. **No Account card in the top bar** — account is shown only in the bottom bar + Settings popup.

**Fields:** Internal ID (auto-generated from Label), Label, Account number, Password (never shown — blank keeps the stored one), Server (combobox with saved servers), MT5 path (optional, for Launch MT5).

**Verb set (kept non-overlapping on purpose):**
- **Verify** = check credentials, no side effects (isolated process).
- **Save** = persist the config.
- **Connect** = become the active account (saves first if dirty / new).

**States:**
- Verify → button shows `Checking…` → success `✓ Valid · 142 ms — LIVE — Balance …`; credentials failure → `✗ Invalid credentials` under Password + result line.
- Connect → footer shows `Connecting to HFM…`, bottom-bar MT5 dot pulses, dropdown disabled → success toast `Connected to HFM · 32.35 USD` + dropdown/list refresh; failure reverts to the previous account.
- The **dropdown switch is a Connect** (not silent): same connecting state, toast, and error/revert. On failure from the dropdown or MT5 button, the dialog opens on the failed account.
- **MT5 not running** (`mt5.initialize failed`) → panel with **Launch MT5 & retry** (calls `POST /accounts/launch-terminal`, waits ~6s, auto-retries). If no path is saved, the panel asks for the MT5 path.
- **Invalid credentials** (`login failed for…`) → error under Password + result line.

**Keyboard:** Enter in a form field = Save. Ctrl+Enter = Connect. Esc closes (dirty check).

**List badges:** LIVE / CONTEST / DEMO / Unverified.

**Backend notes:** credentials encrypted with DPAPI on Windows; passwords never returned by the API; Verify runs in an isolated process and reconnects the current account afterward. Per-broker tabs/workspaces: switching brokers saves old tabs under old key, loads new broker tabs.

---

## 11. SeeLang V2

Own scripting language for custom indicators/strategies in ChartSee. It replaced the paid-version language for legal/trademark reasons. Do not use the paid-version language name or the paid platform name in any source file.

- **Implementation:** `server/core/seelang.py` (Engine V2) + `server/Seelang-Golden-Tests-EngineV2.py` + `server/seelang_lib/*.see` (indicators, not hardcoded).
- **File extension:** `.see`. Header: `# @seelang=2` + `script "Name" on chart`.
- **Engine holds:** validator, line map, compile cache, exec, drawing, inputs, strategy, security, session, str/color/array, `nz` / `change` / `prev` / `valuewhen` / `barssince`, Wilder RSI, O(N) SMA/BB/ATR/valuewhen, barstate mode, `use` composition with dedup + cycle guard + source map.
- **Indicators are NOT hardcoded in `seelang.py`.** All custom indicators live as `.see` files in `seelang_lib/`. Users can edit `.see` files. Engine only provides the primitives.
- **V2 only — no backwards compat, no v1/v2/v3 fallback.** Old scripts must be rewritten as SeeLang V2.
- **Validator:** rejects `__` / `import` / `exec(` / `eval(` / `open(` / `getattr` etc. Allows `_temp` + `open[0]`.
- **Line map:** error = `… (SeeLang line N: <original line>)`, no fixed offset. For `use` files, error maps to the source `.see` file + line, not the composed line.
- **Security:** v1 fallback+warning, v2 error. `security_multi` explicit lengths `[('ema',50), ('rsi',14)]`.
- **Apex (current app):** `seelang_lib/SMC_Apex.see` = 1 attach. Core = Sweep / Shift / FVG / OB / PD / Plan. QML/QMC = QML / QMC. Lifecycle = next, as a module inside Apex, not a separate attach.

---

## 12. Hard rules (do not break)

1. **NEVER** put competitor charting platform names or the paid-version scripting language name in any source file (`.html` / `.js` / `.py` / `.bat`). Docs avoid them too.
2. **Never send a live MT5 order** without the user's explicit confirmation in that turn.
3. **Never read `.env`.** Use `.env.example.txt` as the template reference.
4. **Times auto-detected via `Intl`** in the frontend. No hardcoded timezone in chart code. Session logic uses exchange time.
5. **Root-cause before coding.** No repeated patching of symptoms.
6. **Be direct and critical, not agreeable.** If the user's approach is wrong, say so and propose the correct fix.
7. Order panel hidden by default; shown only on click. No scrollbar when replay is active. Keep the GUI clean and readable. `#left` stays hidden.
8. **Work only in this chat:** user uploads files, assistant returns fixed files, user replaces them in `C:\ChartSee`. No Kilo Code / Cline / Continue / Qwen.
9. After a fix, explain what it can do now and how to verify it.
10. **SeeLang V2 only.**
11. **Per-broker tabs + Workspaces are separate, never global.** XM and HFM each keep their own tabs + Workspaces. New tab 0-clean, saved Workspace restores state.
12. **One baseline, one live folder.** `C:\ChartSee` is live. GitHub `main` baseline `fa33754` is not overwritten. Fixes go to working branch only, after local PASS. No push until local passes smoke test.
13. **One locked fix per chat, max 1 fix per chat.** When a fix passes, close the chat and start a new chat with README + live files + handoff prompt. Never trust chat copies — live files on disk are ground truth. Chat context is limited, memory saves a summary, not full code.
14. **No Import / converter, no banned words.** No Import Old Script button, no converter, no paid-platform / paid-language names in any source file. No backwards compat, no fallback, no hardcoded indicators in `seelang.py`. Indicators are `.see` files in `seelang_lib/`.
15. **SeeLang base = language, not template.** No SMC / OB / sweep / Plan definitions in `seelang.py`. New file starts blank. Basic indicators are optional deletable examples. Apex is one opinion, not the base.

---

## 13. Working with the AI assistant (workflow)

1. User uploads the current files to the chat.
2. Assistant reads them, does root-cause analysis **before** coding.
3. Assistant returns fixed files.
4. User downloads, replaces in `C:\ChartSee\frontend` (or `server/`), hard-refreshes (Ctrl+F5).
5. User reports errors with: what was clicked, what was expected, what happened, console errors, screenshot.
6. Assistant iterates.

Before returning files, the assistant verifies: `node --check` for JS, Python syntax check for `.py`, `python server/Seelang-Golden-Tests-EngineV2.py` for SeeLang V2.

**New chat handoff (after every PASS):** user starts a new chat with: (1) this README, (2) the live files the next fix touches (e.g. for SeeLang: `server/main.py` + `server/core/seelang.py` + `server/seelang_lib/*.see`), (3) the handoff prompt the assistant gave at the end of the previous chat. The assistant must read the live files, not chat copies, before coding.

---

## 14. Known issues & pending items

- Replay capped at 2000 bars (raise in Roadmap step 4).
- BOS spam / indicator logic: BOS firing too often, overlapping labels. Needs threshold / confirmation / HTF review before Stage 2 — now covered by Apex Core (Sweep / Shift with ATR + displacement), not by a separate BOS file.
- Step 2 Workspace reload: verify after P8.3 — saved Workspace restores 1+5, new tab stays 0-clean.
- Deferred (later): Undo toast on Connect, per-row quick-connect, Settings auto-launch toggle.
- Cross-platform installer (Windows / macOS / iOS / Android) — only after full build. Icon must be a 32038-byte BMP-format `.ico` generated locally; backend sidecar must auto-start.

---

## 15. Versioning / cache-busting

Frontend files carry `?v=P8.6-2026-12-11` on script/link tags, plus the same stamp in `08-Init.js` (`window.CHARTSEE_FRONTEND_VERSION`) and in `03-Tabs.js` (`window.CHARTSEE_TABS_VERSION`). **All files in one change set must share the same `?v=`** — mixed `?v=` caused P8.3: browser loaded wrong JS + cached error. Bump the suffix on every frontend change set and keep all stamps in sync. After replacing files, Ctrl+F5.

---

## 16. Security notes

- Credentials encrypted with DPAPI on Windows. Never log passwords. Never return them from the API.
- PIN gates live trading; demo by default.
- `.env` holds secrets — never read, share, or commit it.
- API token (if set) travels via header; dev mode leaves it unset.
- SeeLang scripts cannot access credentials or Python builtins — validator + restricted `__builtins__` + no `import` / `exec` / `eval` / `open(` / `getattr`.
