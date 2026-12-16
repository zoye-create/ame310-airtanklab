"""Night Shift finish, alternate cameras, saved telemetry and rematches in Lite.

Run python tests/coast_ui.py [VECTOR.html] with CHROME_BIN set to Chromium.
The installation is preloaded. Every race is driven with the same inputs as
the packaged game. A browser clock lets the driver sample at fixed intervals.
"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import CLOCK, PREINSTALLED
from v8ui import dock, engine, gas

target = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "web/index.html"

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--disable-webgl", "--no-sandbox"])
    page = browser.new_page(viewport={"width": 740, "height": 420}, offline=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(CLOCK + PREINSTALLED)
    page.set_default_timeout(6000)
    page.goto(target.as_uri())
    ev, loc = page.evaluate, page.locator
    key, down, up = page.keyboard.press, page.keyboard.down, page.keyboard.up

    # Read a copy of the actual arguments passed to the renderer. Both the
    # renderer and simulation continue to run for every frame of the test.
    ev("""() => {
        const factory = window.createChase;
        window.createChase = (...args) => {
          const scene = factory(...args), original = scene.draw;
          scene.draw = (s, dt) => {
            window.lastDrive = {d:s.d, x:s.x, speed:s.speed, heat:s.heat,
                after:s.after, view:s.view, afterTime:s.afterTime};
            original(s, dt);
          };
          return scene;
        };
        window.visibleRace = () => document.querySelector('.opReview');
        window.advance = n => { for(let i=0;i<n;i++) stepFrame() };
        VectorDeck.action('brief:13');
    }""")

    def op(action):
        loc('[data-op="' + action + '"]').first.click()

    def advance(n):
        ev("n => advance(n)", n)
        assert not errors, errors

    def state():
        return ev("lastDrive")

    def saved():
        return ev("['trials4','nightShift.best.1','ops4'].map(k=>localStorage.getItem('ve2.'+k))")

    def trials():
        return ev("JSON.parse(localStorage['ve2.trials4'])")

    def drive_race(won):
        if loc(".vDock").count():
            dock(page)
        advance(15)
        gas(page)
        for metres, direction in zip([70, 210, 370, 530], "adad"):
            ev("""d => {
              for (let i = 0; i < 200 && !visibleRace() &&
                700 - parseInt(document.querySelector('#dist').innerText) < d; i++) stepFrame();
            }""", metres)
            if loc(".opReview").count():
                break
            down(direction)
            advance(4)
            up(direction)
        ev("() => {for(let j=0;j<130&&!visibleRace();j++)stepFrame()}")
        up("w")
        advance(2)
        assert loc(".srAfter").is_visible(), loc(".opReason").text_content()
        assert trials()[0]["win"] == won
        assert state()["after"] and (state()["d"] >= 700 or not won)
        assert loc(".opRolling").count() == loc(".srScore").count() == 1
        assert loc("#srReport").is_visible() and loc(".srScore").get_attribute("aria-expanded") == "true"

    def check_size(width, height):
        page.set_viewport_size({"width":width, "height":height})
        advance(2)
        for expanded in [False, True]:
            if expanded:
                loc(".srScore").tap()
                assert loc("#srReport").is_visible()
            issue = ev("""() => {
              const out = [];
              const names = ['.opBar','.opTrackArea','.vfDeck','.srScore','#srReport','.trGraph'];
              for (const selector of names) {
                const e = document.querySelector(selector);
                if (!e.offsetWidth) continue;
                const b = e.getBoundingClientRect();
                if (e.scrollWidth > e.clientWidth + 1 || b.left < -1 || b.right > innerWidth+1)
                  out.push([selector, b.left, b.right, e.scrollWidth, e.clientWidth]);
              }
              if (innerWidth <= 445 && innerHeight >= 568 && document.querySelector('.reviewOpen')) {
                const report = document.querySelector('#srReport').getBoundingClientRect();
                const actions = document.querySelector('.srNav').getBoundingClientRect();
                const speed = document.querySelector('.vfDeck output');
                if (actions.bottom > report.bottom + 1) out.push('Finish actions clipped');
                if (getComputedStyle(speed).visibility !== 'hidden' &&
                    speed.getBoundingClientRect().top < report.bottom) out.push('Speed overlaps results');
              }
              return out;
            }""")
            assert not issue, (width,height,issue)
            if os.getenv("QA"):
                page.wait_for_timeout(225)
                page.screenshot(path=f"/tmp/coast-ui-{width}-{'open' if expanded else 'closed'}.jpg")
            if expanded:
                loc('[data-op="closeReport"]').tap()
                assert loc("#srReport").is_hidden()

    op("open")
    engine(page)
    op("commit")
    drive_race(True)
    first = saved()
    race = trials()[0]
    assert len(trials()) == 1 and 155 <= len(race['trace']) <= 180
    assert race["trace"][-1][0:2] == [700,18.43]
    assert first[1] and first[2]
    finish = state()
    advance(12)
    assert state()["d"] > finish["d"] + 40
    assert loc("#srReport").is_visible()
    key("e")
    assert loc("#srReport").is_hidden()
    print("Clean finish, 18.43 s time slip and continuous driving passed.")
    for view, label in [(1,"Wide"),(2,"Hood"),(0,"Chase")]:
        key("v")
        advance(2)
        assert state()["view"] == view
        assert label in loc("[data-op=camera]").inner_text()
    down("a")
    advance(4)
    up("a")
    assert state()["x"] < -2
    speed = state()["speed"]
    down("s")
    advance(6)
    up("s")
    assert state()["speed"] < speed - 3
    print("Wide, hood and chase switching, steering and braking passed.")

    key("e")
    read = loc("#srReport input[type=range]")
    assert read.is_visible()
    read.focus()
    key("Home")
    assert float(read.input_value()) == 0
    key("ArrowRight")
    assert 3 <= float(read.input_value()) <= 5
    key("End")
    assert float(read.input_value()) == 700
    key("p")
    assert loc(".opCover").is_visible()
    frozen = state()
    key("v")
    advance(7)
    assert state() == frozen and loc("#srReport").is_visible()
    key("p")
    advance(3)
    assert state()["d"] > frozen["d"]
    key("Escape")
    assert loc("#srReport").is_hidden()
    print("Keyboard graph inspection and pause during review passed.")

    for dims in [(1440,900),(960,600),(740,360),(390,844),(360,720),(320,568)]:
        check_size(*dims)
    print("Touch review and close actions passed across 320–1440 px widths.")

    # Cover every district and continue into the next loop of the highway.
    down("w")
    ev("""() => {
      window.zones = new Set();
      for (let i = 0; lastDrive.d < 2950 && i < 580; i++) {
        stepFrame();
        zones.add(driveDistrict(lastDrive.d));
        if (!Number.isFinite(lastDrive.x+lastDrive.d+lastDrive.speed+lastDrive.heat)
          || lastDrive.heat>1) throw Error('Unstable drive');
      }
    }""")
    up("w")
    assert state()["d"] >= 2950 and ev("zones.size") == 4
    assert saved() == first and not errors, errors
    print("All four road districts, a repeated section and unchanged finish data passed.")

    key("r")
    assert loc(".srReady").is_visible() and loc(".raceGhost input").is_checked()
    drive_race(True)
    assert len(trials()) == 2 and saved()[1:] == first[1:]
    key("u")
    assert float(loc("#command").input_value()) == 3
    op("part:0")
    loc("#command").fill("2.2")
    loc("#command").press("Enter")
    op("commit")
    drive_race(False)
    saved_loss = saved()
    assert len(trials()) == 3 and saved_loss[1:] == first[1:]
    assert loc('[data-op=next]').count() == 0
    advance(55)
    assert state()["d"] > 700 and saved() == saved_loss
    key("u")
    engine(page)
    op("commit")
    drive_race(True)
    op("next")
    advance(3)
    assert loc(".opPreview").is_visible() and not loc(".srAfter").count()
    assert len(trials()) == 4 and saved()[1:] == first[1:]
    assert not errors, errors
    print("Rematch, retune, second-place drive, leaderboard integrity and next mission passed.")
    browser.close()
