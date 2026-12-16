"""Open the packed HTML in WebGL High. Build and launch, then pass gate one without steering."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
from browser import CLOCK
from v8ui import dock
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':1024,'height':640},offline=True)
    p.set_default_timeout(60000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    p.add_init_script(CLOCK)
    target=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'VECTOR.html'
    p.goto(target.as_uri())
    p.keyboard.press("2")
    p.locator('.hqInfo .vBrief').click()
    p.evaluate("""()=>{
      const click=q=>document.querySelector(q).click();
      click('[data-op=build]');
      for(let i=0;i<4;i++){
        click('[data-fit-part="'+i+'"]');
        click('[data-fit-slot="'+i+'"]');
      }
      click('[data-fit-port="'+Fitting.kits[10].port+'"]');
      click('[data-fit-install]');
      for (const x of [11.15,280.3,4400]) {
        const num=document.getElementById("command");
        num.value=x;num.dispatchEvent(new Event('change',{bubbles:true}));
        click('[data-op=commit]');
      }
      stepFrame();
    }""")
    dock(p)
    p.evaluate('stepFrame()')
    assert p.locator('#world').is_visible() and not p.locator('#lite').is_visible()
    p.keyboard.down('Shift')
    output=Path(__file__).resolve().parents[1]/'results'/'crossing'
    output.mkdir(exist_ok=True,parents=True)
    for j,shot in zip((18,8,3,3,2),[None,"01-approach","02-entry","03-centered","04-score"]):
        p.evaluate('n=>{for(let i=0;i<n;i++)stepFrame()}',j)
        print(p.locator('.fo-score').inner_text(),p.locator('.fo-distance').inner_text())
        if shot:p.screenshot(path=str(output/(shot+'.jpg')),quality=90)
    p.keyboard.up('Shift')
    assert '1 clear' in p.locator('.fo-score').inner_text()
    p.keyboard.press("2")
    p.evaluate('stepFrame()')
    assert 'Chase' in p.locator('.fo-view').inner_text()
    assert not errors,errors
    print("Standalone WebGL. Assembly, installation, full boost, centerline crossing and cockpit switch passed.")
    b.close()
