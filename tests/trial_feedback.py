"""Drive the visible vehicle UI with a deterministic clock. Use CHROME_BIN to select Chromium."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
from browser import CLOCK,PREINSTALLED
from v8ui import dock,engine,gas

url=(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'web/index.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--disable-webgl","--no-sandbox"])
    p=b.new_page(viewport={"width":1280,"height":720},offline=True)
    errors=[]
    p.on("pageerror", lambda e:errors.append(str(e)))
    p.add_init_script(CLOCK+PREINSTALLED)
    p.set_default_timeout(4000)
    ev=p.evaluate
    def start(mid,values):
        p.goto(url)
        ev("""([mid,values])=>{
          window.get=q=>document.querySelector(q);
          window.op=a=>get('[data-op="'+a+'"]').click();
          window.advance=n=>{for(let i=0;i<n;i++)stepFrame()};
          VectorDeck.action('brief:'+mid);
          stepFrame();op('open');
          for(const v of values){
            const num=get('#command');
            num.value=v;num.dispatchEvent(new Event('change',{bubbles:true}));op("commit");
          }
          stepFrame()
        }""",[mid,values])
        if mid==13:
            engine(p)
            ev("op('commit')")
        dock(p)
        ev("stepFrame()")
        assert not errors,errors
        assert not any(word in p.locator('.opTrackArea').inner_text().lower() for word in ['midterm','ame 310','exam','final q'])
    def shot(label):
        if os.getenv("QA"): p.screenshot(path='/tmp/v6'+label+'.jpg',quality=90)
    def key(k,down=True):
        (p.keyboard.down if down else p.keyboard.up)(k)
    def assert_no_overlap():
        assert ev("""()=>{
          const c=get('.vfCue').getBoundingClientRect();
          return [...document.querySelectorAll('.vfData,.fo-panel')].every(e=>{
            const b=e.getBoundingClientRect();
            return c.right<=b.left||c.left>=b.right||c.top>=b.bottom||c.bottom<=b.top;
          })
        }""")
    start(10,[11.15,280.3,4400]);key('Shift');ev('advance(34)')
    assert ev("get('.vfGauge .pass').textContent")=="✓"
    assert ev("get('.vfEvent').dataset.result")=="pass"
    assert_no_overlap();shot('jet')
    for width,height in [(390,844),(980,650)]:
        p.set_viewport_size({'width':width,'height':height})
        assert_no_overlap()
        shot('jet'+str(width))
    p.set_viewport_size({"width":1280,"height":720})
    ev('advance(31)');shot('jetmiss')
    assert ev("get('.vfGauge .miss').textContent")=="×"
    assert 'Missed by' in ev("get('.vfEvent').textContent")
    key('Shift',False)
    print("Jet center and missed gate both registered while steering guidance stayed visible.")
    start(14,[3000,20]);key("w")
    ev("for(let i=0;i<120&&!get('.vfGauge .pass');i++)stepFrame()")
    assert ev("get('.vfEvent').dataset.result")=="pass"
    assert "A" in ev("get('.vfCue').textContent")
    assert_no_overlap();shot('boat')
    ev("for(let i=0;i<50&&!get('.vfGauge .miss');i++)stepFrame()")
    assert 'Missed by' in ev("get('.vfEvent').textContent")
    key('w',False);shot('boatmiss')
    print("Waterjet center and miss feedback passed, next turn available immediately.")
    start(13,[]);gas(p)
    ev("for(let i=0;i<100&&parseInt(get('#dist').innerText)>630;i++)stepFrame()")
    key('a');ev('advance(4)');key('a',False)
    ev("for(let i=0;i<45&&!get('.vfEvent').dataset.result;i++)stepFrame()")
    assert ev("get('.vfEvent').dataset.result")=="pass"
    assert_no_overlap();shot('race');key('w',False)
    print('Car barrier clearance registered.')
    start(15,[345,0.5]);key("d")
    ev("for(let i=0;i<100&&get('.lmCue span').textContent.includes('Move right');i++)stepFrame()")
    key("d",False)
    ev("for(let i=0;i<100&&!get('.lmCue b').textContent.includes('Brake in');i++)stepFrame()")
    assert 'Brake in' in ev("get('.lmCue b').textContent")
    assert_no_overlap();shot('brake')
    ev("for(let i=0;i<30&&!get('.lmCue b').textContent.includes('Hold W');i++)stepFrame()")
    key('w');ev("for(let i=0;i<150&&get('.vfEvent').textContent!=='Soft approach';i++)stepFrame()")
    assert ev("get('.vfEvent').textContent")=='Soft approach'
    shot("soft");ev("advance(135)");key("w",False)
    assert "Touchdown confirmed" in p.locator('.opReview').inner_text()
    print("Lunar brake preview and safe landing passed.")
    assert not errors,errors
    b.close()
