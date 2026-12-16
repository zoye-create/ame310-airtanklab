"""Exercise Class notes with Playwright. CHROME_BIN can select a Chromium installation.

By default use web/index.html. Supply VECTOR.html to exercise the offline bundle.
The initial loop calls Course directly. The second part opens real briefings,
assembles hardware and applies settings using browser controls.
"""
from pathlib import Path
import os
import sys

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "web/index.html") if len(sys.argv) == 1 else Path(sys.argv[1]).resolve()

ALL_CONTROLS = """
() => {
  let applied, destination, closed, n = 0;
  for (const c of ExamCases) {
    const count = c.id === 13 ? 3 : c.stages.length;
    for (let step = 0; step < count; step++) {
      const history = [];
      if (c.id !== 13) for (const a of c.stages.slice(0,step+1)) {
        history.push({...a.solve(a.start,history), x:a.start});
      }
      const current = c.id === 13
        ? Sprint.motor({pressure:3, volume:50, rate:20}) : history.at(-1);
      function open() {
        applied = destination = closed = 0;
        Course.open({c,step,history,current,go:id=>destination=id,
                     close:()=>closed++, apply:v=>applied=v});
        return document.querySelector('dialog.cn');
      }
      const d = open();
      n++;
      const source = d.querySelector('.cnSource').textContent;
      if (!source.includes(c.source) || !source.includes(c.page))
        throw Error("Missing packet or page for " + c.id);
      const slider = d.querySelector('input[type=range]');
      for (const end of ['max','min']) {
        slider.value = slider[end];
        slider.dispatchEvent(new Event('input'));
        if (/undefined|NaN|Infinity/.test(d.outerHTML))
          throw Error('Invalid number in ' + c.id + ' step ' + step);
        if (d.scrollWidth>d.clientWidth+1)
          throw Error('Horizontal overflow in ' + c.id);
      }
      const expected = +slider.value;
      d.querySelector('[data-accept]').click();
      if (closed!==1 || applied!==expected || Course.active)
        throw Error('Apply failed in ' + c.id);
      open().querySelector('.cnLink').click();
      if (!ExamCases.some(e=>e.id===destination && e.id!==c.id) || Course.active)
        throw Error('Broken comparison in ' + c.id);
    }
  }
  return [ExamCases.length,n];
}
"""


