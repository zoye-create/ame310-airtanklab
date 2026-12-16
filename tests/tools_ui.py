from playwright.sync_api import sync_playwright
from pathlib import Path
import re,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=['--disable-webgl','--no-sandbox'])
 p=b.new_page(viewport={'width':1280,'height':768},offline=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto((Path(__file__).resolve().parents[1]/"VECTOR.html").as_uri())
 p.set_default_timeout(3000)
 q=p.locator
 ev=p.evaluate
 press=p.keyboard.press
 p.keyboard.press("h")
 assert ev("document.activeElement.dataset.pfTab")=="Controls"
 press('ArrowLeft')
 assert q('[data-pf-level=high]').is_visible()
 q('[data-pf-level=high]').focus()
 press('ArrowDown')
 assert ev("document.activeElement.dataset.pfLevel")=="eco"
 assert q('[data-pf-level=high]').get_attribute("aria-pressed")=="true"
 press('Enter')
 assert q('[data-pf-level=eco]').get_attribute("aria-pressed")=="true"
 q('[data-pf-preset=Quiet]').click()
 assert q('[data-pf-mix=engine]').input_value()=="14"
 q('[data-pf-undo]').click()
 assert q('[data-pf-mix=engine]').input_value()=="38" and q('[data-pf-level=high]').get_attribute("aria-pressed")=="true"
 assert q('[data-pf-undo]').is_hidden()
 press('Escape')
 print('Modes, focus traversal, keyboard activation and Undo passed')
 ev("VectorDeck.go('professor')")
 q('[data-l=start-charge]').click()
 assert q('[data-t]').inner_text()=='0 s'
 q('[data-l=end-charge]').click()
 assert q('[data-t]').inner_text()=='120 s'
 print('Charge timeline start and end passed')
 ev("VectorDeck.go('facility')")
 for i,v in enumerate([1.1,6]):
  q('[data-knob]').nth(i).evaluate("(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}",v)
 assert q('[data-l=next-station]').is_visible()
 q('[data-l=next-station]').click()
 assert q('[data-l=idx1]').get_attribute('aria-pressed')=='true'
 q('[data-l=idx0]').click()
 assert q('[data-knob]').first.input_value()=='1.1'
 assert 'completed' in q('[data-l=idx0]').get_attribute('aria-label')
 q('[data-l=reset]').click()
 assert q('[data-knob]').first.input_value()=='1.35'
 print('Station progress, Next station, last setting and reset passed')
 ev("VectorDeck.go('analysis')")
 q('[aria-label="Replay time"]').focus();press('ArrowLeft')
 assert abs(float(q('[aria-label="Replay time"]').input_value())-119.75)<1e-7
 print('Recorder keyboard scrub at one sample passed')
 for w,h in [(360,640),(1280,768)]:
  p.set_viewport_size({'width':w,'height':h})
  for k in ['analysis','assembly','facility','professor','validation','investigations']:
   ev("VectorDeck.go('"+k+"')")
   assert not re.search(r'AME 310|Midterm|Professor mode|Exam |Part F',q('body').inner_text(),re.I)
   assert ev("Array.from(document.querySelectorAll('.vl,.vx-analyst,.pfDialog')).every(x=>x.scrollWidth<=x.clientWidth+1)"),k
 assert not errors,errors
 print('All six screens passed at 360 px and 1280 px')
 b.close()
