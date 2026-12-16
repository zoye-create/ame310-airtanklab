"""Regression suite for the links between the player, research and the receiver."""
from pathlib import Path
import sys, os
from playwright.sync_api import sync_playwright
src=Path(sys.argv[1] if len(sys.argv)>1 else "VECTOR.html").resolve()
from samples import fixture
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--disable-webgl","--no-sandbox"])
    p=browser.new_page(offline=True,viewport={"width":1440,"height":900})
    p.set_default_timeout(4000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(src.as_uri())
    ev,q=p.evaluate,p.locator
    ev(fixture)
    p.reload()
    q("nav [data-act='go:studies']").click()
    for mid,station,expected in [(6,"Rankine ground power","MW"),(13,"Polytropic compression","J per stroke"),(10,"Two-stage air supply","kW"),(7,"Insulated receiver","kPa")]:
        q("#msMission").select_option(str(mid))
        q(".msRelated").click()
        assert q(".vl-panel h2").inner_text()==station, errors
        assert expected in q(".linkedExperiment p").inner_text()
        before=q(".linkedExperiment p").inner_text()
        q("input[data-knob]").first.focus()
        q("input[data-knob]").first.press("Home")
        after=q(".linkedExperiment p").inner_text()
        assert before!=after,(mid,before,after)
        q(".linkedExperiment button").click()
        assert q("#msMission").input_value()==str(mid)
        print("Recalculation and return passed",mid,station)
    q("[data-study-air]").click()
    assert "8.213" in q(".linkedExperiment").inner_text()
    q("[data-l='go:validation']").click()
    assert "30 / 30" in q(".auditShelf summary").inner_text(),q(".auditShelf summary").inner_text()
    assert ev("""()=>{let v=JSON.parse(localStorage.getItem("ve2.trials4"))[0];v.values[1][1]="9e9 kPa";const z=MissionChecks.replay(v);return z.pass===z.n-1}""")
    print("30 full runs across 15 systems matched and deliberate data corruption detected")
    ev("VectorDeck.go('analysis')")
    q("[data-recent='1']").click()
    q("[data-act^='study:']").click()
    assert q("#msA").input_value()=="1" and q("#msB").input_value()=="0"
    assert not errors,errors
    print("Recorder selected a previous run as the model baseline")
    browser.close()
