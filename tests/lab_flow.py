"""Run against the offline release or pass web/index.html as an argument."""
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

source = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/"VECTOR.html"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN") or os.getenv("CHROMIUM_PATH"),
                                 args=['--no-sandbox','--disable-webgl'])
    page = browser.new_page(viewport={"width":1366,"height":768}, offline=True, has_touch=True)
    errors=[]
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.set_default_timeout(5000)
    page.goto(source.as_uri())
    q = page.locator
    ev = page.evaluate
    def button(k):
        return q(f'[data-l="{k}"]')
    def click(*names):
        for k in names:
            button(k).click()
    def fit(i):
        click(f'part{i}',f'slot{i}')
    def hose(*pins):
        click(*(f'port{p}' for p in pins))
    def lines():
        return set(ev("Array.from(document.querySelectorAll('[data-line]'),x=>+x.dataset.line)"))
    def seek(n):
        q('[data-charge]').evaluate("(el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}))}",n)
    def density():
        return int(q('[data-circuit]').get_attribute('data-grains'))
    def mass_gain():
        return float(q('.va-gauges strong').last.text_content())
    ev("VectorDeck.go('assembly')")
    assert button("port0").is_disabled()
    fit(4)
    tracer=q('[data-flow=preview] .va-current').first
    before=tracer.evaluate("el=>getComputedStyle(el).strokeDashoffset")
    page.wait_for_timeout(110)
    assert tracer.evaluate("el=>getComputedStyle(el).strokeDashoffset")!=before
    assert not lines()
    hose(0,1)
    assert lines()=={0}
    assert button("port2").is_disabled()
    fit(0)
    hose(3,2)
    fit(1)
    assert button("port4").is_disabled() and lines()=={0,2}
    assert not q("[data-flow=blocked] .va-current").count()
    click("flip1")
    hose(4,5)
    fit(2)
    hose(6,7)
    assert lines()=={0,2,4,6} and q('.va-glass .va-stream.charge').count()
    hose(2)
    assert lines()=={0} and not q('.va-glass .va-stream.charge').count()
    click("undo")
    assert lines()=={0,2,4,6}
    click("flip1")
    assert not q('.va-glass .va-stream.charge').count()
    assert lines()=={0,2}
    click("undo")
    assert lines()=={0,2,4,6}
    fit(3)
    fit(5)
    click("flip5")
    hose(8,9,10,11,12,13,14,15)
    assert lines()=={0,2,4,6,12,14}
    hose(2,6,2,6)
    assert not q('.va-glass .va-stream.charge').count() and lines()=={0}
    click('undo','undo','undo')
    assert lines()=={0,2,4,6,12,14}
    print('Part previews, early hoses, disconnected, reversed and crossed lines passed.')
    click('test')
    page.wait_for_function("document.querySelector('[data-charge]').value > 1")
    click('replay-test')
    paused=q('[data-charge]').input_value()
    page.wait_for_timeout(125)
    assert paused==q('[data-charge]').input_value()
    seek(0)
    assert q('[data-circuit]').evaluate("el=>el.classList.contains('va-no-dump')")
    seek(100)
    assert not q('[data-circuit]').evaluate("el=>el.classList.contains('va-no-dump')")
    assert abs(mass_gain()-13.3)<.05
    assert q('[data-test]').inner_text().find('13.26 g')>=0
    click('vent')
    assert lines()=={0,2,4,6} and not q('.va-stream.vent').count()
    click('test')
    seek(100)
    assert mass_gain()==20
    click('full','test')
    seek(0)
    initial=density()
    seek(50)
    assert mass_gain()==20 and density()>initial
    assert "5 / 10 s" in q("[data-states] .va-id").text_content()
    assert "8/8 lines" in q(".va-bottom .va-id").text_content()
    assert q("[data-held]").inner_text()=="Δm 20 g"
    assert q("[data-clock]").get_attribute("transform")=="translate(132 0)"
    seek(100)
    assert mass_gain()==40 and button('install').is_visible()
    assert not q('.va-stream.vent').count()
    print('Simulated charge, pause, scrub, vent shutoff, 13.26 g, 20 g and 40 g endpoints passed.')
    page.set_viewport_size({"width":360,"height":800})
    assert ev("document.querySelector('.va-scroll').scrollWidth===document.querySelector('.va-scroll').clientWidth")
    button('board-zoom').tap()
    assert ev("document.querySelector('.va-scroll').scrollWidth>document.querySelector('.va-scroll').clientWidth")
    button('board-zoom').tap()
    page.emulate_media(reduced_motion="reduce")
    click('vent','test')
    assert q('[data-charge]').input_value()=='100'
    assert not ev("document.querySelector('[data-circuit]').getAnimations({subtree:true}).length")
    click('replay-test','reset')
    assert not q('[data-charge]').count()
    ev("VectorDeck.go('professor')")
    click('start-charge')
    initial=density()
    click('end-charge')
    assert density()>initial
    assert not ev("document.querySelector('[data-circuit]').getAnimations({subtree:true}).length")
    assert not errors,errors
    print("Compact overview, touch zoom, reduced motion, replay cancellation and tour density passed.")
    browser.close()

