"""Project a known gate into each camera and check the pixels, depth and crossing state.
Requires Playwright, Chromium and Pillow. Set CHROMIUM_PATH to override the executable.
"""
import io
import os
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

WEB=Path(__file__).resolve().parents[1]/'web'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or os.getenv('CHROME_BIN'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':960,'height':540},offline=True)
    p.set_default_timeout(140000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    p.set_content('<div id="stage" hidden><canvas id="world"></canvas><canvas id="lite"></canvas><canvas id="overlay"></canvas></div><div id="box" class="op" style="width:100%;height:100%;position:relative"></div>')
    for n in ['style','deck','operations','fleet']:
        p.add_style_tag(path=WEB/(n+'.css'))
    ev=p.evaluate
    ev("""window.ExamCases=[];window.Radio={ping:()=>{}};
       window.requestAnimationFrame=f=>{window.callback=f;return 1};
       window.cancelAnimationFrame=()=>{};void 0""")
    for n in ['vendor/three.min','thermo','flight','world','aircraft','visual','aero','finishes','skyport','flyoff']:
        p.add_script_tag(path=WEB/(n+'.js'))
    ev("""const drawOriginal=Optics.draw;
    Optics.draw=(s,dt)=>{window.sim=s;drawOriginal(s,dt)};
    const data=[];
    ExamCases.find(k=>k.id===10).stages.forEach((a,i)=>{const x=[11.15,280.3,4400][i];data.push({...a.solve(x,data),x})});
    flyoff(document.querySelector('#box'),{id:10,history:data,quality:'lite',onEnd:()=>{}});
    callback(100);
    document.querySelector('[data-go]').click();
    window.renderAt=(args)=>{
      const [quality,view,z,dx,dy,roll]=args,s=sim,g=s.gates[0];
      s.quality=quality;s.view=view;
      Object.assign(s.f,{x:g.x-dx,alt:g.alt-dy,z:g.z+z,roll});
      callback(100);
      const r=g.radius, mark=angle=>Optics.project({x:g.x+1.082*r*Math.cos(angle),alt:g.alt+1.082*r*Math.sin(angle),z:g.z});
      return {centre:Optics.project(g),jet:Optics.project(s.f),rim:[.59,2.16,3.73,5.30].map(mark),lite:!document.getElementById('lite').hidden}
    }; void 0""")
    for q in ['lite','eco']:
        if q=='eco' and os.getenv('LITE_ONLY'): continue
        for view,dist,x,y,roll in [('chase',180,0,0,0),('chase',160,44,8,.27),('cockpit',155,24,17,-.24),('chase',1,0,0,0)]:
            label=f'{q}-{view}-{dist}'
            pts=ev('a=>renderAt(a)',[q,view,dist,x,y,roll])
            assert pts['lite']==(q=='lite'),pts
            assert not errors,errors
            data=p.screenshot()
            if os.getenv('GATE_SHOTS'):
                Path(os.environ['GATE_SHOTS'],label+'.png').write_bytes(data)
            img=Image.open(io.BytesIO(data)).convert('RGB')
            def mint(point):
                u,v=map(round,point)
                return any(r<145 and g>185 and b>153 and g>r+70 for r,g,b in (img.getpixel((x,y)) for x in range(u-4,u+5) for y in range(v-4,v+5)))
            if dist==1:
                assert abs(pts['jet'][1]-pts['centre'][1])<4,pts
                print(label,'gate centre reached jet centre',pts['centre'],pts['jet'])
            else:
                hits=sum(mint(point) for point in pts['rim'])
                print(label,'mint samples',hits,'of 4 at the projected rim')
                assert hits>=3,pts
        # This is the same camera, time and gate for each sample. Only the
        # selected body finish changes. Check the player in both renderers.
        def changed(a,b):
            red,green,blue=ImageChops.difference(a,b).split()
            peak=ImageChops.lighter(red,ImageChops.lighter(green,blue))
            return sum(peak.histogram()[25:])
        coats=[]
        for paint in [0,1,2,3,4,0]:
            pts=ev("""([q,paint])=>{
              Finishes.save(1,paint);
              return renderAt([q,'chase',500,0,0,0])
            }""",[q,paint])
            x,y=map(round,pts["jet"])
            data=Image.open(io.BytesIO(p.screenshot())).convert("RGB")
            coat=data.crop((x-175,y-48,x+175,y+28))
            if len(coats)==5:
                assert changed(coat,coats[0])<64,(q,'stock finish not restored')
            else:
                assert all(changed(coat,prior)>125 for prior in coats),(q,paint)
            coats.append(coat)
        print(q,'five distinct finishes and return to stock passed.')
    p.set_viewport_size({'width':700,'height':480})
    resize=ev("renderAt(['lite','chase',125,0,0,0])")
    assert abs(resize["centre"][0]-350)<.01
    assert ev("document.getElementById('lite').width===700")
    print('Resized chase camera remains aligned at 700 × 480.')
    ev("""sim.quality='lite';sim.f.z=sim.gates[0].z+.01;callback(120)""")
    assert ev("sim.hits===1 && sim.index===1")
    assert not errors,errors
    print('Passed, gate 1 counted once.')
    b.close()
