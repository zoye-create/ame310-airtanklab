"""Lunar approach, braking, breakup, saved outcomes and viewport checks."""
import os,sys
from pathlib import Path
from browser import CLOCK,PREINSTALLED
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--disable-webgl','--no-sandbox'])
 p=b.new_page(viewport=dict(width=1440,height=900),offline=True)
 errors=[]
 p.on("pageerror",lambda err:errors.append(str(err)))
 p.add_init_script(CLOCK+PREINSTALLED)
 p.set_default_timeout(4000)
 ev=p.evaluate
 p.goto(Path(sys.argv[1] if len(sys.argv)>1 else 'VECTOR.html').resolve().as_uri())
 def cap(name):
  assert not errors,(name,errors)
  if os.getenv('LUNAR_SHOTS'):p.screenshot(path=str(Path(os.environ['LUNAR_SHOTS'])/(name+'.jpg')),quality=94)
 ev("""() => {
   window.get=q=>document.querySelector(q);
   window.op=a=>get('[data-op="'+a+'"]').click();
   window.adv=n=>{for(let i=0;i<n;i++)stepFrame()};
   window.inputNum=x=>{const n=get('#command'); n.value=x;n.dispatchEvent(new Event('change',{bubbles:true}))};
   window.dock=()=>{get('[data-dock-next]').click();adv(10)};
   VectorDeck.action('brief:15');
   stepFrame();op('open');adv(2)
 }""")
 cap('bench')
 if not ev("!!get('#command')"):print(ev("get('#surface').innerText"));sys.exit(2)
 ev("inputNum(345);adv(2);op('commit');adv(2);inputNum(.50);adv(2);op('commit');adv(3)")
 cap('dock')
 ev("dock();dock();dock()")
 cap('start')
 p.keyboard.down('d');ev("adv(38)")
 cap('drift')
 ev("for(let i=0;i<100&&get('.lmCue span').textContent.includes('Move right');i++)adv(1)")
 p.keyboard.up('d')
 cap('align')
 ev("for(let i=0;i<100&&!get('.lmCue b').textContent.includes('Hold W');i++)adv(1)")
 p.keyboard.down('w')
 ev('adv(30)');cap('brake')
 ev('adv(65)');cap('near')
 ev('adv(60)');cap('land')
 ev('adv(55)');cap('result')
 assert p.locator(".floatingReport.passed").is_visible()
 print('win',ev("get('.opReview')?.innerText"))
 p.keyboard.up('w')
 ev("op('rerun');adv(3)");p.keyboard.down('d')
 ev("adv(10);for(let i=0;i<100&&get('.lmCue span').textContent.includes('Move right');i++)adv(1)")
 p.keyboard.up('d')
 ev("for(let i=0;i<120&&!get('.vf').dataset.outcome;i++)adv(1)")
 cap('contact')
 ev('adv(8)');cap('debris')
 ev('adv(11)');cap('crater')
 ev('adv(43)');cap('wreck')
 assert p.locator(".floatingReport.failed").is_visible()
 assert ev("JSON.parse(localStorage.getItem('ve2.trials4')).length===2")
 print('loss',ev("get('.opReview')?.innerText"))
 for idx,(w,h) in enumerate([(390,844),(320,512),(852,393),(1040,580)]):
  p.set_viewport_size(dict(width=w,height=h))
  ev("Finishes.save(3,"+str(idx+1)+");op('rerun');adv(3)")
  cap("intro"+str(w))
  p.keyboard.down("d");ev("adv(40)")
  cap("flight"+str(w));p.keyboard.up("d")
  ev("adv(106)");cap("crash"+str(w))
 print("No errors at four mobile and desktop sizes")
 b.close()

