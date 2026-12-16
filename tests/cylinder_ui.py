"""An inspection window follows vehicle load without any change in power or speed."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
from browser import CLOCK,PREINSTALLED
from v8ui import dock,engine,gas
src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/"VECTOR.html"
with sync_playwright() as pl:
    b=pl.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--no-sandbox","--disable-webgl"])
    p=b.new_page(viewport={"width":1440,"height":900},offline=True,has_touch=True)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.add_init_script(CLOCK+PREINSTALLED)
    p.goto(src.as_uri())
    p.set_default_timeout(5000)
    p.evaluate("""window.op=v=>document.querySelector('[data-op="'+v+'"]').click();
      window.adv=n=>{while(n-->0)stepFrame()};
      VectorDeck.action('play:13');
      window.cyl=()=>drawMotor.readout(document.querySelector('#srCut canvas').getContext('2d'));
      void 0;
    """)
    ev,q,key=p.evaluate,p.locator,p.keyboard.press
    engine(p)
    ev("op('commit')")
    dock(p)
    ev('adv(15)')
    assert q('#srCut').is_hidden()
    gas(p)
    ev('adv(3)')
    key('x')
    ev('adv(1)')
    assert q('#srCut').is_visible()
    assert "47.0 kW" in q('#wheel').inner_text()
    assert "100% load" in q('.shaftTrace').inner_text()
    r=ev('cyl()')
    assert r['expanding'] and r['pressure']>0
    ev('adv(7)')
    assert not ev('cyl().expanding')
    assert ev('cyl().area')>238
    assert q('#srCut strong').inner_text()=='Return'
    if os.getenv('QA'):p.screenshot(path='/tmp/scope7.jpg',quality=96)
    p.keyboard.up('w')
    ev('adv(1)')
    assert "8% load" in q('.shaftTrace').inner_text()
    p.keyboard.down('s')
    ev('adv(1)')
    assert "0% load" in q('.shaftTrace').inner_text()
    assert q('#wheel').inner_text()=='0.0 kW'
    p.keyboard.up('s')
    key('p')
    snap=ev('cyl()')
    ev('adv(10)')
    assert snap==ev('cyl()')
    key('Escape')
    ev('adv(3)')
    assert snap!=ev('cyl()')
    for w,h in [(1440,900),(768,405),(360,740)]:
        p.set_viewport_size({"width":w,"height":h})
        ev("adv(1)")
        q('.srGlass').tap()
        assert q('#srCut').is_hidden()
        q('.srGlass').tap()
        assert q('#srCut').is_visible()
        assert ev("""() => {
          const [c,d,k]=['#srCut canvas','.vfDeck','.vfCue'].map(s=>document.querySelector(s).getBoundingClientRect());
          return c.bottom<d.top && c.width>0 && c.height>0 && c.right<=k.left;
        }"""),(w,h)
        if os.getenv('QA'):p.screenshot(path=f'/tmp/scope7-{w}.jpg',quality=93)
    assert not errors,errors
    print('Live V12 cutaway, expansion and return, pedal load, braking, touch, pause and visibility passed.')
    b.close()
