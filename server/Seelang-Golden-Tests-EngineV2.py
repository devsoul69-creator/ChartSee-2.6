# SeeLang Engine V2 Golden Tests - use / composition - one attach, one exec, one panel
# Run from C:\ChartSee\server: python Seelang-Golden-Tests-EngineV2.py
import pathlib, sys, random, math, time, shutil
def _load_engine():
    here = pathlib.Path(__file__).parent
    for p in [here/"core"/"seelang.py", here/"seelang.py", here.parent/"server"/"core"/"seelang.py", pathlib.Path.cwd()/"core"/"seelang.py"]:
        if not p.exists(): continue
        try:
            import importlib.util
            spec = importlib.util.spec_from_file_location("seelang_v2_test", str(p))
            mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
            print(f"Engine: {p}"); return mod.run_seelang
        except Exception as e: print(f"Engine SKIP {p}: {e}"); continue
    raise SystemExit("No engine found")
run = _load_engine()
def _load(name):
    here = pathlib.Path(__file__).parent
    for p in [here/"seelang_lib"/name, here/name, pathlib.Path.cwd()/"seelang_lib"/name, pathlib.Path.cwd()/name]:
        if p.exists(): print(f"File: {p}"); return p.read_text()
    raise SystemExit(f"{name} not found")
core = _load("SMC_Apex_Core.see")
qml = _load("SMC_Apex_QML_QMC.see")
apex = _load("SMC_Apex.see")
def _cc(closes):
    return [{"open":c,"high":c+0.4,"low":c-0.4,"close":c,"time":1700000000000+i*60000,"volume":100} for i,c in enumerate(closes)]
def _rand(n,seed):
    random.seed(seed); out=[]; price=100.0
    for i in range(n):
        price+=random.uniform(-0.6,0.7)+math.sin(i/18.0)*0.25
        out.append(price)
    return _cc(out)
modules={"SMC_Apex_Core": core, "SMC_Apex_QML_QMC": qml}
candles=_rand(500,7)
passed=0; failed=0
def _check(name,cond,detail=""):
    global passed, failed
    if cond: print(f"PASS {name}"); passed+=1
    else: print(f"FAIL {name} {detail}"); failed+=1
o_core=run(core, candles, mode="backtest", entry_name="SMC_Apex_Core.see")
_check("T1 Core standalone labels", len(o_core.get("label_objs",[]))>0, f"labels={len(o_core.get('label_objs',[]))}")
_check("T1 Core standalone 1 table", len(o_core.get("table_objs",[]))==1, f"tables={len(o_core.get('table_objs',[]))}")
_check("T1 Core 27 inputs", len(o_core.get("inputs",[]))==27, f"inputs={len(o_core.get('inputs',[]))}")
o_qml=run(qml, candles, mode="backtest", entry_name="SMC_Apex_QML_QMC.see")
_check("T2 QML standalone labels", len(o_qml.get("label_objs",[]))>0, f"labels={len(o_qml.get('label_objs',[]))}")
_check("T2 QML standalone 1 table", len(o_qml.get("table_objs",[]))==1, f"tables={len(o_qml.get('table_objs',[]))}")
t0=time.time(); o_apex=run(apex, candles, mode="backtest", modules=modules, entry_name="SMC_Apex.see"); dt=time.time()-t0
_check("T3 Apex labels = Core+QML", len(o_apex.get("label_objs",[]))==len(o_core.get("label_objs",[]))+len(o_qml.get("label_objs",[])), f"Apex {len(o_apex.get('label_objs',[]))} vs {len(o_core.get('label_objs',[]))}+{len(o_qml.get('label_objs',[]))}")
_check("T3 Apex 1 table unified", len(o_apex.get("table_objs",[]))==1, f"tables={len(o_apex.get('table_objs',[]))}")
_check("T3 Apex 35 inputs dedup", len(o_apex.get("inputs",[]))==35, f"inputs={len(o_apex.get('inputs',[]))}")
_check("T3 Apex used modules", set(o_apex.get("used_modules",[]))=={"SMC_Apex_Core","SMC_Apex_QML_QMC"}, f"used={o_apex.get('used_modules')}")
from collections import Counter
_names=[x["name"] for x in o_apex.get("inputs",[])]
_check("T3 Apex no dup input names", len(_names)==len(set(_names)), f"dups={[k for k,v in Counter(_names).items() if v>1]}")
# No-repaint with margin (exclude last 20 confirming bars)
full=_rand(100,7); trunc=full[:99]
o_full=run(apex, full, mode="backtest", modules=modules, entry_name="SMC_Apex.see")
o_trunc=run(apex, trunc, mode="backtest", modules=modules, entry_name="SMC_Apex.see")
lf=sorted([(x.get("index"),x.get("text")) for x in o_full.get("label_objs",[]) if x.get("index",999)<80])
lt=sorted([(x.get("index"),x.get("text")) for x in o_trunc.get("label_objs",[]) if x.get("index",999)<80])
_check("T4 Apex no repaint margin 80", lf==lt, f"{len(lf)} vs {len(lt)} diff={set(lf)^set(lt)}")
c2000=_rand(2000,7); t0=time.time(); o2000=run(apex, c2000, mode="backtest", modules=modules, entry_name="SMC_Apex.see"); dt2=time.time()-t0
_check("T5 Apex 2000 <0.5s", dt2<0.5, f"{dt2:.3f}s")
try:
    run('use "A"', candles[:50], mode="backtest", modules={"A": 'use "B"\nx=1', "B": 'use "A"\ny=2'})
    _check("T6 Cycle guard", False, "no error")
except Exception as e:
    _check("T6 Cycle guard", "cycle" in str(e).lower(), str(e))
try:
    run('use "NoSuch"', candles[:50], mode="backtest", modules={})
    _check("T7 Missing module", False, "no error")
except Exception as e:
    _check("T7 Missing module", "not found" in str(e).lower(), str(e))
o_dedup=run('apex_mode = True\nuse "SMC_Apex_Core"\nuse "SMC_Apex_Core"\nx=1', candles, mode="backtest", modules=modules)
_check("T8 Dedup use twice", len(o_dedup.get("label_objs",[]))==len(o_core.get("label_objs",[])) and len(o_dedup.get("used_modules",[]))==1, f"labels={len(o_dedup.get('label_objs',[]))} used={o_dedup.get('used_modules')}")
big="\n".join([f"v{i} = {i} + 1" for i in range(10000)])
t0=time.time(); o_big=run('use "BigMod"\nresult = v9999', candles[:100], mode="backtest", modules={"BigMod": big}); dt3=time.time()-t0
_check("T9 10k lines via use", o_big.get("expanded_lines",0)>=10000 and dt3<0.5, f"expanded={o_big.get('expanded_lines')} {dt3:.3f}s")
try:
    run('use "BadMod"', candles[:50], mode="backtest", modules={"BadMod": 'x=1\nbad_undefined_xyz + 1\n'})
    _check("T10 Source map", False, "no error")
except Exception as e:
    _check("T10 Source map BadMod line 2", "BadMod.see" in str(e) and "line 2" in str(e), str(e))
_check("T11 Unique names", not any(w in apex+core+qml for w in ["TradingView","Pine","pine","plotshape"]), "banned name")
print(f"\nEngine V2 golden: {passed} PASS, {failed} FAIL")
sys.exit(1 if failed else 0)
