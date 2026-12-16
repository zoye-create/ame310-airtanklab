"""Exercise the campaign from disk in Chromium, with WebGL disabled.

Run python tests/browser.py to check the local source, or pass the path to
a standalone build. Set CHROME_BIN to select a different Chromium executable.
The test starts with preinstalled equipment and controls the browser clock.
The fixture contains no answers or scores. No solver is called by this test.
"""

import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from v8ui import dock, engine, gas

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "web" / "index.html"
CLOCK = """
const nativeFrame = window.requestAnimationFrame.bind(window);
const nativeCancel = window.cancelAnimationFrame.bind(window);
const pending = new Map();
let counter = 0, stamp = 0;
window.requestAnimationFrame = fn => {
  if (!['frame','tick','loop'].includes(fn.name)) return nativeFrame(fn);
  pending.set(--counter, fn);
  return counter;
};
window.cancelAnimationFrame = id => id < 0 ? pending.delete(id) : nativeCancel(id);
window.stepFrame = () => {
  stamp = Math.max(stamp, performance.now()) + 255;
  const callbacks = [...pending.values()];
  pending.clear();
  for (const fn of callbacks) fn(stamp);
};
"""

PREINSTALLED = """
if (location.protocol === 'file:' && !localStorage.getItem("ve2.installed4")) {
  const equipment = Object.fromEntries(Array.from({ length:15 }, (_,j)=>[j+1,true]));
  localStorage.setItem('ve2.installed4', JSON.stringify(equipment));
}
"""
SETTINGS = {
    1: [71.35, 1172],
    2: [1350, 500, 1000],
    3: [4.125, 268.5, 600],
    4: [5.56, 298.5, 30],
    5: [2938.5, 1.72],
    6: [615, 30.5, 1034],
    7: [8.213, 300],
    8: [294.52, 427.1],
    9: [2.64, 354, -545],
    10: [11.15, 280.3, 4400],
    11: [162.5, 101.9],
    12: [14.125, 2139, 14.7],
    14: [3000, 20],
    15: [345, 0.5],
}
TRIALS = {
    4: [60, 595, 330],
    5: [315, 674, 468],
    6: [320, 670, 1000],
    7: [160, 460, 800],
    8: [280, 570, 400],
    9: [355, 760, 550],
}


