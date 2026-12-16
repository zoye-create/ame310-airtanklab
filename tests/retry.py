"""Offline UI checks for focus, retained settings, checkpoint retries and targeted retuning.

Supply the packed HTML as an argument, or use the local web directory by default.
The fixture installs all systems before launch and steps a controlled game clock.
"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import CLOCK, PREINSTALLED
from v8ui import dock, engine, gas


ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "web/index.html"

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROME_BIN"),
        args=["--disable-webgl", "--no-sandbox"],
    )
    p = browser.new_page(viewport={"width": 1280, "height": 720}, offline=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_init_script(CLOCK + PREINSTALLED)
    p.goto(SOURCE.as_uri())
    p.set_default_timeout(6000)

    def advance(n=1):
        p.evaluate("n=>{for(let i=0;i<n;i++)stepFrame()}", n)

    def op(k):
        p.locator(f'[data-op="{k}"]').first.click()

    def start(i):
        p.evaluate(f'VectorDeck.action("brief:{i}")')
        op("open")
        advance()

    def configure(x, frames):
        p.locator("#command").fill(str(x))
        p.locator("#command").press("Enter")
        advance(frames)
        op("commit")

    def check_screen(name):
        text = p.locator("#surface").inner_text().lower()
        assert not any(term in text for term in ("midterm", "exam setup", "ame 310")), text
        assert p.evaluate("""Array.from(document.querySelectorAll(
            '.opWork,.opPaper,.opLab,.opReview,#surface')).every(e=>e.scrollWidth<=e.clientWidth+1)"""), name
        if os.getenv("QA"):
            p.wait_for_timeout(285)
            p.screenshot(path=f"/tmp/tune6-{name}.jpg", quality=92)

    def hit_barrier():
        advance(15)
        gas(p)
        advance(83)
        p.keyboard.up("w")
        assert "barrier" in p.locator(".opReason").inner_text().lower()

    start(13)
    engine(p)
    advance()
    check_screen("engine")
    op("dyno")
    advance(10)
    check_screen("dyno")
    p.keyboard.press("Tab")
    assert p.evaluate("document.activeElement.dataset.op") == "resume"
    p.keyboard.press("Escape")
    assert p.evaluate("document.activeElement.dataset.op") == "dyno"
    op("commit")
    dock(p)
    hit_barrier()
    check_screen("car")
    p.keyboard.press("r")
    assert p.locator(".sr").count() == 1
    hit_barrier()
    p.keyboard.press("u")
    assert float(p.locator("#command").input_value()) == 3
    print("Dyno focus, barrier collision, instant retry and retained engine settings passed.")

    start(6)
    check_screen("rankine")
    configure(615, 22)
    op("continue")
    op("plus")
    saved = p.locator("#command").input_value()
    advance(280)
    check_screen("timed")
    p.keyboard.press("r")
    assert p.locator("#command").input_value() == saved
    configure(30.5, 22)
    op("continue")
    configure(1034, 22)
    dock(p)
    p.keyboard.press('Space')
    for _ in range(155):
        cue = p.evaluate('document.querySelector(".dpCue")?.textContent')
        if cue == "Complete":
            break
        if cue and cue[0] in ("A","D"):
            key=cue[0].lower()
            p.keyboard.down(key)
            advance(1)
            p.keyboard.up(key)
        else:
            advance(1)
    advance(12)
    assert p.locator(".opReview.passed").is_visible(), p.locator("#surface").inner_text()
    check_screen("rankine-result")
    p.keyboard.press("r")
    assert p.locator(".dpPrompt").is_visible()
    print("Rankine timeout, checkpoint retry from step two, completion and replay passed.")

    start(10)
    for v in [11.15, 255, 3500]:
        configure(v, 2)
    dock(p)
    advance(8)
    p.keyboard.down("Shift")
    advance(260)
    p.keyboard.up("Shift")
    check_screen("jet-result")
    p.keyboard.press("u")
    assert float(p.locator("#command").input_value()) == 255
    assert not errors, errors
    print("Retuning returned to the first failed step with the original setting.")
    browser.close()
