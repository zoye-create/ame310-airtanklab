"""Browser smoke tests for the five lab surfaces.

Run with Playwright installed. Set CHROMIUM_PATH to override its executable.
Optional LAB_SCREENSHOTS points to a scratch directory for visual review.
"""

import os
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

WEB = Path(__file__).resolve().parents[1] / "web"
TEMPLATE = """<!doctype html>
<meta charset="utf-8">
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="lab.css"><link rel="stylesheet" href="assembly.css">
<style>
@font-face{font-family:Raj;src:url(vendor/rajdhani.woff2)}
@font-face{font-family:IBM;src:url(vendor/ibm-plex-mono.woff2)}
body{margin:0;background:#0b1722;--mono:IBM,monospace;--display:Raj,Arial}
main{height:calc(100vh - 60px)}
</style>
<main id="surface"></main>
<script src="thermo.js"></script>
<script src="evidence.js"></script>
<script src="checks.js"></script>
<script src="lab.js"></script>
<script>
let clean;
const api={recent:[],runs:[],c:{...Thermo.base},sound(){},toast(){},bench(c){window.benchConfig=c;},go};
function go(id){
  clean?.();
  const el=document.querySelector('main');
  el.className='v-'+id;
  clean=Laboratory.mount(el,api,id);
}
go('assembly');
</script>"""


def test_lab():
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        for path in WEB.iterdir():
            (work / path.name).symlink_to(path)
        (work / "test.html").write_text(TEMPLATE, encoding="utf8")
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page.set_default_timeout(20000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto((work / "test.html").as_uri())

        def control(k):
            return page.locator(f'[data-l="{k}"]').first

        def click(k):
            control(k).click()

        def snap(name):
            assert not errors, errors
            assert page.locator(".vl").evaluate(
                "(x)=>x.scrollWidth <= x.clientWidth + 1"
            )
            if target := os.getenv("LAB_SCREENSHOTS"):
                page.evaluate("document.querySelector('.vl').scrollTop=0")
                page.screenshot(path=str(Path(target) / ("lab_" + name + ".png")))

        def expect_failure(reason):
            click("test")
            assert page.locator(".vl-fail").count() == 1
            assert not control("install").count()
            message = page.locator("[role=status]").inner_text()
            assert reason in message, message

        snap("assembly")
        editor = control("edit-conditions")
        volume = page.locator('[data-c="volume"]')
        summary = page.locator(".va-summary")
        assert editor.get_attribute("aria-expanded") == "false"
        assert not volume.is_visible() and summary.is_visible()
        assert "100 L" in summary.inner_text()
        assert page.locator(".va-gauges svg").count() == 3
        assert control("defaults").is_visible() and control("bench").is_visible()
        click("defaults")
        click("guide")
        expect_failure("Fill all six bays")
        click("part0")
        click("slot0")
        assert control("part0").is_disabled()
        click("undo")
        assert control("part0").is_enabled()
        control("part0").drag_to(control("slot0"))
        assert control("part0").is_disabled()
        for n in range(1, 6):
            click(f"part{n}")
            click(f"slot{n}")
        expect_failure("Reverse flow")
        click("flip1")
        expect_failure("Reverse flow")
        click("flip5")
        # In Independent mode, a crossed line is discovered on testing.
        click("port0")
        click("port3")
        expect_failure("Crossed line")
        click("undo")
        for n in range(14):
            click(f"port{n}")
        expect_failure("Open connection")
        click("port14")
        click("port15")
        expect_failure("Underfill")
        snap("underfill")
        click("vent")
        expect_failure("Low inlet mass")
        click("full")
        click("test")
        assert "Flow verified" in page.locator("[role=status]").inner_text()
        assert control("install").is_enabled()
        snap("assembled")
        editor.press("Enter")
        assert editor.get_attribute("aria-expanded") == "true"
        assert control("install").is_enabled()
        assert volume.is_visible() and not summary.is_visible()
        volume.fill("0.5")
        click("edit-conditions")
        assert volume.is_visible() and volume.evaluate("el => !el.validity.valid")
        volume.fill("0.16")
        click("edit-conditions")
        assert "160 L" in summary.inner_text() and not volume.is_visible()
        assert not control("install").count()
        click("test")
        assert control("install").is_enabled()
        click("bench")
        assert page.evaluate("benchConfig.volume") == 0.16
        click("go:professor")
        snap("professor")
        click("case1")
        assert page.evaluate("benchConfig.ua") == 0
        click("go:investigations")
        snap("investigations")
        for n in range(8):
            click(f"idx{n}")
            page.locator("[data-measure]").select_option("M")
            page.locator("[data-plot]").hover()
            click("sweep")
            assert (
                "BROWSER SWEEP"
                in page.locator(".vl-panel .vl-kicker").first.inner_text().upper()
            )
        with page.expect_download() as download:
            click("csv")
        assert download.value.path().stat().st_size > 1000
        click("go:validation")
        click("parity")
        snap("validation")
        assert page.locator(".vl-warn").count() == 0
        assert page.locator("tbody tr").count() == page.evaluate(
            "Evidence.tests.length + 8"
        )
        click("go:facility")
        snap("facility")
        # Explicit feasible designs exercise every challenge and each knob.
        for n, values in enumerate(
            (
                (1.1, 6),
                (1025, 100, 1.2),
                (1, 10, 1800),
                (8, 0.9, 0.94),
                (300, 1, 0.95),
                (0, 1, 0.8),
                (5, 0.98),
                (0.25, 480, 280),
                (295, 84, 0),
                (6, 0.98, 0.98),
            )
        ):
            click(f"idx{n}")
            for i, v in enumerate(values):
                page.locator("[data-knob]").nth(i).evaluate(
                    "(el,v)=>{el.value=v; el.dispatchEvent(new Event('input',{bubbles:true}))}",
                    v,
                )
            assert not page.locator(".vl-warn").count(), n
            assert not page.locator("[data-results]").locator("text=NaN").count()
        page.set_viewport_size({"width": 390, "height": 844})
        for section in (
            "assembly",
            "facility",
            "professor",
            "validation",
            "investigations",
        ):
            click("go:" + section)
            snap("narrow_" + section)
        browser.close()
        print(
            "Lab navigation, assembly, export, sweeps, parity, station targets and narrow layout passed."
        )


if __name__ == "__main__":
    test_lab()
