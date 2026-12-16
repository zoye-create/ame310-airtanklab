"""Run with Playwright Chromium. Includes normal input events and pause / disposal checks."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
WEB=Path(__file__).resolve().parents[1]/"web"
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or os.getenv("CHROME_BIN"),args=["--no-sandbox","--disable-webgl"])
    p=browser.new_page(viewport={"width":1280,"height":720},offline=True)
    p.set_content('<div id="stage" hidden><canvas id="world"></canvas><canvas id="lite"></canvas><canvas id="overlay"></canvas></div><div id="box" style="width:100%;height:100%;position:relative"></div>')
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    for name in ["style","deck"]:
        p.add_style_tag(path=WEB/(name+".css"))
    ev=p.evaluate
    ev("""window.ExamCases=[];window.tones=[];window.Radio={ping:k=>tones.push(k)};
       window.pending=new Map();window.frameId=0;window.now=0;
       window.requestAnimationFrame=fn=>{pending.set(++frameId,fn);return frameId};
       window.cancelAnimationFrame=id=>pending.delete(id);
       window.step=()=>{now+=100;let list=[...pending.values()];pending.clear();list.forEach(f=>f(now))};void 0""")
    for name in ["vendor/three.min","thermo","flight","world","aircraft","visual","aero","finishes","skyport","flyoff"]:
        p.add_script_tag(path=WEB/(name+".js"))
    ev("""window.frozen=false;window.finished=[];const realDraw=Optics.draw;
       Optics.draw=(s,dt)=>{
         if(s.runout) window.past=s;
         else window.pos={x:s.f.x,y:s.f.alt,target:s.gates[s.index],view:s.view};
         realDraw(s,dt)
       };
       window.launchJet=(id,inputs)=>{
         window.past=null;
         const c=ExamCases.find(m=>m.id===id),history=[];
         c.stages.forEach((a,i)=>{const x=inputs?.[i]??a.start;history.push({...a.solve(x,history),x})});
         window.cancelFlight=flyoff(document.querySelector('#box'),{id,history,quality:'lite',paused:()=>frozen,onEnd:v=>finished.push(v)});
         step();
       };
       window.key=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
       window.drive=()=>{const held=new Set();key('keydown','Shift');
        for(let i=0;i<300&&pending.size&&!past;i++){
          const x=pos.target.x-pos.x,y=pos.target.alt-pos.y;
          for(const [k,on] of Object.entries({d:x>15,a:x< -15,w:y>11,s:y< -11})){
           if(on&&!held.has(k)){key('keydown',k);held.add(k)}
           if(!on&&held.delete(k))key('keyup',k)
          }
          step()
        }
       };void 0""")
    for i,inputs in enumerate(([11.15,280.3,4400],[162.5,101.9],[14.125,2139,14.7],None)):
        case=10+i%3
        ev("([id,inputs])=>launchJet(id,inputs)",[case,inputs])
        assert ev("document.querySelector('#lite').width===1280")
        p.keyboard.press("2")
        assert ev("step();pos.view==='cockpit'")
        p.keyboard.press("1")
        ev("step()")
        assert ev("pos.view==='chase'")
        ev("document.querySelector('[data-go]').click();step();step();frozen=true")
        reading=ev("document.querySelector('.fo-time').innerText")
        ev("for(let i=0;i<6;i++)step()")
        assert reading==ev("document.querySelector('.fo-time').innerText")
        ev("frozen=false;drive()")
        assert ev("!!past && pending.size===1 && document.querySelector('.fo-finished')!==null")
        before=ev("past.f.z")
        ev("for(let i=0;i<20;i++)step()")
        assert ev("past.f.z")<before-150
        assert ev("past.stop===finished.at(-1)")
        ev("cancelFlight();step()")
        assert ev("finished.length")==i+1
        assert ev("document.querySelector('#stage').parentNode===document.body&&document.querySelector('#stage').hidden&&!pending.size")
        assert ev("finished.at(-1).win")==(i<3)
        print(case,ev("finished.at(-1)"))
    assert ev("tones.includes('warn')")
    assert not errors,errors
    print("Pilot input, cameras, pause, cleanup, win and failure flypasts, single callback and warning events passed.")
    browser.close()
