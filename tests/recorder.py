"""Complete two trials of the same car with different settings, then compare on disk."""
import os, csv, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser import CLOCK
from v8ui import dock,engine,gas

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"),args=["--disable-webgl","--no-sandbox"])
    p=b.new_page(viewport={"width":1440,"height":900},offline=True)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.add_init_script(CLOCK)
    target=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'VECTOR.html'
    p.goto(target.as_uri())
    p.set_default_timeout(8000)
    def click(s):
        p.locator(s).first.click()
    def op(k):
        click(f'[data-op="{k}"]')
    def advance(n):
        p.evaluate("n=>{for(let i=0;i<n;i++)stepFrame()}",n)
    click(".hqInfo .vBrief")
    op("build")
    for i in range(4):
        click(f'[data-fit-part="{i}"]')
        click(f'[data-fit-slot="{i}"]')
    port=p.evaluate("Fitting.kits[13].port")
    click(f'[data-fit-port="{port}"]')
    click('[data-fit-install]')
    engine(p)
    for j in range(2):
        if j:
            op('adjust')
            op('part:0')
            p.locator('#command').fill('4.5')
            p.locator('#command').press('Enter')
        op('commit')
        dock(p)
        if j:
            assert p.locator(".raceGhost input").is_checked()
            assert '18.43' in p.locator(".raceGhost").inner_text()
        advance(15)
        gas(p)
        if j:
            advance(20)
            assert 'faster' in p.locator('.srTiming').inner_text()
        # Read only the driver's distance display. Hold for four 120 ms frames.
        for threshold,key in zip([70,210,370,530],"adad"):
            p.evaluate("""d=>{
              let n=0;
              const gauge=()=>document.querySelector('#dist');
              while(gauge()&&700-parseInt(gauge().innerText)<d&&n++<180)stepFrame();
            }""",threshold)
            if p.locator('.opReview').count(): break
            p.keyboard.down(key)
            advance(4)
            p.keyboard.up(key)
        advance(90)
        p.keyboard.up("w")
        assert p.locator('.opReview').count()==1
        outcome=p.locator('.opReview .opReason').inner_text()
        if not j and os.getenv("QA"):
            p.wait_for_timeout(410)
            p.screenshot(path="/tmp/won6.jpg",quality=94)
            Path('/tmp/pb6.json').write_text(p.evaluate('JSON.stringify(RaceGhost.read())'))
        print(outcome)
        assert ('Engine seized' if j else 'beat the rival') in outcome
    op('history')
    assert '4.5 MPa' in p.locator('tbody').inner_text() and '3 MPa' in p.locator('tbody').inner_text()
    assert p.locator('.vDriveTrace [stroke-dasharray]').count()==2
    def export():
        with p.expect_download() as event:
            click(".vExport")
        d=event.value
        assert d.suggested_filename.startswith("VECTOR_Night_Shift_")
        with d.path().open(newline='') as f:
            return list(csv.DictReader(f))
    data=export()
    assert len(data)>100 and 500<float(data[-1]['distance_m'])<503
    assert abs(float(data[-1]['stored_heat_kJ'])-105)<.02
    assert float(data[-1]['delta_s'])<0
    assert all(float(r['pressure_MPa'])==4.5 and float(r['previous_pressure_MPa'])==3 for r in data)
    assert all(abs(float(r['heat_in_kW'])-float(r['cooling_kW'])-float(r['net_heat_kW']))<.001 for r in data)
    assert all(abs(float(r['delta_s'])-float(r['elapsed_s'])+float(r['previous_elapsed_s']))<.001 for r in data)
    assert p.evaluate("""() => {
      const [short,long]=JSON.parse(localStorage.getItem("ve2.trials4")||"[]");
      if(!short?.trace||!long?.trace)return false;
      const last=TimeSlip.csv(long,short).trim().split("\\n").at(-1).trim().split(",");
      return last.at(-1)==="" && last.at(-2)==="" && +last[0]===700;
    }""")
    click('[data-recent="1"]')
    single=export()
    assert not 'delta_s' in single[-1] and float(single[-1]['distance_m'])==700
    assert abs(float(single[-1]['elapsed_s'])-18.43)<.02
    click('[data-recent="0"]')
    print('CSV exports checked for winning and seized engines, matching distance, heat balance and prior cutoff.')
    if os.getenv('QA'): p.screenshot(path='/tmp/r6.jpg')
    p.reload()
    assert abs(p.evaluate('RaceGhost.read().rows.at(-1)[0]')-18.43)<0.01
    print("Best ghost available on replay and reload. Slower or failed runs did not overwrite it.")
    click('nav [data-act="go:analysis"]')
    assert p.locator('[data-recent]').count()==2
    click('[data-act="traces"]')
    assert not errors,errors
    print('Fitted 4 parts and connected the engine. Raced twice, compared two distinct settings, reloaded both attempts and opened bench traces.')
    b.close()
