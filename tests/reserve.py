"""Exercise the reserve mission, its recorder and the sealed-tank audit.

Run python tests/reserve.py [path/to/VECTOR.html]. Requires Playwright and
Chromium. Set CHROME_BIN to select a different Chromium executable.
"""

from math import exp
from pathlib import Path
import os
import sys

from playwright.sync_api import sync_playwright
from browser import CLOCK

SOURCE = Path(__file__).resolve().parents[1] / "web" / "index.html"
# Whole-second isolation times from the report's independent 30 s solution.
# 120 s tests the compressor's automatic cutoff.
CASES = (
    (4, 118, 605.1286909),
    (4, 103, 531.7540785),
    (6, 75, 607.5058104),
    (4, 120, 615.0755781),
    (6, 63, 512.2869738),
    (4, 117, 600.1693484),
)


def check(path):
    with sync_playwright() as driver:
        browser = driver.chromium.launch(
            executable_path=os.getenv("CHROME_BIN") or os.getenv("CHROMIUM_PATH"),
            args=["--no-sandbox", "--disable-webgl"],
        )
        page = browser.new_page(viewport={"width": 1440, "height": 900}, offline=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(CLOCK)
        page.set_default_timeout(5000)
        page.goto(path.resolve().as_uri())
        ev = page.evaluate
        ev("""
            window.qa = q => document.querySelector(q);
            window.act = key => VectorDeck.action(key);
            window.state = VectorDeck.s;
            window.rateShown = () => parseFloat(qa('#rate').innerText);
            stepFrame();
        """)
        worst = 0
        for flow, stop, expected in CASES:
            ev("act('reserve')")
            page.locator(f'[data-act="startReserve:{flow}"]').evaluate("b => b.click()")
            ev("stepFrame(); act('pause')")
            rate = ev("rateShown()")
            assert rate == 4 and ev("state.running"), (flow, rate)
            if (flow, stop) == (4, 118):
                # A fresh tick with the projected reserve above 570 kPa must
                # run in real time. The fixed 60 Hz physics step never changes.
                ev("VectorDeck.tick(116/4 + 1e-6); VectorDeck.tick(1/60 + 1e-7)")
                assert abs(ev("state.f.time") - (116 + 1 / 60)) < 1e-7
                ev("VectorDeck.tick(2 - 1/60 + 1e-6); act('pause'); stepFrame()")
                assert ev("rateShown()") == 1
            else:
                ev("t => VectorDeck.tick(t / rateShown() + 1e-6)", stop)
                ev("act('pause'); stepFrame()")
            assert not errors, errors
            assert abs(ev("state.f.time") - stop) < 1e-7
            hot, temp, mass = ev("[state.f.d.P, state.f.d.T, state.f.d.M]")
            # Independent endpoint from PV = mRT with sealed Newton cooling.
            cold = 293.15 + (temp - 293.15) * exp(-30 * .008 / (.718 * mass))
            predicted = mass * .287 * cold / .1
            assert abs(predicted - expected) < 1e-6, (flow, stop, predicted)
            assert f"{predicted:.1f}" in ev("qa('#sealForecast').innerText")
            if stop < 120:
                assert not ev("qa('#seal').disabled")
                ev("qa('#seal').click()")
            assert ev("qa('#seal').disabled") and abs(ev("state.u.cut") - stop) < 1e-7
            assert ev("rateShown()") == rate
            ev("act('pause'); VectorDeck.tick(31); stepFrame()")
            elapsed, pressure, err = ev("[state.f.time, state.f.d.P, state.f.d.err]")
            assert abs(elapsed - stop - 30) < 1e-7
            assert abs(err) < 1e-7
            assert abs(pressure - predicted) < 2e-6
            worst = max(worst, abs(pressure - predicted))
            outcome = page.locator(".dialog h2").inner_text()
            assert (600 <= predicted <= 610) == (outcome == "Reserve held"), outcome

            # A failed target can still be a correctly integrated and verified
            # observation. Check the actual panel, then challenge the tolerance
            # using only a disposable copy of the saved endpoint.
            ev("act('close'); act('go:validation'); qa('.auditShelf summary').click()")
            audit = page.locator(".auditShelf").inner_text()
            for token in ("Hold verified", f"{stop:.2f} s", f"{hot:.3f}", f"{predicted:.4f}"):
                assert token in audit, (token, audit)
            assert ev("""() => {
                const run=VectorDeck.runs[0], last=run.rows.at(-1);
                const bad={...run, rows:[{...last, P:last.P+.005}]};
                return MissionChecks.analyze(run).passed && !MissionChecks.analyze(bad).passed;
            }""")
            assert not errors, errors
            print(f"{flow} g/s, {stop:3} s, {pressure:.4f} kPa. {outcome}.")
            ev("act('go:home')")
        print(f"All holds verified. Maximum absolute prediction error {worst:.3e} kPa.")
        browser.close()


if __name__ == "__main__":
    check(Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE)

