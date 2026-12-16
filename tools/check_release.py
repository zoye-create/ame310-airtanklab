"""Rebuild and check the self-contained game from a clean checkout.
Set CHROME_BIN to the path to a Chromium binary, or install Playwright Chromium.
Pass test names to run just those cases. Results are written in results/.
"""
from pathlib import Path
import os,sys,subprocess

root=Path(__file__).resolve().parents[1]
os.chdir(root)
os.makedirs("results",exist_ok=True)
python=sys.executable
subprocess.run([python,"build_offline.py"],check=True)
if "CHROME_BIN" in os.environ:
    os.environ.setdefault("CHROMIUM_PATH",os.environ["CHROME_BIN"])
def node(name,*a):return ["node","tests/"+name+".js",*a]
def py(name,*a):return [python,"tests/"+name+".py",*a]
cases={n:node(n) for n in "fit pistons steam tanks aero flyoff sprint ghost boat lander handling runout calibration dispatch".split()}
cases["airframe"]=node("flight","--record")
for name in "home_ui catalog browser fit_play flow motor_fill cylinder_ui start_ui stroke_ui retry trial_feedback recorder coast_ui course_ui preferences flyoff_ui flyoff_projection analysis_ui lab_ui lab_flow thermo navigation tools_ui standalone_jet showroom scenery countdown dock station ocean_ui studies reserve tuning links finishes lunar_ui pairs".split():
    inputs=["VECTOR.html"] if name in "browser course_ui preferences fit_play retry trial_feedback flow coast_ui motor_fill cylinder_ui stroke_ui lab_flow scenery dock station countdown ocean_ui studies reserve tuning links finishes lunar_ui pairs".split() else []
    cases[name]=py(name,*inputs)
fail=[]
names=sys.argv[1:] or list(cases)
for name in names:
    cmd=cases[name]
    with open(Path("results",name+".txt"),"wb") as f:
        r=subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT)
    print("pass" if r.returncode==0 else "FAIL",name,flush=True)
    if r.returncode:fail.append(name)
print(len(names)-len(fail),"of",len(names),"passed")
if fail: sys.exit("Review "+", ".join(fail))
