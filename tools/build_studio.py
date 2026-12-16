"""Render offline product views from Three.js geometry. Run from project root."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from base64 import b64decode
import os,sys
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--no-sandbox"])
    p=b.new_page()
    for f in ['web/vendor/three.min.js','web/car.js','web/aircraft.js','web/studio.js','tools/studio.js']:
        p.add_script_tag(path=f)
    for i in (list(map(int,sys.argv[1:])) or [13,10,14,15,6,7]):
        data=p.evaluate('i=>studio(i)',i)
        Path(f'web/showroom/{i}.webp').write_bytes(b64decode(data))
        print(i,len(data),flush=True)
    b.close()
