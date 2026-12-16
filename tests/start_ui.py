"""Check Night Shift grid, including the tall variants with ghost and power warning."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
from browser import CLOCK,PREINSTALLED
from v8ui import dock, engine

src=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'VECTOR.html'
sizes=[(1440,900),(1050,680),(1024,768),(800,460),(740,360),(568,320),
       (540,360),(540,810),(420,725),(375,667),(360,740),(320,568),
       (390,844),(412,800),(1366,768),(1140,625),(640,480)]
with sync_playwright() as pl:
    b=pl.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--no-sandbox","--disable-webgl"])
    p=b.new_page(viewport={"width":1440,"height":900},offline=True,has_touch=True)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.add_init_script(CLOCK+PREINSTALLED)
    p.add_init_script("try{localStorage.setItem('ve2.nightShift.best.1',JSON.stringify({rows:[[0,0,0],[3,55,0],[18,700,0]]}))}catch{}")
    p.goto(src.as_uri())
    p.set_default_timeout(5000)
    ev,q,k=p.evaluate,p.locator,p.keyboard.press
    ev("""window.op=v=>document.querySelector('[data-op="'+v+'"]').click();
    window.adv=n=>{while(n-->0)stepFrame()};
    VectorDeck.action('play:13');
    """)
    engine(p)
    ev("op('part:0')")
    q("#command").fill("4.5")
    q("#command").press("Enter")
    ev("op('commit')")
    dock(p)
    ev('adv(15)')
    assert "overheat" in q(".srReady strong").inner_text()
    for expanded in (False,True):
        if expanded:k('x')
        for w,h in sizes:
            p.set_viewport_size(dict(width=w,height=h))
            ev('adv(1)')
            ok=ev("""() => {
              const [a,b,c,e]=['.vfData','.srReady','.vfDeck','[data-start]'].map(s=>document.querySelector(s).getBoundingClientRect());
              return (a.right<=b.left || b.top>=a.bottom) && b.bottom<=c.top && e.bottom<=b.bottom;
            }""")
            assert ok,(w,h,expanded)
    q(".raceGhost input").click()
    p.keyboard.down('ArrowUp')
    ev("adv(25)")
    assert q(".srTree b").inner_text()=="GO" and q("#dist").inner_text()=="700 m"
    ev("adv(5)")
    p.keyboard.up('ArrowUp')
    assert q(".srReady").is_hidden() and q('#dist').inner_text()!='700 m'
    assert not errors,errors
    print(len(sizes)*2,'grid layouts passed with ghost and hot-tune warning. ArrowUp launches after ghost toggle.')
    b.close()
