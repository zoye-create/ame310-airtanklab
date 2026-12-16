"""Click each featured discipline and verify the corresponding mission and build gate."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--disable-webgl","--no-sandbox"])
    p=b.new_page(viewport={"width":1280,"height":720},offline=True)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto((root/"VECTOR.html").as_uri())
    for j,name in enumerate(["Night Shift","Intake Surge","Jetfoil","Lunar Hopper","Black Start","Storm Shelter"]):
        p.locator(f"[data-show='{j}']").click()
        assert p.locator(".hqInfo h2").inner_text()==name
        p.locator("[data-lens='1']").click()
        assert p.locator(".vVisual canvas").is_visible()
        p.locator("[data-lens='0']").click()
        assert p.locator(".vProduct").is_visible()
        if os.getenv("QA"): p.screenshot(path=f"/tmp/hq{j}.jpg")
        p.locator(".hqInfo .vBrief").click()
        assert p.locator(".opPreview h1").inner_text()==name
        assert p.locator("[data-op='build']").is_visible()
        p.locator(".brand").click()
        print(name,"passed")
    assert not errors,errors
    b.close()
