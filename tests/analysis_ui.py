"""End-to-end recorder tests against real Flight samples and mock shell callbacks.
Use with Playwright. CHROMIUM_PATH selects an existing Chromium installation.
"""

import csv
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

WEB = Path(__file__).resolve().parents[1] / "web"
HARNESS = """<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="analysis.css">
<main id="surface" class="v-analysis"></main>
<script src="thermo.js"></script><script src="flight.js"></script><script src="analysis.js"></script>
<script>
const el=document.querySelector('main');
const api={
 runs:[],go(){},toast(){},
 replay:(run,index)=>window.replayIndex=index,
 branch:(run,index)=>window.branchIndex=index
};
let dispose=Analytics.mount(el,api);
function flights(){
 dispose();
 api.runs=[0,.2,.5].map((startHeading,i)=>{
  const c={...Thermo.base,startAlt:1100-i*240,startHeading};
  const u={...Thermo.controls,charge:true,sensor:true};
  const f=Flight.start(c,u,'air'),rows=[];
  for(let j=0;j<=3600;j++){
   u.roll=Math.sin(j*.0018)*.8;
   if(j%20===0)rows.push(Flight.sample(f,u));
   Flight.step(f,c,u,1/60);
  }
  return {rows,c,name:'Flight '+(i+1),isBench:false,outcome:'Research'};
 });
 dispose=Analytics.mount(el,api);
}
</script>"""


def test_recorder():
    with sync_playwright() as pw, TemporaryDirectory() as root:
        doc = Path(root) / "recorder.html"
        doc.write_text(
            HARNESS.replace("<meta", f'<base href="{WEB.as_uri()}/"><meta'),
            encoding="utf8",
        )
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(doc.as_uri())
        assert page.locator(".vx-source").count() == 2
        assert "696.9 kPa" in page.locator(".vx-summary").first.inner_text()
        with page.expect_download() as download:
            page.click('[data-action="csv"]')
        with download.value.path().open(encoding="utf8", newline="") as stream:
            rows = list(csv.DictReader(stream))
        assert len(rows) == 481
        assert abs(float(rows[-1]["time"]) - 120) < 1e-8
        assert float(rows[-1]["config.eta"]) == 0.8
        assert rows[-1]["stages.2.name"] == "Compressor"
        assert abs(float(rows[-1]["err"])) < 1e-5
        page.click('[data-side="2"]')
        page.click('[data-part="aux"]')
        page.select_option(".vx-process select", "flow")
        page.click('[data-trace="kw"]')
        assert page.input_value(".vx-history select") == "kw"
        page.click(".vx-history canvas")
        page.click('[data-action="branch"]')
        assert 0 < page.evaluate("branchIndex") < 480
        page.click('[data-tab="2"]')
        assert "Entropy generation" in page.locator(".vx-balance").text_content()
        page.evaluate("flights()")
        page.click('[data-action="add"]')
        assert page.locator(".vx-source").count() == 3
        page.click('.vx-event:has-text("First collection")')
        page.click('[data-action="replay"]')
        assert page.evaluate("api.runs[0].rows[replayIndex].collecting")
        assert not page.evaluate("api.runs[0].rows[replayIndex-1].collecting")
        page.click('[data-side="2"]')
        for key in [
            "intake",
            "compressor",
            "heater",
            "turbine",
            "nozzle",
            "aux",
            "tank",
            "payload",
        ]:
            page.click(f'.vx-map [data-part="{key}"]')
            assert page.locator(".vx-equation").count() >= 2
            assert "NaN" not in page.locator(".vx-explain").inner_text()
        for diagram in ["Ts", "hs", "Pv", "Ph", "map", "PV", "flow"]:
            page.click('[data-tab="0"]')
            page.select_option(".vx-process select", diagram)
            page.click(".vx-process canvas")
        page.click('[data-side="1"]')
        page.click(".vx-chart canvas")
        page.click('[data-action="play"]')
        page.wait_for_timeout(180)
        page.click('[data-action="play"]')
        page.set_viewport_size({"width": 390, "height": 820})
        assert page.locator(".vx-analyst").evaluate(
            "(x)=>x.scrollWidth<=x.clientWidth+1"
        )
        page.evaluate("dispose()")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    test_recorder()
    print("Recorder and inspector assertions passed.")
