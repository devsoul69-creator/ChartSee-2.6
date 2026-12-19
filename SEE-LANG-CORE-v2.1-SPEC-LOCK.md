# SeeLang Core v2.1 Spec Lock

**Status:** LOCKED
**Version:** 2.1
**Date:** 2026-12-12
**Owner:** BRAIN. BUILD implements, BRAIN owns spec.
**File to save:** `SEE-LANG-CORE-v2.1-SPEC-LOCK.md` in `C:\ChartSee\`
**Rule:** No silent edits. Any change needs a v2.2 proposal, not an edit to this file. No Lifecycle code was allowed before this lock. Engine upgrade may now proceed as a separate fix, after Bat v2.6.2.

This spec is the gate for Phase 4. If BUILD finds a gap, BUILD flags drift and stops that area, it does not invent semantics.

## 1. File and header

- One logical indicator is one entry file plus modules via `use`. Modules are not separate indicators.
- File extension is `.see` only. Location is `server/seelang_lib/` only. No `.see` in server root or frontend.
- Encoding is UTF-8, line endings LF, no BOM. Max file size 1 MB. Max lines 20,000 per entry including modules.
- First line must be exactly the header for this version. If header is missing, or version is not 2.1, the file is rejected. No fallback, no auto migrate.
- Header value: `# @seelang=2.1`
- Order in file is fixed: header, then metadata, then `use` declarations, then inputs, then state, then hooks. Anything out of order is a parse error.

## 2. Metadata

Metadata is required, one block, after header, before `use`. Required fields and optional fields are locked as below.

| Field | Required | Meaning |
| --- | --- | --- |
| Name | Yes | Unique indicator name, no spaces in file name, display name may have spaces |
| Version | Yes | Semantic version of this `.see` file, for example 1.0.0 |
| Description | Yes | One sentence, what it does, no other language or platform names |
| Overlay | Yes | True means draw on price chart, false means separate pane |
| Category | Yes | One of: trend, oscillator, volume, structure, dashboard, multi-timeframe, utility |
| Author | No | Free text, optional |
| Changelog | No | List of version plus one line per version, for rollback |

A file with missing required metadata is rejected. A file with unknown metadata keys is rejected. No extra metadata is ignored silently.

## 3. Modules via `use`

- `use` declares one module. A module is a `.see` file in `server/seelang_lib/` or a subfolder of it.
- `use` must appear after metadata and before inputs. No `use` after inputs or inside hooks.
- No circular `use`. A uses B and B uses A is a validation error.
- A module cannot be attached on its own. Only the entry file attaches. A module cannot declare its own overlay, panel, or attach behavior.
- User may fork or swap one module. The entry still counts as one indicator, one attach, one panel.
- Split target is preserved as guidance, not enforced by engine: 80 percent tweak inputs, 15 percent fork or swap module, 5 percent write from scratch.
- A module may expose inputs, state, and hooks. Name collisions between entry and module are a validation error. No silent shadowing.

## 4. Keywords, types, operators

### Locked keywords

`indicator`, `input`, `use`, `var`, `const`, `if`, `else`, `for`, `while`, `return`, `true`, `false`, `na`, `and`, `or`, `not`, `onAttach`, `onInit`, `onBar`, `onTick`, `onInputChange`, `onDetach`, `onDestroy`

No other keyword may be used as a variable name. No new keyword may be invented by BUILD.

### Locked types

| Type | Meaning |
| --- | --- |
| Number | Decimal, price, level, value |
| Int | Whole number, length, index, count |
| Bool | True or false |
| String | Text, label text, panel name |
| Color | Hex color, with alpha allowed |
| Series number | Number per bar, history available |
| Series bool | Bool per bar |
| Bar | One bar: open, high, low, close, volume, time |
| Timeframe | Timeframe identifier, for example M5, M15, H1 |
| Box id | Handle for a box drawing |
| Line id | Handle for a line drawing |
| Label id | Handle for a label drawing |

All variables must have a declared type. No implicit type change. A number may not be assigned a string. A series may not be assigned a single number.

### Locked operators

- Arithmetic: `+`, `-`, `*`, `/`, `%`
- Comparison: `==`, `!=`, `<`, `<=`, `>`, `>=`
- Logical: `and`, `or`, `not`
- Assignment: `=` for assignment only. `==` for equality only. Mixing them is a type error.
- History access: series with bracket index, where 0 is current bar, 1 is previous closed bar. Future index, negative index, is a validation error.
- Precedence is fixed: brackets, then `not`, then `*` `/` `%`, then `+` `-`, then comparison, then `and`, then `or`, then `=`. No custom precedence.

## 5. Inputs

