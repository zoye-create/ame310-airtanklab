"""Check the all-mission studies with deterministic recordings and independent numeric checks.
Usage: CHROME_BIN=/path/to/chromium python tests/studies.py [VECTOR.html]
"""
import csv
import math
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "web/index.html"
from samples import fixture
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--no-sandbox","--disable-webgl"])
    p = browser.new_page(offline=True, viewport={"width":1440,"height":900})
    p.set_default_timeout(4000)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.goto(target.as_uri())
    ev,q=p.evaluate,p.locator
    ev("VectorDeck.action('study:7')")
    assert q(".msEmpty").is_visible() and q("#msRange").count()==0
    q("[data-study-start]").click()
    assert q(".opPreview h1").inner_text()=="Storm Shelter"
    ev(fixture)
    p.reload()
    ev("VectorDeck.go('studies')")
    assert q(".msModel").is_visible(),errors
    before=ev("localStorage.getItem('ve2.trials4')")
    def mission(i):
        q("#msMission").select_option(str(i))
        assert not errors,errors
    def what(v):
        ev("""v=>{const r=document.querySelector('#msRange');r.value=v;r.dispatchEvent(new Event('input'))}""",v)
        return float(q(".msProbe strong").inner_text().split()[0])
    def limits():
        return [float(q('#msRange').get_attribute(k)) for k in ("min","max")]
    def csv_export():
        with p.expect_download() as dl:
            q("[data-study-export]").click()
        with dl.value.path().open(newline="") as stream:
            return list(csv.DictReader(stream))
    cases=0
    for i in range(1,16):
        mission(i)
        assert "Checkpoint" in q('.msCompare').inner_text()
        assert q("#msA").input_value()=="0" and q("#msB").input_value()=="1"
        assert q(".msChart .msA").count()==q(".msChart .msB").count()==1
        for x in q("#msInput option").all_text_contents():
            q("#msInput").select_option(label=x)
            options=ev("Array.from(document.querySelectorAll('#msOutput option'),o=>o.value)")
            for index in options:
                q("#msOutput").select_option(index)
                for v in limits():
                    assert math.isfinite(what(v))
                    assert not any(k in q(".msModel").inner_text() for k in ["undefined","NaN","Infinity"])
                cases+=1
        assert not errors,errors
    print("All 15 missions and",cases,"sweep and reading combinations at both endpoints passed.")
    mission(7)
    assert what(8.213)==4.286
    q("#msRange").press("ArrowLeft")
    assert q("#msRange").input_value()=="8.212"
    q("#msOutput").select_option("0")
    q("#msExact").fill("8.213")
    q("#msExact").press("Enter")
    assert q("#msRange").input_value()=="8.213"
    assert q(".msProbe strong").inner_text()=="10.000 MPa"
    assert what(8.213)==10
    q("#msB").select_option("2")
    assert q(".msB .msState strong").inner_text()=="Passed"
    q(".msDots button").first.click()
    assert q("#msA").input_value()=="2" and q("#msB").input_value()=="0"
    assert float(q("#msRange").input_value())==8.213
    data=csv_export()
    assert len(data)==10003
    assert [r["source"] for r in data[:3]]==["recorded","recorded","predicted"]
    assert data[0]["Checkpoint"]=="3" and data[2]["Checkpoint"]==""
    assert all(not row["score"] and not row["elapsed_s"] for row in data[2:])
    assert float(data[8215]["Air admitted (kg)"])==8.213
    assert abs(float(data[8215]["2 · Cold pressure (MPa)"])-(1+8.213*.287*400/200)*.75)<1e-9
    print("Pressure resolution, legacy trial recovery and 10,001-row model export passed.")
    mission(6)
    q("#msA").select_option("2")
    assert q("#msInput option").count()==1 and "Timed out" in q(".msA .msState").inner_text()
    q("#msA").select_option("0")
    q("#msInput").select_option("1")
    q("#msOutput").select_option("2")
    assert what(31)>what(30)
    mission(13)
    assert what(3)==47.0 and what(4.5)==70.5
    q("[data-study-reset]").click()
    assert q("#msRange").input_value()=="3"
    mission(14)
    assert what(20)>what(10) and what(20)>what(34)
    assert before==ev("localStorage.getItem('ve2.trials4')")
    for width,height in [(1440,900),(900,450),(540,320),(390,844),(320,568)]:
        p.set_viewport_size({"width":width,"height":height})
        mission(6)
        assert ev("""[...document.querySelectorAll('.msWorkspace,.msWrap,.msModel,.msCompare')].every(e=>
        e.scrollWidth<=e.clientWidth+1)"""),(width,height)
        assert q(".msChart svg").is_visible()
    q("[data-study-air]").click()
    assert ev("document.body.dataset.page")== "investigations"
    ev("VectorDeck.action('study:6')")
    q("[data-study-check]").click()
    assert ev("document.body.dataset.page")== "validation"
    assert not errors, errors
    print("Partial trials, Rankine coupling, V12 power, nozzle optimum, layout and navigation passed.")
    browser.close()
