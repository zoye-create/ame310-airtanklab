"""Offline browser regression for display presets, input help and procedural audio.

Use CHROME_BIN to select Chromium and pass the HTML as the first argument
to exercise the standalone build. Playwright sees only a fresh offline profile.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "web" / "index.html"
# A passive tap on the final gain node samples actual audio, upstream of the
# browser's output device. The game still constructs all original audio nodes.
METER = """
const wire = AudioNode.prototype.connect;
AudioNode.prototype.connect = function(to, ...args) {
    if (to instanceof AudioDestinationNode) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 4096;
        wire.call(this, meter);
        const samples = new Float32Array(meter.fftSize);
        window.rms = () => {
            meter.getFloatTimeDomainData(samples);
            return Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length);
        };
    }
    return wire.call(this,to,...args);
};
"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROME_BIN") or os.getenv("CHROMIUM_PATH"),
        args=["--disable-webgl","--no-sandbox"],
    )
    page = browser.new_page(viewport={"width":1366,"height":768}, offline=True)
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.add_init_script(METER)
    page.goto(SOURCE.as_uri())
    page.set_default_timeout(5000)
    ev = page.evaluate
    def choose(sel):
        page.locator(sel).first.click()

    choose('[data-act="settings"]')
    choose('[data-pf-preview]')
    page.wait_for_function("window.rms && rms()>0.0001")
    for vehicle in ["jet", "boat", "car", "lander"]:
        peak = ev("""async kind=>{
            const values = [];
            for(let i=0;i<15;i++) {
                Radio.vehicle(kind,30,.80);
                await new Promise(resolve=>setTimeout(resolve,40));
                values.push(rms());
            }
            return Math.max(...values);
        }""", vehicle)
        assert 0.0001 < peak < 0.15, (vehicle,peak)
    print("Four procedural vehicle voices and the warning channel produced audio.")
    choose('[data-pf-level=eco]')
    choose('[data-pf-preset="Alerts only"]')
    choose('[data-pf-mute]')
    page.wait_for_timeout(600)
    assert ev("rms()") < 0.00001
    assert page.locator('[data-pf-preview]').is_disabled()
    page.keyboard.press('Escape')
    assert page.locator('.pfDialog').count()==0
    page.reload()
    page.keyboard.press('h')
    assert page.locator('.pfKeys').is_visible()
    choose('[data-pf-tab=Settings]')
    opt=ev("JSON.parse(localStorage.getItem('ve2.opt'))")
    assert opt["muted"] and opt["quality"]=="eco" and opt["alerts"]>0
    assert all(opt[k]==0 for k in ["engine","air","music","effects"])
    choose('[data-pf-reset]')
    page.locator('[data-pf-mix=engine]').press('ArrowRight')
    opt=ev("JSON.parse(localStorage.getItem('ve2.opt'))")
    assert opt["engine"]==39 and not opt["muted"] and opt["quality"]=="high"
    print("Mute, alert isolation, quality, defaults, keyboard input and reload passed.")
    for width,height in [(360,600),(390,840),(750,520),(870,650),(1366,768)]:
        page.set_viewport_size({"width":width, "height":height})
        for tab in ("Controls","Settings"):
            choose(f'[data-pf-tab={tab}]')
            assert ev("""Array.from(document.querySelectorAll('.pfDialog,.pfDialog *'))
                .every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+3)"""), (tab,width)
    assert not errors,errors
    print("Settings and controls fit 360, 390, 750, 870 and 1366 px wide screens.")
    browser.close()
