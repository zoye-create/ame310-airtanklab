"""Manual controls for each 3D preview. Exercise pointer and key navigation together."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--no-sandbox"])
    p=b.new_page(viewport={"width":1280,"height":720},offline=True)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.goto((Path(__file__).resolve().parents[1]/'VECTOR.html').as_uri())
    p.set_default_timeout(12000)
    for i in range(6):
        p.locator(f'[data-show="{i}"]').click()
        a=p.locator(".vProduct")
        a.hover()
        p.mouse.down()
        p.mouse.move(965,325,steps=4)
        p.mouse.up()
        p.locator('.vProduct.turned canvas').wait_for()
        assert p.locator('.rotateModel').inner_text()=='Reset view'
        assert not errors,errors
        if os.getenv('QA'):p.screenshot(path=f"/tmp/model6-{i}.jpg")
        p.locator('.rotateModel').click()
        assert p.locator('.vProduct.turned').count()==0
        print("Interactive rotation and reset passed for",p.locator(".hqInfo h2").inner_text())
    p.keyboard.press('1')
    p.keyboard.press('ArrowDown')
    p.keyboard.press('ArrowRight')
    p.keyboard.press('Enter')
    assert p.locator('.mf-work').is_visible()
    assert 'Thin Air' in p.locator('.opBar').inner_text()
    assert not errors,errors
    print("Arrow navigation and Enter into Thin Air passed.")
    b.close()