def check_ui(page):
    loc = page.locator
    ev = page.evaluate

    def op(action):
        loc(f'[data-op="{action}"]').first.click()

    def assemble(mid):
        op("build")
        for i in range(4):
            loc(f'[data-fit-part="{i}"]').click()
            loc(f'[data-fit-slot="{i}"]').click()
        port = ev(f"Fitting.kits[{mid}].port")
        loc(f'[data-fit-port="{port}"]').click()
        loc("[data-fit-install]").click()

    def enter_number(x):
        loc("#cnNumber").fill(str(x))
        loc("#cnNumber").press("Enter")

    ev('VectorDeck.action("brief:13")')
    assert loc(".opPreview h1").inner_text() == "Night Shift"
    op("notes")
    assert loc(".cnSource").is_hidden()
    loc(".cnFolds summary").nth(2).click()
    assert "MIDTERM 1" in loc(".cnSource").inner_text().upper()
    assert loc(".cn aside svg").evaluate("el=>getComputedStyle(el).cursor") == "crosshair"
    loc(".cnLink").click()
    assert loc(".opPreview h1").inner_text() == "Hangar Blackout"
    assert not ev("Course.active")
    print("Mission board → class notes → related mission passed.")

    ev('VectorDeck.action("brief:13")')
    assemble(13)
    assert loc("#command").input_value()==""
    assert not loc('[data-op="baseline"]').count()
    assert loc('[data-op="commit"]').is_disabled()
    op("hint")
    assert loc(".tSolution").is_hidden()
    assert not loc('[data-op="baseline"]').count()
    op("solution")
    assert loc(".tSolution").is_visible()
    assert loc("#command").input_value()==""
    op("baseline")
    op("notes")
    box = loc(".cn aside svg").bounding_box()
    page.mouse.move(box["x"] + box["width"] * 0.2, box["y"] + box["height"] * 0.5)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] * 0.8, box["y"] + box["height"] * 0.5, steps=4)
    page.mouse.up()
    assert float(loc("#cnNumber").input_value()) > 3.8
    loc("[data-reset]").click()
    assert float(loc("#cnNumber").input_value()) == 3
    enter_number(4.5)
    assert float(loc("[data-test]").inner_text()) > 70
    loc("[data-accept]").click()
    assert float(loc("#command").input_value()) == 4.5
    op("part:2")
    page.keyboard.press("c")
    assert "Governor" in loc("label[for=cnNumber]").text_content()
    enter_number(30)
    page.keyboard.press("Escape")
    assert not ev("Course.active")
    assert float(loc("#command").input_value()) == 20
    print("Engine assembly, graph drag, reset, 4.5 MPa transfer and keyboard cancellation passed.")

    # Regression: the old pressure increment jumped across the reserve target.
    # The user controls admitted mass, not pressure. No answer is on the form.
    ev('VectorDeck.action("brief:7")')
    assemble(7)
    assert loc("#command").input_value()==""
    assert loc('[data-op="commit"]').is_disabled()
    op("hint")
    assert loc(".tSolution").is_hidden()
    assert "8.213" not in loc(".opCover").inner_text()
    op("solution")
    assert "8.213" in loc(".tSolution").inner_text()
    assert loc("#command").input_value()==""
    op("resume")
    loc("#command").fill("8.212")
    loc("#command").press("Tab")
    op("plus")
    assert float(loc("#command").input_value())==8.213
    assert float(loc("#result").inner_text().split()[0])==10.0
    page.wait_for_selector('[data-op="commit"]:enabled')
    op("commit")
    op("continue")
    assert loc("#command").input_value()==""
    op("hint")
    op("solution")
    op("applySample")
    assert float(loc("#command").input_value())==300
    page.wait_for_selector('[data-op="commit"]:enabled')
    op("commit")
    assert loc(".vDock").is_visible()
    print("Reserve 10.00 MPa, hidden answers, 0.001 kg control and second-stage installation passed.")

    ev('VectorDeck.action("brief:6")')
    assemble(6)
    op("plus")
    op("notes")
    timer = loc("#time").text_content()
    assert loc(".cnSource").is_hidden()
    loc(".cnFolds summary").nth(2).click()
    assert "MIDTERM 2" in loc(".cnSource").inner_text().upper()
    enter_number(615)
    assert loc("[data-ok]").inner_text().lower() == "on target"
    loc(".cnFolds summary").nth(1).click()
    assert "35.55%" in loc("dialog.cn").inner_text()
    page.wait_for_timeout(1100)
    assert timer == loc("#time").text_content()
    loc("[data-accept]").click()
    assert float(loc("#command").input_value()) == 615
    assert "0.900" in loc("#result").text_content()
    page.wait_for_selector('[data-op="commit"]:enabled')
    op("commit")
    op("continue")
    op("notes")
    enter_number(30.5)
    assert 40 < float(loc("[data-test]").inner_text()) < 40.1
    loc("[data-accept]").click()
    assert float(loc("#command").input_value()) == 30.5
    print("Rankine pause, worked reference, 615°C transfer and downstream 30.5 kg/s at 40 MW passed.")


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROME_BIN"),
        args=["--disable-webgl", "--no-sandbox"],
    )
    page = browser.new_page(viewport={"width":1366, "height":768}, offline=True)
    page.set_default_timeout(7500)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(SOURCE.as_uri())
    print("Offline Chromium", SOURCE.name)
    missions, controls = page.evaluate(ALL_CONTROLS)
    assert (missions, controls) == (15, 38)
    print(f"{missions} missions and {controls} controls passed extrema, source, apply and link checks.")
    check_ui(page)
    assert not errors, errors
    browser.close()
