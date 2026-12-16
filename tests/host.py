"""Open a running Streamlit instance and exercise its real component."""
import os, sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--no-sandbox","--disable-webgl"])
    page=browser.new_page(viewport={"width":1440,"height":900})
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.goto(sys.argv[1] if len(sys.argv)>1 else "http://localhost:8501/")
    page.set_default_timeout(16000)
    f=page.frame_locator("iframe[title*='vector_sim']")
    f.locator(".vPlay").wait_for()
    print("Home",f.locator(".hqInfo h2").inner_text())
    f.locator(".skinOpen").click()
    f.locator("[data-skin='2']").click()
    assert f.locator(".vProduct").get_attribute("data-paint")=="2"
    f.locator("nav [data-act='go:investigations']").click()
    f.locator("[data-l='go:validation']").click()
    f.locator("[data-l='parity']").click()
    count=f.locator("tbody tr").count()
    assert count>=33 and not f.locator("tbody .vl-warn").count()
    print("Python checks including parity",count)
    f.locator(".auditShelf summary").click()
    f.locator("[data-l=reserve]").click()
    f.locator('[data-act="startReserve:4"]').click()
    f.locator("#play").click()
    page.wait_for_timeout(850)
    assert f.locator("#play").inner_text().lower()=="pause"
    print("Ground rig",f.locator("#sealHint").inner_text())
    assert not errors, errors
    browser.close()
