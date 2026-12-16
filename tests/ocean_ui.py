"""Play Jetfoil through the real tuning, installation, racing and result screens.

CHROME_BIN=/path/to/chromium python tests/ocean_ui.py [VECTOR.html]
Set OCEAN_GL=1 to also require WebGL 2 and test recovery from a lost context.
The fixture prebuilds components. It does not supply tuning values or scores.
"""
from pathlib import Path
import os
import sys

from playwright.sync_api import sync_playwright
from browser import CLOCK, PREINSTALLED

source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "web/index.html"
gpu = os.getenv("OCEAN_GL") == "1"
flags = ["--no-sandbox", "--disable-dev-shm-usage"]
flags += (["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
          if gpu else ["--disable-webgl"])
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=flags)
    page = browser.new_page(viewport={"width": 1070, "height": 700}, offline=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script(CLOCK + PREINSTALLED)
    page.goto(source.resolve().as_uri())
    # A software WebGL driver can take a while to flush queued frames before capture.
    page.set_default_timeout(90000 if gpu else 10000)
    evaluate = page.evaluate
    locate = page.locator
    evaluate("""() => {
      window.q = s => document.querySelector(s);
      window.advance = n => {while (n-- > 0) stepFrame()};
      window.op = name => {
        const b=q('[data-op="'+name+'"]');
        if(!b || b.disabled) throw Error("Missing control " + name);
        b.click();
        advance(2);
      };
      window.log14 = () => JSON.parse(localStorage.getItem("ve2.trials4")||"[]")
        .filter(t=>t.id===14);
      window.pilot = steer => {
        const cue = q(".vfCue");
        const dir = !steer ? "" : cue.innerText.startsWith("A") ? "a" : cue.innerText.startsWith("D") ? "d" : "";
        if (dir !== window.held) {
          if (window.held) document.body.dispatchEvent(new KeyboardEvent("keyup",{key:window.held,bubbles:true}));
          if (dir) document.body.dispatchEvent(new KeyboardEvent("keydown",{key:dir,bubbles:true}));
          window.held = dir;
        }
        stepFrame();
      };
      window.finishRun = steer => {
        let missed = false, warning = false;
        for (let i=0; i<165 && !q(".floatingReport"); i++) {
          pilot(steer);
          if(q(".vfGauge .miss")) missed=true;
          if(q(".vfCue.warning")) warning=true;
        }
        return {missed,warning};
      };
      window.checkHud = () => {
        const a=q(".vfCue").getBoundingClientRect();
        return [...document.querySelectorAll(".vfData")].every(x=>{
          const b=x.getBoundingClientRect();
          return a.right<=b.left||a.left>=b.right||a.top>=b.bottom||a.bottom<=b.top;
        });
      };
      Finishes.save(2,3);
      VectorDeck.action("brief:14");
      advance(2);
      op("open");
    }""")

    def tune(values, blank):
        for value in values:
            num = locate("#command")
            if blank:
                assert num.input_value() == ""
                assert locate("[data-op=commit]").is_disabled()
            num.fill(str(value))
            num.press("Enter")
            evaluate("advance(2)")
            assert float(locate("#slider").input_value()) == value
            evaluate("op('commit')")
        for _ in range(3):
            evaluate("q('[data-dock-next]').click();advance(11)")
        assert locate(".jf14 .vfIntro").is_visible()
        assert locate(".jf14 canvas").count() == 1
        assert evaluate("Finishes.get(2).id") == 3
        assert not errors, errors

    def result(won, n):
        assert locate(".floatingReport").count() == 1
        assert locate(".floatingReport").is_visible()
        assert evaluate("log14().length") == n
        assert evaluate("log14()[0].win") == won
        # A continuing wake and changing camera are visible behind the sheet.
        clip = locate(".jf14 canvas").bounding_box()
        clip["width"] *= 0.48
        clip["height"] *= 0.47
        first = page.screenshot(clip=clip)
        evaluate("advance(18)")
        assert first != page.screenshot(clip=clip), "The result froze the course"
        assert evaluate("log14().length") == n, "Duplicate result"
        assert not errors, errors

    tune([3000, 20], blank=True)
    expected = evaluate('parseFloat(q(".vfData b").textContent)')
    assert 680 < expected < 690
    assert evaluate('!!q(".jf14 canvas").getContext("webgl2")') == gpu
    page.keyboard.press("w")
    evaluate("advance(22)")
    assert evaluate("checkHud()")
    assert 0 < evaluate('parseFloat(q(".vfData b").textContent)') < expected
    assert "×" in locate(".jf14 output").text_content()
    evaluate("op('pause')")
    distance = locate(".vfGoal b").text_content()
    evaluate("advance(11)")
    assert locate(".vfGoal b").text_content() == distance
    evaluate("op('resume')")
    evaluate("finishRun(true)")
    result(True, 1)
    assert "6/6" in locate(".opReason").inner_text()
    assert evaluate("log14()[0].score") == 1000
    print("Jetfoil completed all six gates. Pause, telemetry and scoring passed.")

    page.set_viewport_size({"width": 375, "height": 730})
    evaluate("advance(2)")
    assert evaluate("""() => {
      const report=q(".floatingReport").getBoundingClientRect();
      const scene=q(".jf14").getBoundingClientRect();
      return report.top>=scene.top+scene.height*.49 && report.right<=innerWidth;
    }""")
    evaluate("op('rerun')")
    assert locate(".jf14 canvas").count() == 1
    if gpu:
        evaluate("""() => {
          const c=q(".jf14 canvas");
          c.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext()
        }""")
        page.wait_for_function('!!document.querySelector(".jf14 canvas").getContext("2d")', polling=100)
        evaluate("advance(2)")
    locate(".vfIntro button").click()
    evaluate("advance(17)")
    assert evaluate("checkHud()")
    feedback = evaluate("finishRun(false)")
    result(False, 2)
    assert feedback["missed"] and feedback["warning"]
    assert "2/6" in locate(".opReason").inner_text()
    assert evaluate('VectorDeck.records[14].score') == 1000
    print("Portrait replay, missed gates, warnings and retained high score passed.")

    evaluate("op('adjust')")
    assert locate(".jf14").count() == 0
    tune([1640, 26], blank=False)
    page.keyboard.press("ArrowUp")
    evaluate("finishRun(true)")
    result(False, 3)
    assert "22.0 s" in locate(".opReason").inner_text()
    assert evaluate("log14()[0].setup") == [1640, 26]
    evaluate("op('adjust')")
    assert locate(".jf14").count() == 0
    assert not errors, errors
    print("A weak pump timed out at 22 seconds. Retuning removed the old course.")
    browser.close()

