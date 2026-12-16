"""Exercise visible catalogue controls and the shared Final Q12 comparison offline."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'VECTOR.html').as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--disable-webgl','--no-sandbox'])
    p = browser.new_page(viewport={'width':1280,'height':720},offline=True)
    errors = []
    p.set_default_timeout(3700)
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(url)
    q = p.locator
    def op(name):
        q(f'[data-op="{name}"]:visible').first.click()
    p.keyboard.press('m')
    assert q('#findpage').input_value() == ''
    p.keyboard.press('Escape')
    q('button[aria-label="Next mission"]').first.click()
    assert q('.vVisual canvas').is_visible()
    q('[data-lens="0"]').click()
    assert q('.vProduct').is_visible()
    q('.hqInfo .vBrief').click()
    for mode,count in [('system',6),('play',4),('topic',5)]:
        op("group:"+mode)
        ids=[]
        assert q('.vFamily').count()==count
        for i in range(count):
            button=q('.vFamily').nth(i)
            if button.get_attribute('aria-expanded')=='false':
                button.click()
            items=q('.vCases:visible button').evaluate_all('list=>list.map(x=>x.dataset.op)')
            assert items
            for action in items:
                op(action)
                mid = int(action.split(':')[-1])
                ids.append(mid)
                assert q('.opPreview h1').inner_text() == p.evaluate(f'Center.item({mid}).name')
                assert q('.opPaper').is_visible()
                assert q('.vCases:visible .active').count()==1
        assert sorted(ids)==sorted(list(range(1,16))), ids
        print(mode, count, 'groups checked,',len(ids),'mission links opened')
    p.reload()
    q('.hqAll button').first.click()
    assert q('[data-op="group:topic"]').get_attribute('aria-pressed')=='true'
    op('group:topic')
    if q('.vFamily').first.get_attribute('aria-expanded')!='true':op('family:0')
    op("select:15")
    op("notes")
    q('#cnNumber').fill("345")
    q('#cnNumber').press("Enter")
    force = q('[data-force] b')
    vac = float(force.inner_text().split()[0])
    assert 1245 < vac < 1247
    if os.getenv('QA'): p.screenshot(path='/tmp/noz5.jpg',quality=94)
    q('[data-kpa="120"]').click()
    match = float(force.inner_text().split()[0])
    assert 1068 < match < 1071
    q('[data-kpa="60"]').click()
    assert abs(float(force.inner_text().split()[0]) - (match+vac)*.5)<.12
    assert q('#cnNumber').input_value()=='345'
    q('.cnLink').click()
    assert q('.opPreview h1').inner_text()=='Frost Line'
    op("notes")
    assert q('[data-kpa="120"]').get_attribute("aria-pressed")=="true"
    print("Lunar Hopper to Frost Line, matched and vacuum thrust",match,vac,"N. Linear mid-point passed.")
    p.keyboard.press('Escape')
    for w,h in [(1440,900),(1120,720),(900,700),(390,844)]:
        p.set_viewport_size(dict(width=w,height=h))
        for name in ['board','home']:
            p.wait_for_timeout(130)
            if os.getenv('QA'): p.screenshot(path=f'/tmp/{name}5-{w}.jpg')
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            if name=='board': q('.brand').click()
            else: q('.hqInfo .vBrief').click()
        print(w,h,'passed global width check')
    assert not errors, errors
    browser.close()
