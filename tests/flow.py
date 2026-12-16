"""Check progressive assembly cutaways, targeting, pause and reduced motion.
Run python tests/flow.py [path/to/VECTOR.html] with CHROME_BIN if needed."""
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser import CLOCK

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--no-sandbox","--disable-webgl"])
    p = b.new_page(viewport={"width":1280,"height":720}, offline=True)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_init_script(CLOCK)
    game = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'web/index.html'
    p.goto(game.as_uri())
    p.set_default_timeout(5000)
    ev = p.evaluate
    ev("""() => {
      window.find = selector => document.querySelector(selector);
      window.press = s => find(s).click();
      window.advance = n => {for (let i=0;i<n;i++) stepFrame()};
      window.start = id => {VectorDeck.action("brief:"+id);press("[data-op=build]"); advance(2)};
      window.fit = i => {press('[data-fit-part="'+i+'"]');press('[data-fit-map="'+i+'"]');advance(2)};
      window.link = id => {press('[data-fit-port="'+Fitting.kits[id].port+'"]');advance(3)};
      window.pixels = () => {
        const canvas=find(".mf-flow canvas");
        const bytes=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
        let hash=1,pixels=0;
        for(let i=0;i<bytes.length;i+=12) {
          if(bytes[i+3]>128) pixels++;
          hash=(Math.imul(hash,31)+bytes[i]*3+bytes[i+1]*11+bytes[i+2]*17+bytes[i+3])|0;
        }
        return [hash,pixels];
      };
    }""")
    # The production frame loop is stepped deterministically. ResizeObserver
    # still runs on real frames, so wait for a sized drawing before sampling.
    for i in range(1,16):
        ev("start("+str(i)+")")
        p.wait_for_function("document.querySelector('.mf-flow canvas').width>750")
        states = ev("""id => {
          const hashes=[pixels()[0]];
          for(const i of [2,0,3,1]) {
            fit(i);
            advance(5);
            hashes.push(pixels()[0]);
          }
          link(id);
          const [a,n]=pixels();
          advance(5);
          const [b]=pixels();
          press("[data-op=pause]");
          const frozen=pixels()[0];
          advance(4);
          const paused=pixels()[0];
          return {hashes,n,a,b,frozen,paused};
        }""", i)
        assert len(set(states['hashes'])) == 5, (i,states)
        assert states['n'] > 250, (i,states)
        assert states['a'] != states['b'], (i,states)
        assert states['frozen'] == states['paused'], (i,states)
        p.keyboard.press("Escape")
    print("15 distinct builds revealed all four parts out of order. Connected motion and pause passed.")
    ev("start(13)")
    p.locator('[data-fit-part="0"]').drag_to(p.locator('[data-fit-map="0"]'))
    assert p.locator('.mf-flow .filled').count()==1
    ev("fit(1);fit(2);fit(3);link(13)")
    p.set_viewport_size({"width":360,"height":720})
    p.wait_for_function("document.querySelector('.mf-flow canvas').width<400")
    assert ev("pixels()[1]") > 100
    p.emulate_media(reduced_motion="reduce")
    p.wait_for_timeout(80)
    ev("advance(4)")
    frozen = ev("pixels()")
    ev("advance(8)")
    assert ev("pixels()")==frozen
    ev("press('[data-fit-reset]'); advance(2)")
    assert p.locator('.mf-flow .filled').count()==0
    assert ev("pixels()")!=frozen
    assert not errors,errors
    print("Direct drag, narrow screen, reduced-motion still and reset passed.")
    b.close()