- Inputs are the only user-facing tuning. No user-facing constant may be hardcoded outside inputs.
- Each input declares: name, type, default, label, group, and for number and int: min, max, step.
- Allowed input types: number, int, bool, string, color, timeframe, options list.
- An input may declare show or hide toggle. A hidden input still keeps its value for persistence.
- Input names must be unique in entry plus all used modules. Duplicate input name is a validation error.
- Input change triggers `onInputChange`, then a full re-run on history. No partial re-run that leaves old drawings.
- Budgets are inputs, see Section 12. A user may lower a budget, never exceed hard cap.

## 6. Series and timeframe contract

- Engine provides these series for the attached tab and symbol: open, high, low, close, volume, time.
- Time is MYT, UTC+8, epoch seconds. All timestamps, sessions, and scheduling use MYT. No other timezone in engine.
- Bar 0 is current bar. Closed bars are history. Forming bar is current bar, not closed.
- No future access. Reading series with future index, or reading a bar that has not closed as if closed, is an error.
- Indicator declares timeframe behavior: single timeframe, or multi-timeframe.
- Multi-timeframe: indicator may request up to `maxTFs` additional timeframes. Higher timeframe bars must be aligned to chart bars. No lookahead from higher timeframe into current bar.
- Symbol translation, for example XAUUSD to GOLD#, is handled by backend, not engine. Engine sees a normalized symbol and never branches on broker name.
- No primary symbol, timeframe, or indicator style in spec or engine. All symbols, all timeframes.

## 7. Execution model: hybrid

- History phase: engine replays closed bars in order, oldest to newest, calling `onBar` once per closed bar.
- Live phase: after history, engine stays live. Each tick calls `onTick` for forming bar. When bar closes, engine calls `onBar` once for that bar.
- State persists across bars in one attach. State is per instance, never shared across tabs, brokers, or indicators.
- A variable declared with `var` persists. A variable declared with `const` never changes after `onInit`.
- Determinism: same bars plus same inputs plus same version equals same plots and drawings. No random, no wall clock except bar time, no network, no file access.
- Engine must never call a hook out of order. See Section 8 for order and permissions.

## 8. Lifecycle hooks: names, order, permissions

Hook names are locked. No alias, no extra hook, no renamed hook.

Order is fixed: `onAttach`, then `onInit`, then `onBar` for history, then live `onTick` and `onBar`, then `onInputChange` if inputs change, then `onDetach`, then `onDestroy`.

| Hook | When it runs | Can read series | Can plot | Can create drawings | Can modify state | Cannot do |
| --- | --- | --- | --- | --- | --- | --- |
| onAttach | Once, on attach, before history loads | No, history not loaded | No | No | Yes, allocate only | Read bars, plot, draw |
| onInit | Once, after history loads, before first onBar | Yes, history only | No | No | Yes | Plot, draw, access live tick |
| onBar | Once per closed bar | Yes, closed bars only | Yes | Yes | Yes | Access forming bar as closed, access future |
| onTick | Per tick, forming bar only | Yes, forming bar as forming | Yes, forming bar update only | Yes, update only, no new persistent drawing except update | Yes, forming state only | Create new persistent drawing, treat forming as closed |
| onInputChange | Once per input change, then full history re-run | Yes, after re-run starts | No, until re-run | No, old drawings cleared first | Yes, reset | Keep old drawings, keep stale state |
| onDetach | Once, on detach | No | No | No, delete only via cleanup | No | Plot, draw, read bars |
| onDestroy | Once, after detach, cleanup | No | No | No | No | Any engine call |

Stage 3 Lifecycle is a module inside Apex, not a separate attach. It uses the same hooks above. It does not add a new attach, panel, or entry.

## 9. Indicator API: attach, plot, panel

- One attach equals one instance, one exec, one panel. Attaching the same indicator twice creates two separate instances, no shared state.
- Attach requires: broker, workspace, tab, symbol, timeframe, inputs. Missing any one is a validation error.
- Overlay true means draw on price chart. Overlay false means draw in its own pane. Overlay cannot change after attach, except by detach and re-attach with new inputs.
- Plot types allowed: line, histogram, area, dots. No other plot type.
- A plot must declare a name, a series, a color input, and a width input. No plot without a name.
- Detach removes the panel, clears drawings for that instance, releases state, and calls `onDetach` then `onDestroy`. Detach must be safe to call twice.
- Re-attach after detach starts clean. No leftover state from previous attach.

## 10. Builtins: exact list

Only these builtins exist in v2.1. No other builtin may be used. BUILD must not add a builtin without a v2.2 spec change. Users cannot write their own version of a builtin from scratch. In particular, users must use built-in `_ema()`, not a custom `my_ema()`.

### Series and bar builtins

