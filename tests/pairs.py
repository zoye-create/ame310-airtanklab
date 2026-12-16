"""Exercise all cross-mission investigations using seeded records, including reversed pairs."""
import csv
import math
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from samples import fixture

source=Path(sys.argv[1] if len(sys.argv)>1 else "VECTOR.html").resolve()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--disable-webgl","--no-sandbox"])
    p=browser.new_page(offline=True,viewport={"width":1440,"height":900})
    p.set_default_timeout(4000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(source.as_uri())
    ev,q=p.evaluate,p.locator
    ev(fixture)
    p.reload()
    ev("VectorDeck.go('studies')")
    before=ev("localStorage.getItem('ve2.trials4')")
    visited=set()
    for mid in range(1,16):
        q("#msMission").select_option(str(mid))
        assert q(".msPair").is_visible(), (mid,errors)
        q(".msPair summary").click()
        options=q(".msCross select option").all_text_contents()
        for j,name in enumerate(options):
            q(".msCross select").select_option(str(j))
            other=ev("n=>ExamCases.find(c=>n.startsWith(c.name+' ·')).id",name)
            visited.add((mid,other))
            for key in ["Home","End"]:
                q(".msCross input").press(key)
                values=list(map(float,q(".msResults strong").all_text_contents()))
                assert len(values)==2 and all(math.isfinite(v) and v>=0 for v in values),(mid,j,key,values)
                if mid==12 and not j:
                    if key=="Home":vac=values
                    else:
                        assert abs(vac[0]-values[0]-176.4)<1.3 and abs(vac[1]-values[1]-176.4)<1.3,(vac,values)
                if mid==4 and not j:
                    assert abs(values[0]*(5 if key=="Home" else 20)-2980)<20
                if mid==7 and not j and key=="End":
                    assert abs(values[0]-10000*370/700)<1.
                if mid==1 and not j and key=="End":
                    assert abs(values[0]-.38)<.02 and values[1]==0
                if mid==10 and other==11 and not j and key=="End":
                    assert abs(values[1]-5/1.004)<.03
                if mid==14 and other==10 and not j and key=="End":
                    assert abs(values[1]-16)<.1
        assert not errors,errors
    assert len(visited)==24,visited
    print("12 pairs across 15 missions. All 24 directions, two trials per companion, slider limits and six physical comparisons passed.")
    q("#msMission").select_option("4")
    q(".msPair summary").click()
    q(".msCross h3").scroll_into_view_if_needed()
    if os.getenv("QA"):p.screenshot(path="/tmp/check8pair.jpg")
    with p.expect_download() as info:q(".msCross button").click()
    with open(info.value.path(),encoding="utf-8-sig") as f:
        rows=list(csv.reader(f))
    assert len(rows)==32 and all(len(r)==10 and r[0]=="predicted" for r in rows[1:]), rows[:2]
    assert rows[1][1]=="River Watch" and rows[1][4]=="Black Start"
    for w,h in [(320,568),(844,390),(1440,900)]:
        p.set_viewport_size({"width":w,"height":h})
        for mid in (4,9,10,12,13):
            q("#msMission").select_option(str(mid))
            q(".msPair summary").click()
            assert ev("()=>document.querySelector('.msWorkspace').scrollWidth<=document.querySelector('.msWorkspace').clientWidth+1"), (w,mid)
    assert before==ev("localStorage.getItem('ve2.trials4')")
    ev("()=>localStorage.setItem('ve2.trials4',JSON.stringify(JSON.parse(localStorage.getItem('ve2.trials4')).filter(t=>t.id===13)))")
    p.reload()
    ev("VectorDeck.go('studies')")
    assert q(".msModel").is_visible() and not q(".msPair").is_visible()
    assert not errors,errors
    print("CSV, small screens, unchanged originals and hidden comparisons without a second system passed.")
    browser.close()