def run(page, path):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e) + " " + str(e.stack)))
    page.add_init_script(CLOCK + PREINSTALLED)
    page.goto(path.as_uri())
    page.set_default_timeout(4500)
    ev = page.evaluate
    loc = page.locator

    def check():
        assert not errors, errors

    def click(selector):
        check()
        ev(
            """s => {
          const b = document.querySelector(s);
          if (!b || b.disabled) throw Error("Missing or disabled control "+s);
          b.click();
        }""",
            selector,
        )
        check()

    def op(action, prefix=""):
        click(f'{prefix} [data-op="{action}"]')

    def advance(frames=1):
        ev("n=>{for(let i=0;i<n;i++)stepFrame()}", frames)
        check()

    def select(i):
        op(f"select:{i}")
        advance()
        name = loc(".opPreview h1").inner_text()
        op("open")
        advance()
        assert name in loc(".opBar").inner_text()
        return name

    def set_number(x):
        loc("#command").fill(str(x))
        loc("#command").press("Enter")
        check()
        assert abs(float(loc("#slider").input_value()) - x) < 1e-6, x
        assert loc("#law").text_content() and loc("#substitution").text_content()
        assert not any(
            v in loc(".opEquation").text_content()
            for v in ("NaN", "undefined", "Infinity")
        )

    def await_report():
        ev("""() => {
            for(let i=0; i<165&&!document.querySelector('.floatingReport'); i++) stepFrame();
        }""")
        check()
        assert loc(".floatingReport").count() == 1

    def operate(i):
        assert loc('.dpGame[data-phase=ready]').count() == 1
        click(".dpStart")
        advance(3)
        before = loc(".dpTime b").inner_text()
        assert before != "18.0 s"
        op("pause")
        advance(2)
        assert loc(".dpTime b").inner_text() == before
        op("resume")
        advance(2)
        assert loc(".dpTime b").inner_text() != before
        if i == 4:
            # A correct installation alone must not win the operator trial.
            await_report()
            assert loc(".floatingReport.failed").count() == 1
            op("rerun")
            click(".dpStart")
            advance(2)
        for j, setting in enumerate(TRIALS[i]):
            assert int(loc(".dpGame").get_attribute("data-stage")) == j
            ev("""([j,v]) => {
                const input=document.querySelector('.dpControl');
                const state=document.querySelector('.dpGame').dataset;
                input.value=v;
                input.dispatchEvent(new Event('input',{bubbles:true}));
                for(let i=0;i<22&&+state.stage===j&&state.phase==='running';i++)stepFrame();
            }""", [j, setting])
            check()
            assert loc(".dpMilestones .done").count() == j+1, (i,j,loc(".dpGame").inner_text())
        await_report()
        assert loc(".dpGame.dpEnded canvas").is_visible()
        assert "3/3" in loc(".floatingReport").inner_text()
        advance(2)
        assert loc(".floatingReport").count() == 1

    print(
        "Offline Chromium •",
        "source" if path == SOURCE else "standalone",
        "• WebGL disabled",
    )
    advance()
    ev('VectorDeck.go("missions")')
    advance()
    total = loc('.opRail [data-op^="select:"]').count()
    assert total >= len(SETTINGS) + 1
    assert loc('[data-op="open"]').count() == 1
    print(
        "Campaign fixture starts with equipment preinstalled. Assembly is tested separately."
    )

    for i in range(1, 10):
        name = select(i)
        if i == 1:
            # A changed value outside tolerance may never earn an accepted stage.
            op("plus")
            advance(12)
            assert loc('[data-op="commit"]').is_disabled()
            assert "Outside target" in loc("#opState").inner_text()
            seconds = loc("#time").inner_text()
            op("pause")
            advance(10)
            assert loc("#time").inner_text() == seconds
            op("resume")
            advance(8)
            assert loc("#time").inner_text() != seconds
            print("Out-of-band setting blocked. Pausing suspended the mission clock.")
        measurements = []
        for j, x in enumerate(SETTINGS[i]):
            if j or i != 1:
                assert not loc("#command").input_value(), (name, j)
            assert loc('[data-op="commit"]').is_disabled(), name
            set_number(x)
            assert loc('[data-op="commit"]').is_disabled(), name
            ev("""() => {
               for(let i=0;i<22 && document.querySelector('[data-op="commit"]').disabled;i++) stepFrame();
            }""")
            check()
            assert loc('[data-op="commit"]').is_enabled(), (
                name,
                j,
                x,
                loc("#opState").text_content(),
            )
            measurements.append(loc("#result").text_content())
            if i == 7 and j == 0:
                assert "10.00" in measurements[-1], measurements[-1]
            op("commit")
            if j + 1 < len(SETTINGS[i]):
                assert "Setting locked" in loc(".opCover").inner_text()
                op("continue")
        dock(page)
        if i in TRIALS:
            operate(i)
        else:
            await_report()
        assert "Mission complete" in loc(".floatingReport.passed h1").inner_text()
        assert loc(".opReview details").count() == len(SETTINGS[i])
        print(f"{i:02} {name} • won •", " → ".join(measurements))
        if i == 9:
            assert "−545" in loc(".opReview").text_content().replace("-", "−")
        if i == 7:
            page.keyboard.press("r")
            advance(2)
            assert loc(".floatingReport").count() == 0
            assert loc('.dpGame[data-phase=ready]').count() == 1
            page.keyboard.down("d")
            advance(3)
            page.keyboard.up("d")
            assert float(loc(".dpControl").input_value()) > 0
        op("back")
        assert "✓" in loc(f'[data-op="select:{i}"]').text_content()
    name = select(13)
    engine(page)
    assert "238.8" in loc("#result").text_content()
    op("part:2")
    set_number(22)
    expected = loc("#secondary").inner_text().split(" at")[0]
    op("dyno")
    advance(6)
    assert "Dynamometer" in loc(".opCover").inner_text()
    assert expected in loc(".opCover").inner_text()
    assert "heat" in loc("#load").inner_text()
    op("commit", ".opCover")
    dock(page)
    advance(2)
    assert loc("#wheel").inner_text() == expected
    gas(page)
    advance(20)
    page.keyboard.up("w")
    assert int(loc("#dist").inner_text().split()[0]) < 700
    op("back")
    advance()
    assert loc(".sr").count() == 0
    print(f"13 {name} • engine shop → dyno → {expected} → race movement → board")
    for i in [10, 11, 12, 14, 15]:
        name = select(i)
        for x in SETTINGS[i]:
            set_number(x)
            advance()
            assert "Within operating range" in loc("#opState").inner_text()
            op("commit")
        dock(page)
        advance()
        if i>=14:
            intro = loc(".vfIntro")
            assert intro.is_visible()
            click(".vfIntro button")
            advance(2)
            assert intro.is_hidden()
            assert loc(".vfCue").is_visible()
            before = loc(".vfGoal").inner_text()
            advance(12)
            assert before != loc(".vfGoal").inner_text()
            op("back")
            advance()
            assert loc(".vf").count()==0
            print(f"{i:02} {name} • launch → controls → board")
            continue
        reading = loc(".fo-panel b").first.inner_text()
        assert "100% boost" in loc(".fo-power").inner_text()
        click(".fo-ready [data-go]")
        page.keyboard.down("Shift")
        advance(6)
        assert "boost on" in loc(".fo-power").inner_text()
        page.keyboard.up("Shift")
        assert int(loc(".fo-distance").inner_text().split()[0]) < 3000
        click(".fo-view")
        advance(2)
        assert "Chase" in loc(".fo-view").inner_text()
        op("back")
        advance()
        assert loc(".fo-flight").count() == 0 and loc("body > #stage").count() == 1
        print(f"{i:02} {name} • {reading} → boost → cockpit → board")
    page.reload()
    advance()
    ev('VectorDeck.go("missions")')
    advance()
    assert f"9 / {total}" in loc(".opRail .opRow").inner_text()
    assert loc('[data-op="open"]').count() == 1
    check()
    print(
        "Reload preserved nine wins. Vehicle exits earned no win. No JavaScript errors."
    )


if __name__ == "__main__":
    path = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else SOURCE
    assert path.is_file(), path
    with sync_playwright() as pw:
        chromium = os.getenv("CHROME_BIN") or (
            "/tmp/chromium" if Path("/tmp/chromium").is_file() else None
        )
        browser = pw.chromium.launch(
            executable_path=chromium,
            args=["--no-sandbox", "--disable-webgl", "--disable-dev-shm-usage"],
        )
        page = browser.new_page(viewport={"width": 1440, "height": 864}, offline=True)
        run(page, path)
        browser.close()
