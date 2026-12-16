"""Run CHROME_BIN=/path/to/chromium python tests/scenery.py [VECTOR.html].

Exercise the actual Night Shift renderers offline. coast_ui.py separately
covers driving and post-finish controls through the full UI.
"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "web/index.html"
districts = {110: "Night Shift", 910: "Harbor Bridge", 1400: "Midtown", 1950: "Blue Tunnel", 2420: "Port Meridian"}

SETUP = """mode => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647';
    document.body.appendChild(host);
    let renderer;
    const Renderer = THREE.WebGLRenderer;
    THREE.WebGLRenderer = class extends Renderer {
        constructor(...args) { super(...args); renderer = this; }
    };
    const chase = createChase(host, mode);
    THREE.WebGLRenderer = Renderer;
    const sample = document.createElement('canvas');
    const ctx = sample.getContext('2d', {willReadFrequently:true});
    sample.width = 320;
    sample.height = 180;
    let prev;
    window.sceneryFrame = ([d, view]) => {
        const after = d >= 700;
        const state = Sprint.state({pressure:3, volume:50, rate:20});
        Object.assign(state, {d, x:0, time:d/42, after, afterTime:Math.max((d-700)/42,0),
            over:after, win:after, speed:44, intro:1, steer:0, rivalD:d+75, rivalSpeed:43, view});
        chase.draw(state, .12);
        const nodes = host.querySelectorAll('canvas');
        if (nodes.length !== 1) throw Error('Unexpected chase canvas count ' + nodes.length);
        // Capture immediately, before WebGL discards the drawing buffer.
        ctx.drawImage(nodes[0], 0, 0, sample.width, sample.height);
        const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
        let delta = 0;
        if (prev) for (let i=0;i<pixels.length;i++) delta += Math.abs(prev[i]-pixels[i]);
        prev = pixels;
        return {district:driveDistrict(d), delta:delta / (pixels.length * .75 * 255),
            gpu:renderer ? {...renderer.info.memory} : null};
    };
    window.clearScenery = () => { chase.dispose(); return !host.querySelector('canvas'); };
}"""


def check(browser, mode):
    page = browser.new_page(viewport={"width": 760, "height": 430}, offline=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda entry: errors.append(entry.text) if entry.type == "error" else None)
    page.goto(target.as_uri())
    page.evaluate(SETUP, mode)

    def draw(d, view=0):
        frame = page.evaluate("sceneryFrame", [d, view])
        assert (frame["gpu"] is None) == (mode == "lite"), (mode, frame)
        return frame

    for d, district in districts.items():
        assert draw(d)["district"] == district
    draw(910)
    for view in (1, 2, 0):
        assert draw(910, view)["delta"] > .025, (mode, "unchanged camera", view)
    assert draw(922)["delta"] > .002, (mode, "no motion")
    # Distance rebasing must be invisible at the first and later loop seams.
    seams = []
    for boundary in (2816, 4864, 768 + 2048 * 1_000_000):
        assert draw(boundary - .001)["district"] == "Port Meridian"
        frame = draw(boundary + .001)
        assert frame["district"] == "Harbor Bridge"
        seams.append(frame["delta"])
        assert frame["delta"] < .03, (mode, boundary, frame)
    # A whole route should reuse every mesh and texture once warmed up.
    baseline = frame["gpu"]
    for lap in (1_000_000, 4_000_000):
        for d, district in districts.items():
            if d < 768:
                continue
            frame = draw(lap * 2048 + d)
            assert frame["district"] == district
            assert frame["gpu"] == baseline, (mode, "resource growth", baseline, frame)
    assert page.evaluate("clearScenery()")
    assert not errors, errors
    print(mode, "passed, largest seam delta", f"{max(seams):.3%}", "GPU", baseline, flush=True)
    page.close()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=[
        "--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
    for mode in ("lite", "eco"):
        check(browser, mode)
    browser.close()
