"""Generate compressed overview renders directly from the four vehicle models."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from base64 import b64decode
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--enable-unsafe-swiftshader","--use-angle=swiftshader","--no-sandbox"])
 p=b.new_page()
 for f in ['web/vendor/three.min.js','web/finishes.js','web/car.js','web/aircraft.js','web/studio.js','tools/studio.js']:
    p.add_script_tag(path=f)
 for group,i in enumerate([13,10,14,15]):
    seen=set()
    for j in range(1,5):
      data=p.evaluate('([group,i,j])=>{Finishes.save(group,j);return studio(i)}',[group,i,j])
      assert data not in seen
      seen.add(data)
      Path(f'web/showroom/{i}-{j}.webp').write_bytes(b64decode(data))
      print(i,j,len(data),flush=True)
 b.close()
