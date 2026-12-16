"""Offline regression checks for tuning, answer disclosure and compact screens.

Preinstalled parts allow all cases to be exercised without bypassing any setup
or installation controls. fit_play.py covers the separate assembly flow.
Pass the packed HTML as an optional argument to test an offline build.
"""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright

from browser import CLOCK, PREINSTALLED, SETTINGS


SOURCE = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]/"web/index.html"
BROWSER = os.getenv("CHROME_BIN") or os.getenv("CHROMIUM_PATH")
CONTROLS = r"""
() => {
    const q = s => document.querySelector(s);
    const op = k => q('[data-op="'+k+'"]');
    const check = (ok,msg) => {if(!ok) throw Error(msg)};
    function hit(el) {
        check(el && !el.disabled, "Missing or disabled control "+el?.dataset?.op);
        el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
        const r=el.getBoundingClientRect();
        check(r.width>0 && r.height>0 && el.contains(document.elementFromPoint(
            r.x+r.width/2, r.y+r.height/2)), "Obscured "+(el.dataset.op||el.id||el.innerText));
    }
    function tap(k) { const button=op(k);hit(button);button.click() }
    function start(id) {
        VectorDeck.action("brief:"+id);
        stepFrame();tap("open");stepFrame()
    }
    function lock() {
        for(let j=0;j<26 && op("commit")?.disabled;j++)stepFrame();
        tap("commit");
        if(op("continue"))tap("continue");
    }
    function guided(id) {
        start(id);
        const count=id===13 ? 1 : ExamCases.find(c=>c.id===id).stages.length;
        for(let i=0;i<count;i++){
            const input=q("#command");
            hit(input);hit(q("#slider"));
            check(!input.value && op("commit").disabled, "Unexpected initial value");
            check(!/\d/.test(q("#substitution").innerText), "Premature numerical substitution");
            check(!op("solution") && !op("baseline") && !op("applySample"), "Visible answer");
            tap("hint");
            check(q(".tSolution").hidden && !q(".tSolution").innerText, "Hint exposed answer");
            tap("solution");
            check(!q(".tSolution").hidden && !input.value, "Answer applied on reveal");
            tap(id===13?"baseline":"applySample");
            check(q("#command").value!=="" && !q("#command").validity.stepMismatch,
                  "Answer does not fit the numeric control");
            lock();
        }
        hit(q("[data-dock-next]"));
    }
    window.probe={start,tap,lock,guided};
}
"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=BROWSER,args=["--disable-webgl","--no-sandbox"])
    page=browser.new_page(offline=True)
    page.add_init_script(CLOCK+PREINSTALLED)
    errors=[]
    page.on("pageerror",lambda exc:errors.append(str(exc)))
    page.set_default_timeout(5000)
    page.goto(SOURCE.as_uri())
    ev=page.evaluate
    ev(CONTROLS)
    for width,height in [(320,568),(844,390)]:
        page.set_viewport_size({"width":width,"height":height})
        for mid in range(1,16):
            try:
                ev("id=>probe.guided(id)",mid)
                assert not errors,errors
            except Exception as cause:
                raise AssertionError((width,height,mid)) from cause
        print(width,height,"all 15 guided tunes reached the installation controls.")

    page.set_viewport_size({"width":390,"height":844})
    field=page.locator("#command")
    def enter(x):
        field.focus()
        page.keyboard.press("Control+a")
        page.keyboard.press("Backspace")
        page.keyboard.type(str(x))
        page.keyboard.press("Enter")
        assert float(field.input_value())==float(x),(x,field.input_value())
        assert float(page.locator("#slider").input_value())==float(x)

    for mid in range(1,16):
        ev("id=>probe.start(id)",mid)
        if mid==13:
            ev("probe.tap('resetTune')")
            for j,v in enumerate([3,50,20]):
                ev("i=>probe.tap('part:'+i)",j)
                assert field.input_value()==""
                enter(v)
            ev("probe.lock()")
        else:
            for v in SETTINGS[mid]:
                enter(v)
                ev("probe.lock()")
        assert page.locator(".vDock").is_visible(),mid
        assert not errors,errors
    print("All 15 missions accepted direct keyboard entry including signed and three-decimal values.")

    # A valid prefix followed by an out-of-range digit must not leave a
    # previously complete engine authorized for installation after focus moves.
    ev("probe.start(13);probe.tap('resetTune')")
    commit=page.locator('[data-op="commit"]')
    dyno=page.locator('[data-op="dyno"]')
    def no_substitution():
        for selector in ["#substitution","#result","#secondary"]:
            reading=page.locator(selector).inner_text()
            assert not any(ch.isdigit() for ch in reading),reading
    no_substitution()
    ev("probe.tap('inspect')")
    no_substitution()
    ev("probe.tap('inspect');probe.tap('hint');probe.tap('solution');probe.tap('baseline')")
    assert commit.is_enabled() and dyno.is_enabled()
    for bad in ["299","999",""]:
        field.focus()
        page.keyboard.press("Control+a")
        page.keyboard.press("Backspace")
        page.keyboard.type(bad)
        page.keyboard.press("Tab")
        assert field.get_attribute("aria-invalid")=="true"
        assert commit.is_disabled() and dyno.is_disabled()
        page.locator('[data-op="part:1"]').click()
        assert field.input_value()=="50"
        assert field.get_attribute("aria-invalid")!="true"
        assert commit.is_disabled() and dyno.is_disabled()
        no_substitution()
        page.locator('[data-op="part:0"]').click()
        assert field.input_value()==""
        assert commit.is_disabled()
        enter(3)
        assert commit.is_enabled() and dyno.is_enabled()
    print("V12 initial and inspection displays, rejected input, blur, part switch and correction passed.")

    ev("probe.start(7)")
    enter(8.212)
    field.press("ArrowUp")
    field.press("Enter")
    assert field.input_value()=="8.213"
    assert float(page.locator("#result").inner_text().split()[0])==10.0
    ev("probe.lock()")
    page.locator('[data-op="hint"]').click()
    page.keyboard.press("Shift+Tab")
    assert ev("document.activeElement.dataset.op") == "solution"
    page.keyboard.press("Enter")
    assert ev("document.activeElement.dataset.op") == "applySample"
    assert not field.input_value()
    page.keyboard.press("Enter")
    assert field.input_value()=="300"
    ev("probe.tap('prev:0')")
    assert field.input_value()=="8.213"
    ev("probe.lock()")
    assert field.input_value()=="300"
    ev("probe.lock()")
    page.keyboard.press("Escape")
    assert page.locator(".opCover").is_visible()
    page.keyboard.press("Escape")
    ev("probe.tap('back');probe.tap('open')")
    assert field.input_value()==""
    enter(8)
    ev("for(let j=0;j<420&&!document.querySelector('.opReview');j++)stepFrame()")
    assert page.locator(".opReview.failed").is_visible()
    page.keyboard.press("r")
    assert field.input_value()=="8"
    enter(8.213)
    ev("probe.lock()")
    assert field.input_value()==""
    assert not errors,errors
    print("Keyboard step to 10.000 MPa, hint focus, previous step, pause, back, timed failure and R retry passed.")
    browser.close()