| Builtin | Inputs | Output | Notes |
| --- | --- | --- | --- |
| open, high, low, close, volume, time | None, series for current tab | Series | Current tab series only |
| bar_index | None | Int | 0 for first history bar, increments per closed bar |
| is_new_bar | None | Bool | True only on first tick of a new bar |

### Math builtins

| Builtin | Inputs | Output | Notes |
| --- | --- | --- | --- |
| _ema | Series, length int | Series | Length must be 1 to 500, length is input or const |
| _sma | Series, length int | Series | Same length rule as _ema |
| _rsi | Series, length int | Series | Output 0 to 100 |
| _atr | Length int | Series | Uses high, low, close of current tab |
| _highest | Series, length int | Series | Highest in window, no future |
| _lowest | Series, length int | Series | Lowest in window, no future |
| _sum | Series, length int | Series | Sum in window |
| _avg | Series, length int | Series | Average in window |
| _abs | Number | Number | Absolute value |
| _min | Number, number | Number | Smaller of two |
| _max | Number, number | Number | Larger of two |
| _round | Number, decimals int | Number | Round to decimals |
| _floor | Number | Int | Floor |
| _ceil | Number | Int | Ceiling |

### Time builtins, MYT only

| Builtin | Inputs | Output | Notes |
| --- | --- | --- | --- |
| bar_time | None | Int, epoch seconds MYT | Time of current bar |
| bar_hour_myt | None | Int | Hour 0 to 23 in MYT |
| bar_day_myt | None | Int | Day 1 to 31 in MYT |

No other timezone builtin exists.

### Drawing builtins

| Builtin | Inputs | Output | Notes |
| --- | --- | --- | --- |
| box_new | Time 1, price 1, time 2, price 2, color, border, fill | Box id | Times are bar times, prices are numbers |
| box_update | Box id, new times and prices, color | Bool | True if found, false if not found |
| box_delete | Box id | Bool | True if deleted |
| line_new | Time 1, price 1, time 2, price 2, color, width, style | Line id | Style from locked list: solid, dashed, dotted |
| line_update | Line id, new points, color, width, style | Bool | Same as box_update |
| line_delete | Line id | Bool | Same as box_delete |
| label_new | Time, price, text, color, size, alignment | Label id | Size from locked list, alignment left, center, right |
| label_update | Label id, new time, price, text, color | Bool | Same as box_update |
| label_delete | Label id | Bool | Same as box_delete |
| delete_all_drawings | None | Bool | Deletes only this instance drawings |

Drawing IDs are unique per instance. Reusing an ID from another instance is an error. Duplicate creation with same ID replaces in place, never appends a second copy.

### Utility builtins

| Builtin | Inputs | Output | Notes |
| --- | --- | --- | --- |
| is_na | Value | Bool | True if value is na |
| nz | Value, fallback | Same type as value | Returns fallback if value is na |

No file, network, order, or broker builtin exists in v2.1. Order execution, paper trading, and auto-trade are Phase 6, not in this spec.

## 11. Drawing and plot rules

- Time is source of truth. Drawing points are time and price, epoch seconds plus price. Bar index is derived, never persisted.
- Drawings stay anchored to price and time, not pixels, on zoom, pan, resize, and broker switch.
- A drawing created in `onBar` is persistent. A drawing touched in `onTick` may only update forming state, not create a new persistent drawing.
- On input change, all drawings for that instance are cleared, then history re-runs. No stale drawing survives an input change.
- On detach, all drawings for that instance are deleted. No orphan drawing remains.

## 12. Budgets and limits

Budgets are inputs. User may lower them, never exceed hard cap. Exceeding hard cap is a validation error, not a silent clamp.

| Budget | Default | Hard cap | On exceed |
| --- | --- | --- | --- |
| maxBars | 2000 | 10000 | Reject attach |
| maxBoxes | 100 | 500 | Runtime error, stop instance, report line |
| maxLines | 100 | 500 | Runtime error, stop instance, report line |
| maxLabels | 100 | 500 | Runtime error, stop instance, report line |
| maxTFs | 1 | 4 | Reject attach |

Engine must count drawings per instance, not globally. Engine must enforce maxBars before history replay. Engine must not silently drop the oldest drawing to stay under budget.

## 13. Error, validation, determinism, sandbox, source map

### Validation phases, in order

- Phase 1, Parse: header, metadata, syntax, `use` order. Any error stops attach.
- Phase 2, Type: variable types, builtin signatures, input types. Any error stops attach.
- Phase 3, Budget: budgets against hard caps, timeframe count, file size. Any error stops attach.
- Phase 4, Runtime: drawing budget, series access, hook permission. Any error stops that instance, reports line, leaves other instances running.

