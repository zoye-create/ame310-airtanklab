"""A small, optional paint control that never changes simulation inputs."""
import os, sys, pathlib
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--no-sandbox","--disable-webgl"])
    p=b.new_page(offline=True,viewport={"width":1366,"height":768})
    p.set_default_timeout(4000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(pathlib.Path(sys.argv[1] if len(sys.argv)>1 else "VECTOR.html").resolve().as_uri())
    ev,q=p.evaluate,p.locator
    for i in range(6):
        q(f'[data-show="{i}"]').click()
        if i>=4:
            assert not q('.finHost').is_visible()
            continue
        assert not q('#finTray').is_visible()
        assert q('.skinOpen').bounding_box()['width']<=36
        q(".skinOpen").press("Enter")
        assert q('#finTray').is_visible()
        urls=set()
        for j in range(5):
            q(f'[data-skin="{j}"]').click()
            assert q('.vProduct').get_attribute("data-paint")==str(j)
            assert q(f'[data-skin="{j}"]').get_attribute('aria-pressed')=="true"
            assert q('[data-skin][aria-pressed=true] i').bounding_box()['width']>=18
            urls.add(ev('getComputedStyle(document.querySelector(".vProduct")).backgroundImage'))
        assert len(urls)==5 and 'none' not in urls
        q(f'[data-skin="{i}"]').click()
        p.keyboard.press("ArrowRight")
        p.keyboard.press("Escape")
        assert ev('document.activeElement.classList.contains("skinOpen")') and not q('#finTray').is_visible()
        assert ev(f"Finishes.get({i}).id")==i+1
        q('[data-lens="1"]').click()
        assert not q('.finHost').is_visible()
        print("Family",i+1,"passed all 5 finishes and keyboard selection")
    p.reload()
    assert ev('[0,1,2,3].map(i=>Finishes.get(i).id)')==[1,2,3,4]
    for w,h in [(320,568),(390,844),(800,390),(1024,600),(1920,1080)]:
        p.set_viewport_size({"width":w,"height":h})
        q('[data-show="0"]').click()
        q('[data-lens="0"]').click()
        q(".skinOpen").click()
        box=q("#finTray").bounding_box()
        assert box['x']>=0 and box['x']+box['width']<=w,(w,box)
        assert ev("""[...document.querySelectorAll('[data-skin]')].every(btn=>{
           const r=btn.getBoundingClientRect();return btn.contains(document.elementFromPoint(r.x+10,r.y+10))})"""),(w,box)
        q('[data-skin="1"]').click()
        p.keyboard.press("Escape")
    print("Per-vehicle persistence, small screens and click targets passed.")
    assert not errors,errors
    b.close()
