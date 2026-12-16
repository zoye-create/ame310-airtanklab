"""Drive a thermal failure and an impact from the installation screen.
Use the real cockpit, signal, sound cues and Lite renderer with a fixed test clock.
"""
from pathlib import Path
import os
import sys

from playwright.sync_api import sync_playwright
from browser import CLOCK, PREINSTALLED
from v8ui import dock

source = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "VECTOR.html"

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--no-sandbox", "--disable-webgl"])
    page = b.new_page(offline=True, has_touch=True, viewport={"width": 960, "height": 610})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(CLOCK + PREINSTALLED)
    page.goto(source.as_uri())
    page.set_default_timeout(6000)
    ev, q = page.evaluate, page.locator
    key, down, up = page.keyboard.press, page.keyboard.down, page.keyboard.up
    ev("""() => {
      const makeScene = window.createChase;
      window.createChase = (...args) => {
        const scene = makeScene(...args), draw = scene.draw;
        scene.draw = (s,dt) => {
          window.race = {...s};
          draw(s,dt);
        };
        return scene;
      };
      const sound=Radio.ping;
      window.signals=[];
      Radio.ping = (...args) => { signals.push(args[0]); sound(...args) };
      VectorDeck.action('play:13');
    }""")

    def advance(n):
        ev("n=>{while(n-->0) stepFrame()}", n)
        assert not errors, errors

    def set_tune(values):
        for part, value in enumerate(values):
            q(f'[data-op="part:{part}"]').click()
            q("#command").fill(str(value))
            q("#command").press("Enter")
        q('[data-op="commit"]').click()
        dock(page)
        advance(15)
        assert q(".srReady").is_visible()

    def check_lamp(label):
        assert q(".srTree").is_visible()
        assert q(".srTree b").inner_text() == label
        assert ev("[race.time,race.d,race.x,race.steer,race.heat]") == [0,0,0,0,.18]

    def check_frozen(incident, num):
        assert q(".floatingReport.failed").is_visible()
        assert q(".sr").is_hidden()
        assert ev("race.incident") == incident
        data = ev("JSON.parse(localStorage['ve2.trials4'])")
        assert len(data) == num
        t0, r0 = ev("[race.crashTime,race.rivalD]")
        advance(22)
        assert ev("race.crashTime") > t0 + 2
        assert ev("race.rivalD") > r0
        assert ev("JSON.parse(localStorage['ve2.trials4'])") == data
        assert ev("!RaceGhost.read()")
        return data[0]

    set_tune([4.8,85,35])
    ev("signals.length=0")
    down("w")
    down("d")
    advance(8)
    check_lamp("3")
    advance(1)
    check_lamp("2")
    key("x")
    advance(7)
    assert q("#srCut").is_visible()
    check_lamp("2")
    advance(1)
    check_lamp("1")
    up("d")
    advance(8)
    check_lamp("GO")
    assert ev("signals.filter(s=>s==='click'||s==='perfect')") == ["click","click","click","perfect"]
    advance(1)
    assert abs(ev("race.time")-.12) < .0001
    assert ev("race.drive > 206 && race.x===0")
    advance(16)
    assert ev("race.heat>.76 && !race.failed") and "warn" in ev("signals")
    advance(18)
    up("w")
    first = check_frozen("heat",1)
    assert "seized" in first["feedback"]
    assert first["trace"][0][0:2] == [0,0]
    assert first["trace"][-1][1] == 2.35 and first["trace"][-1][3] == 100
    print("3, 2, 1, GO and sounds synchronized. Heat, steering and telemetry start on green.")
    print("Thermal warning, seizure and continuing scene passed with a locked 2.35 s trace.")

    key("u")
    set_tune([3,50,20])
    q("[data-start]").tap()
    advance(11)
    check_lamp("2")
    key("p")
    then = ev("race.gridTime")
    advance(9)
    assert ev("race.gridTime")==then
    check_lamp("2")
    key("p")
    down("ArrowUp")
    advance(15)
    check_lamp("GO")
    advance(64)
    up("ArrowUp")
    second = check_frozen("barrier",2)
    assert "barrier 1" in second["feedback"]
    assert second["trace"][-1][1] == 5.46
    assert not errors, errors
    print("Tap start, pause, resume and barrier impact passed. No duplicate scores or damaged ghost.")
    b.close()
