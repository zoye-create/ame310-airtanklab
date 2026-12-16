"""Component tests for installation mounting, input, visibility and cleanup.

Run CHROME_BIN=/path/to/chrome python tests/dock.py [standalone.html].
The dock receives sample stage histories, independent of the campaign solver tests.
"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

SOURCE = Path(__file__).resolve().parents[1] / 'web' / 'index.html'
CLOCK = """
let nextDockFrame=0, dockCallbacks=new Map(), dockStamp=300;
window.requestAnimationFrame=(fn)=>{
  dockCallbacks.set(++nextDockFrame,fn);
  return nextDockFrame;
};
window.cancelAnimationFrame=id=>dockCallbacks.delete(id);
window.advanceDock=(n=1)=>{
  for(let j=0;j<n;j++){
    const fs=Array.from(dockCallbacks.values());
    dockCallbacks.clear();
    dockStamp+=110;
    for(const f of fs)f(dockStamp);
  }
};
"""
HARNESS = """
window.displayDock=id=>{
  window.tear?.();
  const host=document.getElementById('surface');
  host.className='op dock';
  host.innerHTML='<div class="opBar">Installation</div><div class="opTrackArea"></div>';
  const mission=ExamCases.find(x=>x.id===id);
  const values=[];
  if(id!==13)for(const st of mission.stages)values.push(st.solve(st.start,values));
  window.actionLog={paused:false,starts:0,returns:0};
  const opt={
    mission,values,motor:{rate:20,pressure:3,volume:50},
    onReady:()=>actionLog.starts++,
    onBack:()=>actionLog.returns++,
    paused:()=>actionLog.paused
  };
  window.tear=Dock.mount(host.querySelector('.opTrackArea'),opt);
  advanceDock();
};
window.dockStep=()=>Number(document.querySelector('.vDock').dataset.dockStep);
window.cta=()=>document.querySelector('[data-dock-next]');
window.checkVisible=()=>{
  const panel=document.querySelector('.dControl');
  const box=panel.getBoundingClientRect();
  const fits=button=>{
    const rect=button.getBoundingClientRect();
    return rect.width>0 && rect.height>0 && rect.y>=box.top-1 && rect.bottom<=box.bottom+1
      && rect.x>=box.left-1 && rect.right<=box.right+1;
  };
  const cv=document.querySelector('.dStage canvas').getBoundingClientRect();
  return box.bottom<=innerHeight+1 && box.right<=innerWidth+1 && cv.height>110 && cv.width>150
    && fits(cta()) && fits(document.querySelector('[data-dock-back]'))
    && panel.scrollWidth<=panel.clientWidth+1;
};
void 0
"""


def check(page, file):
    failures = []
    page.on('pageerror', lambda err: failures.append(str(err.stack)))
    page.add_init_script(CLOCK)
    page.goto(file.resolve().as_uri())
    ev = page.evaluate
    ev(HARNESS)
    for mission in range(1, 16):
        ev(f'displayDock({mission})')
        assert ev("dockStep()===0 && checkVisible()"), mission
        assert ev("document.querySelectorAll('.dStat').length>0"), mission
        ev('actionLog.paused=true; cta().click(); advanceDock(2)')
        assert ev('!cta().disabled && dockStep()===0')
        ev('actionLog.paused=false')
        page.keyboard.down("Enter")
        page.keyboard.down("Enter")
        page.keyboard.up("Enter")
        assert ev('cta().disabled && dockStep()===0')
        ev("advanceDock(3);actionLog.paused=true;advanceDock(14)")
        assert ev("cta().disabled && dockStep()===0")
        ev("actionLog.paused=false;advanceDock(11)")
        assert ev("!cta().disabled && dockStep()===1 && checkVisible()"), mission
        ev("cta().click();cta().click();advanceDock(8)")
        assert ev("dockStep()===2 && checkVisible() && !actionLog.starts"), mission
        ev("cta().click();cta().click();document.querySelector('[data-dock-back]').click()")
        assert ev("actionLog.starts===1 && actionLog.returns===0")
        assert not failures, failures

    # Test actual pointer coordinates in both axes, including releasing too early.
    for mission, origin, dest, lock in [
        (13, (357, 101), (357, 320), (466, 320)),
        (15, (159, 332), (507, 332), (419, 332)),
    ]:
        ev(f'displayDock({mission})')
        box = page.locator(".dStage canvas").bounding_box()
        s = min(box["width"]/1010, box["height"]/540)

        def point(p):
            return (box["x"] + box["width"]/2 + (p[0]-500)*s,
                    box["y"] + box["height"]/2 + (p[1]-260)*s)

        page.mouse.move(*point(origin))
        page.mouse.down()
        page.mouse.move(*point(tuple((a+b)/2 for a, b in zip(origin, dest))))
        page.mouse.up()
        assert ev("advanceDock(4);dockStep()===0 && !cta().disabled")
        page.mouse.move(*point(origin))
        page.mouse.down()
        page.mouse.move(*point(dest), steps=4)
        page.mouse.up()
        assert ev("advanceDock(4);dockStep()===1")
        page.touchscreen.tap(*point(lock))
        assert ev("advanceDock(8);dockStep()===2 && !actionLog.starts")
        ev("document.querySelector('[data-dock-back]').click(); cta().click()")
        assert ev("!actionLog.starts && actionLog.returns===1")

    page.emulate_media(reduced_motion="reduce")
    ev("Finishes.save(0,3); Finishes.save(1,1); Finishes.save(2,2); Finishes.save(3,4)")
    for width, height in [(320, 568), (768, 360), (412, 840), (768, 1024), (1024, 640), (820, 528)]:
        page.set_viewport_size(dict(width=width, height=height))
        for mission in [1, 6, 7, 10, 11, 13, 14, 15]:
            ev(f'displayDock({mission})')
            for step in range(3):
                assert ev(f'dockStep()==={step} && checkVisible()'), (mission, width, height, step)
                ev("cta().click()")
            assert ev("actionLog.starts===1")
    ev("tear();advanceDock(4)")
    assert ev("!document.querySelector('.vDock') && actionLog.starts===1")
    assert not failures, failures
    print("Installations passed for all 15 missions, keyboard, pointer, touch, pause, cleanup, finishes and 6 responsive layouts.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=['--disable-webgl'])
        page = browser.new_page(viewport=dict(width=1366, height=768), offline=True, has_touch=True)
        check(page, Path(sys.argv[1]) if len(sys.argv)>1 else SOURCE)
        browser.close()