### Error model

- Every error must report: file name, line, column, module name if in a module, error category, and one clear message.
- Categories are locked: Parse, Metadata, Type, Budget, Runtime, Sandbox.
- No silent fail. No silent clamp. No silent ignore of unknown key.
- On runtime error, instance stops, panel shows error, drawings for that instance are kept as last good state, no partial new drawing is kept.

### Determinism and sandbox

- Same bars plus same inputs plus same version equals same output.
- No random, no wall clock except bar time, no file IO, no network, no eval, no global mutation, no access to other tabs, brokers, or indicators.
- No access to credentials, token, PIN, or `.env`. Engine never reads those.
- Source map: every runtime error maps to `.see` file, line, column. Errors in a module report the module file and line, not the entry file line.

## 14. Integration: attach, per-broker, persistence

- Attach key is broker plus workspace plus tab plus indicator name plus version. No global key.
- Tabs, Workspaces, favourites, symbols, indicators, drawings are per-broker, never global. Switching broker restores that broker state.
- Persistence saves: inputs, indicator version, drawings for that instance, panel state. Persistence is per-broker, per-workspace, per-tab.
- On reload, engine restores inputs and drawings, then re-runs history. If version changed, engine reports version mismatch and asks for re-attach with new version, it does not auto migrate old state.
- Backend serves candles and ticks. Frontend calls engine through `src/shell/init.js` injection only. No module calls fetch or storage directly. No globals, no `window` access inside modules.

## 15. Versioning and backwards compat

- No backwards compat for v1, v2, v3. A file with header other than `# @seelang=2.1` is rejected.
- `.see` version field tracks file version. Library shows version, changelog, rollback. Rollback means re-attach with older `.see` version, not auto downgrade of state.
- Engine version is 2.1. Engine must reject any `.see` that declares a higher engine version.

## 16. Conformance: must PASS before Phase 4 exit

Conformance is 4 small `.see` files plus Apex. Each must attach as 1, 1 panel, pass budgets, pass determinism, and run with zero Apex code if non-SMC.

- S and R primitive: draws boxes for support and resistance, uses `onBar`, respects `maxBoxes`, detaches clean.
- Oscillator primitive: uses `_rsi` or `_ema`, plots in separate pane, overlay false, respects `maxBars`.
- Dashboard primitive: uses labels only, respects `maxLabels`, no price drawing.
- Multi-timeframe primitive: requests 1 higher timeframe, respects `maxTFs`, no lookahead, same output on re-run.
- Apex: remains one app, Core plus QML and QMC plus Lifecycle modules via `use`, attaches as 1, 1 panel. Stage 3 Lifecycle is a module inside Apex, not a separate attach.

If any conformance file fails, Phase 4 does not exit.

## 17. Neutrality and scope guard

- Engine stays neutral. No OB, sweep, Plan, SMC, QML, QMC, or any strategy dogma in `seelang.py`. Those belong in `.see` apps, not engine.
- Freedom test: a non-SMC indicator must run with zero Apex code. If it cannot, engine is not neutral.
- No converter, no other scripting language names in source. SeeLang only, `.see` only.
- No order, no risk, no backtest in v2.1 engine. Those are Phase 5 and Phase 6.
- No Future item is in this spec. No Watchlist Groups, Economic Calendar, Killzones, Risk Calculator, Community Library, Cloud Sync, Mobile Gestures, Accessibility, DOM, Multi-Monitor, AI Assistant, Themes Marketplace.

## 18. Change control

- This file is LOCKED. BUILD implements it. BRAIN owns it.
- If docs disagree with live files on implementation detail, live files win and drift is flagged. Docs win for scope and rules.
- Any spec gap found by BUILD must be flagged as drift, with file and line, not fixed by inventing a new builtin, hook, or keyword.

## HANDOFF update after this delivery

**Current fix:** SeeLang Core v2.1 Spec Lock
**Owner:** BRAIN
**Status:** Delivered, awaiting your confirm LOCKED. Do not start engine code until you confirm.
**Last BUILD output:** None yet.
**BRAIN review:** No BUILD output to review.
**Next fix:** Bat v2.6.1 to v2.6.2, 5 fixes only from Prompts file. Files BUILD will need: `ChartSee-Dev-Start-v2.6.1.bat` on disk, or `ChartSee-Dev-Start-v2.6.bat` if v2.6.1 still missing, plus Prompts file bat fixes list, plus updated HANDOFF. Smoke: bat prints 23 files checked, importmap RW1 present, Backend UP, opens `http://127.0.0.1:8000/`, XM 2 tabs, candles draw, XM to HFM switch restores per-broker tabs, missing `.see` gives WARN not FAIL, no PIN printed.