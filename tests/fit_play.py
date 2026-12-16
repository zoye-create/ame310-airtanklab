"""Test assembly on the local app using real mouse, keyboard and tap events."""
from pathlib import Path
import os
import sys

from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parents[1]
game = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else base / "web/index.html"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--disable-webgl", "--no-sandbox"])
    p = b.new_page(viewport={"width": 1280, "height": 720}, offline=True, has_touch=True)
    p.set_default_timeout(4000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(game.as_uri())
    loc = p.locator
    def action(q):
        loc("[data-fit-" + q + "]").click()

    def start(n):
        p.evaluate("id=>VectorDeck.action('brief:'+id)", n)
        loc("[data-op='build']").click()
        assert loc(".mf-work").is_visible()
        assert "AME 310" not in loc(".mf-work").inner_text()
        assert "Midterm" not in loc(".mf-work").inner_text()
        assert loc("[data-fit-install]").is_disabled()

    start(13)
    press = p.keyboard.press
    press("Enter")  # Start with the first card, piston crown.
    assert loc("[data-fit-part='1']").get_attribute("aria-pressed") == "true"
    press("Enter")  # Error tells us what this mount needs.
    assert loc(".mf-hint.bad").is_visible()
    assert not loc(".guide").count()
    press("Enter")
    assert loc("[data-fit-slot='1'].guide").is_visible()
    press("Backspace")
    assert not loc(".guide").count()
    for j in [1, 3, 0, 2]:
        assert loc(f"[data-fit-part='{j}']:focus").count()
        press("Enter")
        for _ in range(4):
            if loc(f"[data-fit-slot='{j}']:focus").count():
                break
            press("ArrowRight")
        press("Enter")
        assert loc(f"[data-fit-slot='{j}'].occupied").count()
    assert loc("[data-fit-port='0']:focus").count()
    press("Enter")
    press("Enter")
    assert loc("[data-fit-port='3'].guide").is_visible()
    assert loc("[data-fit-install]").is_disabled()
    press("End")
    press("Enter")
    assert loc("[data-fit-install]:enabled:focus").count()
    press("Enter")
    assert loc("[data-op='dyno']").is_visible()
    print("Keyboard build, focus sequence, retry hints, circuit and installation passed.")

    start(10)
    # Hints describe the selected socket. They never fit a part or fill in its label.
    action("slot='2'")
    action("clue")
    assert "Position 03" in loc(".mf-hint").inner_text()
    assert not loc(".occupied").count()
    assert not loc(".guide").count()
    action("reset")
    loc("[data-fit-part='1']").drag_to(loc("[data-fit-slot='1']"))
    assert loc("[data-fit-slot='1'].occupied").count()
    for j in [2, 3, 0]:
        action(f"slot='{j}'")
        action(f"part='{j}'")
    loc(".mf-wire").drag_to(loc("[data-fit-port='2']"))
    assert loc("[data-fit-install]").is_enabled()
    action("reset")
    assert not loc(".occupied").count()
    assert not loc(".guide").count()
    print("Mouse drag, mount-first selection, lead drag and reset passed.")

    p.set_viewport_size({"width": 390, "height": 844})
    p.emulate_media(reduced_motion="reduce")
    for j in range(4):
        loc(f"[data-fit-part='{j}']").tap()
        loc(f"[data-fit-slot='{j}']").tap()
        assert loc(f"[data-fit-slot='{j}'].occupied").count()
    loc("[data-fit-port='2']").tap()
    assert not p.evaluate("document.querySelector('.mf-work').getAnimations({subtree:true}).length")
    loc("[data-fit-install]").tap()
    assert loc("#command").is_visible()
    print("Touch placement and installation with reduced motion passed.")

    # Rebuild a local assembly in isolation using the production mounting code.
    p.evaluate("VectorDeck.action('brief:2')")
    loc("[data-op='build']").click()
    for width, height in [(1366, 768), (390, 844), (360, 720), (970, 600)]:
        p.set_viewport_size(dict(width=width, height=height))
        result = p.evaluate("""() => {
          const failures=[], el=document.querySelector('.opTrackArea');
          const check=(id,phase)=>{
            for(const node of el.querySelectorAll('.mf-work,.mf-bank button,.mf-bay button,.mf-commission,.mf-top')) {
              if (!node.clientWidth) continue;
              if (node.scrollWidth>node.clientWidth+3 || (node.scrollHeight>node.clientHeight+5 && !node.matches('.mf-work'))) {
                failures.push([id,phase,node.className,node.innerText.slice(0,24),node.scrollWidth-node.clientWidth,node.scrollHeight-node.clientHeight]);
              }
            }
          };
          for (let id=1;id<=15;id++) {
            let installed=0;
            const end=Fitting.mount(el,Center.item(id),()=>installed++);
            const click=q=>el.querySelector('[data-fit-'+q+']').click();
            check(id,'start');
            const hint=()=>el.querySelector('.mf-hint').textContent;
            const kit=Fitting.kits[id];
            for(const slot of el.querySelectorAll('[data-fit-slot]')){
              if(slot.querySelector('strong').textContent || slot.querySelector('span').textContent ||
                !/^Empty mount [1-4]$/.test(slot.getAttribute('aria-label')))throw Error('Empty slot prelabelled '+id);
            }
            click('clue');
            if(!hint().includes(kit.roles[0][0])||el.querySelector('.occupied'))
              throw Error('First clue missing or installed a part '+id);
            for (let j=0;j<4;j++) {
              click('part="'+j+'"');click('slot="'+j+'"');check(id,j);
            }
            click('clue');
            if(hint()!==kit.task)throw Error('Connection clue '+id);
            click('install');
            if(installed) throw Error('Connection gate bypass');
            click('port="'+Fitting.kits[id].port+'"');
            check(id,'ready');
            click('clue');
            if(hint()!==kit.why)throw Error('Completed assembly explanation '+id);
            click('install');click('install');
            if(installed!==1) throw Error('Installation count '+id);
            end();
          }
          return failures;
        }""")
        assert not result, result[:12]
        print(width, height, "all 15 assemblies, blank mounts, hints and one-time installations passed.")
    assert not errors, errors
    b.close()
