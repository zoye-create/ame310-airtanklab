"""Exercise Night Shift engine inspection via the actual keyboard, pointer and touch controls.

Run python tests/stroke_ui.py [VECTOR.html] with CHROME_BIN set to Chromium.
"""
from math import isclose, sqrt
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright
from browser import CLOCK, PREINSTALLED
from v8ui import engine

source = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "web/index.html"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--no-sandbox", "--disable-webgl"])
    p = browser.new_page(offline=True, has_touch=True, viewport={"width": 1440, "height": 900})
    p.set_default_timeout(6000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_init_script(CLOCK + PREINSTALLED)
    p.goto(source.as_uri())
    p.evaluate("VectorDeck.action('play:13')")
    q = p.locator
    cursor = q("#strokeCursor")
    canvas = q(".opFigure canvas")
    inspect = q("[data-op=inspect]")

    def op(k):
        q(f'[data-op="{k}"]').click()

    def set_number(n):
        q('#command').fill(str(n))
        q('#command').press('Enter')

    def read(n=1):
        return p.evaluate("""n => {
            while (n-- > 0) stepFrame();
            return drawMotor.readout(document.querySelector('.opFigure canvas').getContext('2d'));
        }""", n)

    def check(v, p1=3, v1=50):
        state = read()
        assert state["expanding"] and isclose(v, state["volume"], abs_tol=1e-6), state
        pressure = p1 * (v1 / v) ** 1.5
        work = 2 * p1 * v1 * (1 - sqrt(v1 / v))
        total = 2 * p1 * v1 * (1 - sqrt(v1 / 1200))
        assert isclose(state["pressure"], pressure, abs_tol=1e-8)
        assert isclose(state["area"], work, abs_tol=1e-7)
        assert cursor.input_value() == str(v)
        assert q(".strokeStrip output").inner_text() == f"{v} cm³"
        assert f"{pressure:.5f}" in q("#substitution").inner_text()
        assert q("#result").inner_text() == f"{work:.2f} J"
        assert q("#secondary").inner_text().startswith(f"{100 * work / total:.1f}%")
        return state

    def xy(x,y):
        box = canvas.bounding_box()
        return box["x"] + x * box["width"] / 760, box["y"] + y * box["height"] / 390

    def move(a, b):
        p.mouse.move(*xy(*a))
        p.mouse.down()
        p.mouse.move(*xy(*b), steps=4)
        p.mouse.up()

    engine(p)
    read(3)
    inspect.press("Enter")
    assert q("#strokeCursor:focus").count()
    for key, v in [("Home",50), ("ArrowRight",51), ("End",1200), ("ArrowLeft",1199)]:
        p.keyboard.press(key)
        check(v)
    move((401,147), (557,150))
    middle = check(600)
    assert read(16) == middle
    op("dyno")
    assert "47.0 kW" in q(".opCover").inner_text()
    assert read(8) == middle
    p.keyboard.press("Escape")
    assert read() == middle
    inspect.click()
    # The campaign clamps a single test frame to 0.2 s. Stock rate is 20 / 48 turns per s.
    state = read()
    assert isclose(state["phase"], middle["phase"] + 0.2 * 20 / 48, abs_tol=1e-7), state
    assert q("#result").inner_text() == "238.8 J"
    assert "47.0 kW" in q("#secondary").inner_text()
    print("Keyboard endpoints, partial stroke, full-work dyno and continuous resume passed.")

    # A clearance increase can invalidate the inspected volume. It should clamp
    # to the higher initial volume, and pressure should follow the new tune.
    move((185,140), (185,40))
    check(50)
    op("part:1")
    set_number(75)
    check(75,3,75)
    assert cursor.get_attribute("min") == "75"
    move((400,190), (557,190))
    check(600,3,75)
    op("part:0")
    set_number(4.5)
    hot = check(600,4.5,75)
    op("part:2")
    set_number(31)
    assert hot == check(600,4.5,75)
    op("dyno")
    wheels = 2 * 4.5 * 75 * (1 - sqrt(75 / 1200)) * 31 * 12 * 0.82 / 1000
    assert f"{wheels:.1f} kW" in q(".opCover").inner_text()
    op("resume")
    engine(p)
    assert cursor.is_hidden()
    print("Clearance clamp, pressure, governor, wheel power and stock tune passed.")

    for w,h in ((1440,900),(1024,600),(390,844),(360,720),(740,360),(844,390),(915,380)):
        p.set_viewport_size({"width":w,"height":h})
        canvas.scroll_into_view_if_needed()
        move((181,72), (181,133))
        v = int(cursor.input_value())
        assert abs(v - 88 * 1200 / 134) < 15, (w,h,v)
        check(v)
        move((427,184), (557,125))
        v = int(cursor.input_value())
        assert abs(v - 600) < 8, (w,h,v)
        check(v)
        p.touchscreen.tap(*xy(682,159))
        v = int(cursor.input_value())
        assert abs(v - (682-392)*1200/330) < 18, (w,h,v)
        check(v)
        assert p.evaluate("""['#surface','.opLab','.strokeStrip','.opFigure','.opEquation'].every(s=>{
            const n=document.querySelector(s); return n.scrollWidth <= n.clientWidth+1;
        })"""), (w,h)
        # Particularly on short landscape displays the figure, control and
        # current equation must be readable together during a drag.
        assert p.evaluate("""['.strokeStrip','.opFigure','.opEquation'].every(s=>{
            const rect=document.querySelector(s).getBoundingClientRect();
            return rect.top >= document.querySelector('#surface').getBoundingClientRect().top-1
                && rect.bottom <= innerHeight+1;
        })"""), (w,h)
        inspect.click()
        assert cursor.is_hidden()
        read(2)
    assert not errors, errors
    print("Piston drag, diagram drag, touchscreen and simultaneous visibility passed at seven viewport sizes.")
    browser.close()
