"""Run each solved lift through its installation, animated stroke and results."""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright
from browser import CLOCK, PREINSTALLED, SETTINGS, SOURCE
from v8ui import dock

path = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'), args=['--disable-webgl'])
    p = b.new_page(viewport=dict(width=1440, height=900),offline=True)
    p.set_default_timeout(3000)
    errors = []
    p.on('pageerror', lambda e: errors.append(e.stack))
    p.add_init_script(CLOCK+PREINSTALLED)
    p.goto(path.resolve().as_uri())
    ev = p.evaluate

    def act(v):
        ev("s=>document.querySelector(s).click()", '[data-op="'+v+'"]')

    def step(n=3):
        ev('n=>{for(let k=0;k<n;k++)stepFrame()}', n)
        assert not errors, errors

    def capture(name):
        if os.getenv('STATION_SHOTS'):
            p.screenshot(path=str(Path(os.getenv('STATION_SHOTS'))/f'dock8-station-{i}-{name}.jpg'),quality=94)

    step()
    ev('VectorDeck.go("missions")')
    step()
    for i in [1,2,3]:
        act("select:"+str(i))
        step()
        act("open")
        step()
        for j,x in enumerate(SETTINGS[i]):
            p.locator('#command').fill(str(x))
            p.locator('#command').press('Enter')
            step(20)
            act('commit')
            if j<len(SETTINGS[i])-1:
                act("continue")
        step()
        dock(p)
        step(4)
        assert p.locator('.vStation').count()==1
        act('pause')
        step(25)
        assert p.locator('.opReview').count()==0
        act('resume')
        step(9)
        capture('half')
        assert p.locator('.opReview').count()==0
        step(7)
        capture('stroke')
        step(3)
        capture('done')
        assert p.locator('.opReview h1').inner_text()=='Mission complete'
        print(i,p.locator('.revDetail').inner_text())
        step(20)
        assert p.locator('.opReview').count()==1
        act('back')
        assert not p.locator('.vStation').count()
    b.close()
