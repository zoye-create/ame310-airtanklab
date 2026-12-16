"""Check actual V12 charge pixels, cycle transitions and the work integral.

Run python tests/motor_fill.py [VECTOR.html] with CHROME_BIN set to Chromium.
"""
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SOURCE = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "web/index.html"
SAMPLE = """
() => {
  // Use a clean canvas and a real engine draw at each time sample. Compute the
  // expected charge region from the linkage, independently of the colored pixels.
  const cv = document.createElement('canvas');
  cv.width = 1520; cv.height = 780;
  const g = cv.getContext('2d', {willReadFrequently:true});
  g.scale(2, 2);
  const assert = (ok, what) => { if (!ok) throw Error(what); };
  const close = (got, wanted, what) => assert(
    Math.abs(got - wanted) < 1e-7, what + " got " + got + " expected " + wanted
  );
  let count = 0, minFill = 1, maxChange = 0, samples = 0;
  const run = (s, time, phase) => {
    g.clearRect(0,0,760,390);
    drawMotor(g, s, time, phase);
    return drawMotor.readout?.(g);
  };
  function inspect(crown) {
    const w = 300, h = Math.floor(2*crown) - 93;
    const pixels = g.getImageData(212, 92, w, h).data;
    let warm = 0, red = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], green = pixels[i+1], b = pixels[i+2];
      if (r > 65 && r > 1.18 * green && r > 1.35 * b && pixels[i+3] > 250) warm++;
      red += r;
    }
    const fill = warm/(w*h);
    minFill = Math.min(minFill, fill);
    // Verify that the charge stops at the crown rather than painting its skirt.
    const metal = g.getImageData(212,Math.ceil(crown*2)+14,w,3).data;
    for (let i = 0; i < metal.length; i += 4)
      assert(metal[i] - metal[i+2] < 45, 'Red bleed across piston ring');
    return [fill,red/(w*h)];
  }
  for (const set of [[3,50,20],[1.8,35,15],[4.8,85,35],[4.8,35,35],[1.8,85,15]]) {
    const [pressure, volume, rate] = set;
    const s = Sprint.motor({pressure,volume,rate});
    const r = (1-volume/1200)*67, l = 77+r, period = 48/rate;
    let atBDC, atTDC;
    const phases = Array.from({length:33}, (_,i) => i/32).concat([.49999,.50001,.99999]).sort((a,b)=>a-b);
    for (const p of phases) {
      const theta = p*2*Math.PI;
      const crown = 256 - r*Math.cos(theta) - Math.sqrt(l*l - (r*Math.sin(theta))**2);
      run(s, p*period);
      const [fill, mean] = inspect(crown);
      assert(fill > .70, 'Missing red chamber at phase '+p+' for '+set+', warm fraction '+fill);
      if (!p) atTDC = mean;
      if (p === .49999) atBDC = mean;
      if (p === .50001 || p === .99999)
        maxChange = Math.max(maxChange, Math.abs(mean - (p > .9 ? atTDC : atBDC)));
      ++count;
    }
    assert(maxChange < 2,'Luminance step at stroke boundary '+maxChange);
    for (let j = 0; j <= 12; j++) {
      const target = volume + (1200-volume) * j/12;
      const phase = drawMotor.phaseForVolume(s,target);
      const frame = run(s, period, phase);
      assert(frame.expanding, 'Volume scrub returned the upstroke');
      close(frame.volume,target,'Volume');
      close(frame.pressure, pressure * (volume/target)**1.5,'Pressure');
      close(frame.area, 2 * pressure * volume * (1-Math.sqrt(volume/target)),'Work area');
      close(frame.crown, 45+134*target/1200,'Crown');
      ++samples;
    }
    const ret = run(s,period,.75);
    assert(ret.pressure === null && !ret.expanding,'Unmodeled pressure on return');
    close(ret.area,s.work,'Completed expansion work');
    const scrub = run(s,period,.18);
    const resume = run(s,period+.02);
    close(resume.phase, scrub.phase+.02/period,'Phase after resuming');
  }
  return {count,minFill,maxChange,samples};
}
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--disable-webgl","--no-sandbox"])
    page = b.new_page(viewport={"width":1366,"height":768}, offline=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(SOURCE.as_uri())
    page.set_default_timeout(5000)
    f = page.evaluate(SAMPLE)
    print(f"{f['count']} frames. Minimum warm fill {f['minFill']:.1%}. Maximum mean red step at dead centers {f['maxChange']:.2f}/255.")
    print(f"{f['samples']} volume, pressure and work samples passed. No return pressure. Scrubbing and resuming passed.")
    page.locator('[data-lens="1"]').click()
    for selector, action in [
        (".vVisual canvas", "VectorDeck.action('brief:13')"),
        (".opPreview canvas", "localStorage.setItem('ve2.installed4',JSON.stringify({13:true}));VectorDeck.action('play:13')"),
        (".opLab canvas", None),
    ]:
        page.locator(selector).wait_for()
        page.wait_for_function("""s=>!!drawMotor.readout(document.querySelector(s).getContext('2d'))""", arg=selector)
        if action:
            page.evaluate(action)
    assert not errors, errors
    print("Home cutaway, brief and tuning screen all rendered the checked engine.")
    b.close()
