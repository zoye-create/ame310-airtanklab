"""Real key presses from the home screen. Check secondary paths, hidden data and viewport fit."""
import os, re
from pathlib import Path
from playwright.sync_api import sync_playwright
game = (Path(__file__).resolve().parents[1] / 'VECTOR.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--disable-webgl","--no-sandbox"])
    p=b.new_page(viewport={"width":1366,"height":768},offline=True)
    p.set_default_timeout(4500)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(game)
    q=p.locator
    press=p.keyboard.press
    ev=p.evaluate
    def clean():
        text=q('body').inner_text()
        assert not re.search(r'AME 310|Midterm|Professor mode|Exam setup|Additional Exam|Final · Q[0-9]+|TEST CENTER',text,re.I),text[:190]
    clean()
    press('Enter')
    assert q('[data-fit-part]:focus').count()==1
    clean()
    print('Fresh load to first assembly part with one Enter press.')
    ev('VectorDeck.go("home")')
    q('[aria-label="Next mission"]').focus()
    press('Enter')
    assert q('[aria-label="Next mission"]:focus').count()
    assert q('.hqInfo h2').inner_text()=='Hangar Blackout'
    press('ArrowLeft')
    assert q('.hqInfo h2').inner_text()=='Night Shift'
    q('.vBrief').click()
    clean()
    press('ArrowDown')
    press('ArrowDown')
    assert q('.opPreview h1').inner_text()=='Runway Lift'
    assert q('.vCases .active:focus').count()
    press('Enter')
    assert q('.mf-work').is_visible()
    print('Carousel and board selection, logical focus and direct launch passed.')
    ev('VectorDeck.go("home")')
    press('m'); p.keyboard.type('jet');press('ArrowDown');press('Enter')
    assert q('.opPreview h1').inner_text()=='Intake Surge'
    press("Escape")
    assert q('.vPlay:focus').count()
    clean()
    for i in range(1,16):
        ev(f'VectorDeck.action("brief:{i}")')
        clean()
        q('[data-op=notes]').click()
        clean()
        assert q('.cnSource').is_hidden()
        q('.cnFolds summary').nth(2).click()
        assert q('.cnSource').is_visible()
        press("Escape")
        q('[data-op=build]').click()
        clean()
    print("All 15 briefs, note overlays and assemblies clean. Exact citations available inside Source.")
    ev("""localStorage.setItem('ve2.installed4',JSON.stringify({13:true}));VectorDeck.action('play:13')""")
    q('[data-pin="2"]').focus()
    press("Enter")
    assert q('#slider:focus').count()
    n=float(q('#slider').input_value());press('ArrowRight')
    assert float(q('#slider').input_value())>n
    clean()
    print('V12 governor pin accepted Enter and arrow input.')
    for w,h in [(360,800),(740,360),(844,390),(900,700),(1024,600),(1280,720),(1440,900)]:
        p.set_viewport_size({'width':w,'height':h})
        ev('VectorDeck.go("home")')
        for k in (1,2,3,4,5,6):
            press(str(k));clean()
            bb=q('.vPlay').bounding_box()
            assert bb['x']+bb['width']<=w+1 and bb['y']+bb['height']<=h+1,(w,h,bb)
            assert ev("document.documentElement.scrollWidth<=innerWidth+1")
        if os.getenv('QA'):p.screenshot(path=f'/tmp/compact6-{w}.jpg')
        print(f'{w} x {h} all six primary actions within viewport.')
    assert not errors,errors
    b.close()
