/* The workbench hands its accepted state to the installation stand.
   Sectional views use orthographic profiles. They illustrate the transfer
   without spending flight time, advancing the thermal model or grading a tune. */
globalThis.Dock = (() => {
  const clamp = n => Math.max(0, Math.min(1,n));
  const ease = n => (n=clamp(n), n*n*(3-2*n));
  const mix = (a,b,u) => a+(b-a)*u;
  const cyan="#72f0dd", sea="#62ceff", ice="#e1eff5", dark="#0a151e", amber="#ffad56";
  const fits = [null,
    // Bay in the sectional illustration, module name, seating action, coupling action and service.
    [436,339,216,96,"Door piston","Seat the cylinder","Pin the linkage","Hangar door","The piston drives the cable that raises the door."],
    [458,342,228,99,"Spring actuator","Seat the actuator","Attach the spring","Runway panel","The lift works against the spring until the panel reaches the stops."],
    [489,357,236,102,"Steam piston","Mount the cylinder","Connect steam","Deck elevator","Steam pressure raises the platform against its spring."],
    [419,333,264,106,"Condenser","Fit the tube bank","Join coolant lines","River cooling station","Steam transfers heat to the river water through the tube walls."],
    [478,329,204,118,"Steam mixer","Seat the mixer","Connect the drive","De-icing plant","The motor supplies shaft work as steam and water mix."],
    [473,330,248,112,"Steam turbine","Seat the turbine","Couple the shaft","Rankine plant","The expanding steam turns the shaft that drives the generator."],
    [448,332,270,121,"Air receiver","Mount the tank","Join the valve","Shelter door","The lock uses the pressure left after the sealed tank cools."],
    [444,328,246,121,"Oxygen vessel","Mount the tank","Plug in the probe","Cabin supply","The probe reads the gas temperature at cutoff."],
    [438,332,264,122,"Heated receiver","Mount the tank","Connect the heater","Wind tunnel","The resistor transfers electrical work to the gas during filling."],
    [536,327,228,80,"Compressor","Lower the compressor","Connect the motor","VE–01 powerplant","The motor drives the compressor downstream of the diffuser."],
    [422,325,193,78,"Heated diffuser","Seat the diffuser","Connect anti-ice","VE–01 intake","Heat enters the stream as the intake slows the air."],
    [710,318,183,75,"Gas nozzle","Seat the nozzle","Attach the feed","VE–01 propulsion","The expanding gas leaves the nozzle at high speed."],
    [357,320,168,90,"V12 engine","Lower the V12","Couple the shaft","Meridian V12","The crankshaft transfers work to the wheels through the transmission."],
    [739,349,226,87,"Waterjet","Seat the waterjet","Couple the pump","Jetfoil","The pump drives water through the stern nozzle to produce thrust."],
    [507,332,126,141,"Descent engine","Seat the thruster","Connect gas feed","Lunar Hopper","The valve meters gas to the bell for the braking burn."]
  ];
  const start = ["","Raise door","Level runway","Raise deck","Start the flow","Start mixing","Start plant","Test door lock","Test cutoff","Run test","Take off","Take off","Take off","Start race","Launch boat","Begin descent"];

  function illustration(ctx,id,readings) {
    const c=ctx,[x,y,w,h]=fits[id];
    const finish=id>=10?globalThis.Finishes?.get(id===13?0:id===14?2:id===15?3:1):null;
    const custom=!!finish?.id,accent=custom?finish.accent:cyan,trim=custom?finish.trim:dark;
    const ink=custom&&finish.id!==4?ice:"#142435";
    function tint(f){
      return "#"+finish.body.slice(1).match(/../g).map(s=>
        Math.round(mix(parseInt(s,16),f<0?0:255,Math.abs(f))).toString(16).padStart(2,"0")
      ).join("")
    }
    const paint=custom?[tint(.36),finish.body,tint(-.15),tint(-.4)]:["#feffff","#e8eff2","#b4c9d4","#7c97a7"];
    const tau=2*Math.PI;
    const path=(d,fill,border,lw=1)=>{
      const q=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(q)}
      if(border){c.strokeStyle=border;c.lineWidth=lw;c.stroke(q)}
    };
    const line=(d,col,lw=1)=>path(d,null,col,lw);
    function rect(a,b,W,H,col,r=0,edge,lw=1){
      if(!r&&!edge){c.fillStyle=col;c.fillRect(a,b,W,H);return}
      c.beginPath();c.roundRect(a,b,W,H,r);
      if(col){c.fillStyle=col;c.fill()}
      if(edge){c.lineWidth=lw;c.strokeStyle=edge;c.stroke()}
    }
    function dot(a,b,r,col,edge,lw=1){
      c.beginPath();c.arc(a,b,r,0,tau);
      if(col){c.fillStyle=col;c.fill()}
      if(edge){c.lineWidth=lw;c.strokeStyle=edge;c.stroke()}
    }
    function local(a,b,draw,ang=0,sx=1,sy=sx){
      c.save();c.translate(a,b);if(ang)c.rotate(ang);c.scale(sx,sy);draw();c.restore()
    }
    function grad(a,b,pal,axis=0){
      const g=axis?c.createLinearGradient(a,0,b,0):c.createLinearGradient(0,a,0,b);
      pal.forEach((v,j)=>g.addColorStop(j/(pal.length-1),v));return g;
    }
    const metal=(a,b,k=0)=>grad(a,b,["#4a6578","#cae2ed","#8da9bc","#304757","#1a2e3b","#7395a7"],k);
    const white=(a,b,k=0)=>grad(a,b,paint,k);
    const black=(a,b,k=0)=>grad(a,b,["#546574","#233440","#0c151d","#293b46"],k);
    const glass=(a,b,k=0)=>grad(a,b,["#14232e","#426578","#203848","#07141f"],k);
    const copper=(a,b)=>grad(a,b,["#e89955","#ffda91","#e87b34","#a53f15","#6a2c18"]);
    function lamp(a,b,r,col){
      const g=c.createRadialGradient(a,b,0,a,b,r);
      g.addColorStop(0,col+"91");g.addColorStop(1,col+"00");
      rect(a-r,b-r,2*r,2*r,g);
    }
    function tag(word,X,Y,size,col=ice){
      c.fillStyle=col;c.textAlign="center";c.font="bold "+size+"px Arial,sans-serif";
      c.fillText(word,X,Y)
    }
    function bolt(a,b,r=3.4){
      dot(a,b,r,"#112534","#80a0af",.7);dot(a,b,r*.51,"#a6becb")
    }
    function pipe(d,r=9,accent){
      line(d,"#060c13",r+4);line(d,"#405465",r);
      c.save();c.translate(-r*.14,-r*.18);line(d,accent||"#96afbf",r*.55);
      c.translate(0,-r*.15);line(d,"#d6eef6a3",r*.10);c.restore()
    }
    function moving(d,width,color,phase){
      c.save();c.setLineDash([12,17]);c.lineDashOffset=-phase*57;line(d,color,width);c.restore()
    }
    function wheel(a,b,r,t=0){
      local(a,b,()=>{
        dot(0,0,65,"#04090d","#506473",1.75);
        dot(0,0,61,"#0a1116","#17242f",3);
        dot(0,0,53,"#536573","#1b262e",6);
        dot(0,0,48,"#1c2832","#becfd8",2);
        dot(0,0,36,metal(-36,36),"#080f15",2);
        for(let n=0;n<32;n++){
          let u=n*tau/32;dot(30*Math.cos(u),30*Math.sin(u),1.35,"#1d2933")
        }
        rect(-40,-15,14,30,"#ee6434",4);
        for(let n=0;n<10;n++)local(0,0,()=>{
          path("M-6 -9L-3 -43L2 -48L7 -47L4 -39L3 -6Z","#17212b","#8da3b4",1.4);
          line("M-2 -18L-1 -41L3 -46","#d0e0ee",1.25)
        },n*tau/10+t);
        dot(0,0,15,black(-15,15),"#aec2cf");dot(0,0,8,"#152029",cyan,1.3);
        for(let n=0;n<5;n++)dot(11*Math.cos(n*tau/5),11*Math.sin(n*tau/5),1.45,"#a9b8c1")
      },0,r/65)
    }
    function finWheel(a,b,r,t,N=12){
      local(a,b,()=>{
        dot(0,0,50,metal(-50,50),"#d0e6f2",1.5);dot(0,0,44,dark);
        for(let j=0;j<N;j++)local(0,0,()=>{
          path("M-6 -6L-8 -34L-2 -42L7 -41L-1 -28L6 -8Z",metal(-8,8,1));
        },t+j*tau/N);
        dot(0,0,14,black(-14,14),"#adc1ce",2);dot(0,0,6,amber)
      },0,r/50)
    }
    function lines(a,b,d,steps=6,col=dark){
      for(let j=0;j<steps;j++)rect(a,b+j*5,d,2,col)
    }
    function panel(a,b,W,H,tagText,dial){
      rect(a,b,W,H,black(b,b+H),4,"#8294a1");
      rect(a+7,b+7,W-14,H-14,"#07121a",2);
      tag(tagText,a+W/2,b+27,11);
      const k=clamp(dial);
      for(let j=0;j<11;j++)rect(a+12+j*(W-21)/11,b+38,(W-21)/11-3,12,j/11<k?cyan:"#273740");
      if(H>77)lines(a+14,b+60,W-28,Math.floor((H-69)/5),"#394956")
    }
    // Use one scaled floor plane for every bay. All positions below are in section coordinates.
    function studio(W,H,t){
      const x1=500-W/2,x2=500+W/2,y1=260-H/2,y2=260+H/2;
      rect(x1,y1,W,H,grad(y1,y2,["#091017","#101b24","#1c3443","#0c161e","#080f14"]));
      lamp(474,284,540,"#396480");
      for(let j=-18;j<=18;j++) {
        let X=500+j*86;
        line("M"+X+" "+y1+"V460","#6c99b420");
        if(j%4===2) {
          rect(X-7,y1,14,449-y1,"#070f1844");
          rect(X-4,130,1,313,"#9cc5e230")
        }
      }
      for(let j=438;j>y1;j-=43)rect(x1,j,W,1,"#90b8dd15");
      rect(x1,453,W,8,"#09131b");rect(x1,457,W,1,"#63879a");
      rect(x1,461,W,y2-461,grad(461,y2,["#263d49","#14232e","#0c161e","#050b11"]));
      for(let j=0;j<14;j++){
        let Y=463+4*j+2.2*j*j;
        rect(x1,Y,W,1,"#8facbe23")
      }
      for(let j=-24;j<25;j++)line("M"+(500+j*39)+" 461L"+(500+j*273)+" "+y2,"#0a11194d",1.5);
      for(let j=-4;j<=4;j++) {
        const X=500+j*228;
        rect(X-84,452,168,3,"#7fc9df");
        lamp(X,452,64,"#499eb8");
      }
      local(500,462,()=>{lamp(0,0,470,"#010509");lamp(0,0,460,"#010409")},0,1,.083);
      // Small runway positioning stripes and a single travelling sweep.
      for(let j=0;j<21;j++) {
        rect(84+j*41,495,21,1.5,"#94abb367");
      }
      rect(84+41*Math.floor(t*4%21),495,21,1.5,"#bdf2f5")
    }


    function race(t,active) {
      // Low roof V12, expose the split hood with a transparent service plate.
      const skin=white(211,393), blackGlass=glass(214,315);
      path("M74 417L95 326Q129 297 264 279L425 267L523 221Q589 192 704 216L833 276L918 302L940 382L907 422Z","#0b151e");
      path("M423 269Q511 211 562 207Q643 196 704 215L861 293L474 343Z",skin);
      path("M441 268Q518 221 567 216Q642 208 688 223L761 266L671 290L476 283Z",blackGlass,"#516b7a",2);
      path("M499 245L555 222L621 218L564 265L458 267Z","#a7deee20");
      path("M644 217L655 217L684 282L667 285Z",trim);
      path("M601 267L616 247L631 247L639 253L634 278H577Z","#111b25");
      line("M577 257L618 254M630 253L655 264","#ff763a",2);
      path("M81 341L107 317L129 313L197 290L278 272L444 261L480 279L683 270L798 257L907 279L924 303L922 346L937 376L922 403L862 412Q828 305 762 317Q676 314 672 410L288 422Q282 311 196 319Q121 319 107 401L72 403Z",skin,"#bcd5df",1.8);
      path("M287 388L488 307L800 272L706 309L637 383L379 410L283 413Z",custom?paint[3]:"#627e90");
      path("M335 388L486 318L702 294L638 347L585 381L478 389Z",custom?paint[1]:"#a1b6c6");
      path("M469 307L567 302L695 293L658 374L607 393L466 397L453 350Z",white(298,414),"#425664",1.7);
      path("M607 389L686 320L728 308Q670 343 660 398Z",black(313,389));
      path("M282 419L296 387L612 378L664 375L666 409L631 420Z",custom?trim:black(375,421));
      line("M287 396L579 396L653 380",accent,4);
      line("M346 416L634 410","#7c96a4",2);
      path("M757 255L803 245L891 263L902 280Z",black(245,280));
      path("M842 263L868 224H878L862 267Z",trim);
      path("M785 222L929 214L934 238L912 241L905 229L791 235Z",black(213,242),"#708598");
      line("M788 221L920 215",accent,2);
      path("M871 291L926 298L924 328L841 315Z",trim);
      line("M864 302L923 308","#ff4f41",6);lamp(923,308,21,"#f34e32");
      path("M878 370L936 356L942 380L922 394L883 399Z",trim);lines(890,375,32,3,"#637582");
      path("M82 345L146 311L122 341Z","#0c1d25");
      line("M90 344L140 317",ice,4);lamp(104,337,28,"#9ad2f0");
      path("M81 364L130 349L111 393L72 402Z",trim);
      line("M78 398L127 390L107 407L54 410","#1c343b",9);
      line("M64 406L113 400",accent,3);
      rect(571,300,36,6,"#314551",2);
      path("M480 282L502 265L521 263L529 278L509 283Z",black(262,284),"#8ba2ae");
      tag("V E C T O R",541,359,15,ink);
      wheel(197,394,69);wheel(761,394,70);
      pipe("M419 339H583L692 353H728",6,active?cyan:"#75909f");
      if(active) {
        moving("M435 339H583L692 353H728",3,cyan,t);
        lamp(88,338,45,"#e1fbff");
      }
      // Split hood service covers.
      path("M251 283L266 269L439 252L454 267L448 279Z",black(253,281));
      for(let j=0;j<12;j++)rect(287+j*11,259+(11-j)*.8,6,4,"#8aa2b2")
    }
    function jet(t,active,roll=0){
      for(let j of [241,660]){
        pipe("M"+j+" 349l-25 84",10);
        pipe("M"+(j-30)+" 345l14 82",4);wheel(j-20,439,24,roll);
      }
      path("M459 289L643 184L730 185L644 276L882 126L928 126L876 307Z",white(139,302),"#869eb0");
      path("M772 231L886 136L913 136L897 178L861 215L847 242Z",black(136,244));
      path("M775 242L899 181L894 190L775 252Z",accent);
      tag("V",876,180,23);
      path("M46 336L177 301Q203 294 245 262Q304 220 379 245L443 270L788 263L875 288L908 337L822 362L664 374L244 367L71 344Z",white(239,378),"#b2c6d3",1.5);
      path("M41 338L176 305L238 281L186 328L117 341L63 344Z",black(289,349));
      line("M37 339L181 309",ice,1.5);
      path("M220 288Q296 202 383 250L426 277L288 286Z",glass(241,288),"#a9c1d0",2);
      path("M262 264Q305 223 364 245L309 259Z","#acd9f944");
      path("M306 247L315 244L336 282L325 282Z",trim);
      path("M338 283L365 254L378 257L392 279Z","#101d26");
      path("M194 335L826 308L912 315L819 353L671 375L294 363Z",black(310,374));
      path("M182 348L276 362L346 359L329 340L235 338Z","#7998aa");
      path("M235 341L281 313L799 268L914 290L771 352L721 353L798 313L394 358L247 366Z",metal(280,362));
      path("M280 302L338 296L326 360L278 361L253 332Z",trim,"#b2cbda",2);
      for(let i=0;i<6;i++)line("M274 "+(310+i*8)+"h30","#30485a",2.3);
      line("M168 341L232 319L275 320",accent,3.5);
      path("M439 294L641 251L722 234L855 232L789 265L720 285Z",white(236,295),"#a1b7c3");
      path("M617 276L705 248L833 239L717 272Z",custom?trim:black(242,272));
      line("M592 271L704 244L837 238",accent,3.2);
      path("M804 292L959 271L962 281L899 315Z",metal(272,314));
      path("M773 303H874L911 315V341L875 350H754Z",black(300,349),"#8aa1ac");
      for(let j=0;j<13;j++){
        const X=798+j*8;
        rect(X,306+(j>9?6:0),3,j>9?30:39,"#b2c4d1")
      }
      tag("VE–01",215,350,10,"#243847");
      rect(312,320,562,17,"#0b1c27d7",6);
      line("M312 321H871","#7eafcc",2);
      if(active){
        moving("M252 328H916",3.1,sea,t*1.6);
        lamp(913,328,19,amber)
      }
      for(let j=0;j<15;j++)bolt(377+j*29,362,2)
    }
    function boat(t,active) {
      let surface=grad(379,512,["#103f56","#113948","#0a151e"]);
      rect(-600,379,2200,500,surface);
      for(let j=0;j<82;j++){
        let v=Math.sin(j*9.852);
        rect(500+Math.cos(j*52.291)*685+20*Math.sin(t+j),425+v*46,10+(j%12)*5,1.6,j%2?"#a0d6ed42":"#9adeff2f")
      }
      local(520,412,()=>lamp(0,0,509,"#07111e"),0,1,.061);
      path("M223 301L411 240Q430 200 475 193L601 193L665 236L793 292L934 314L737 347L351 322Z",white(191,349));
      path("M271 290L430 215Q443 202 507 202H581L636 236L728 294Z",glass(190,295),"#9fbbd1",2);
      path("M328 278L427 221L481 207L412 274Z","#a4dfff3b");
      path("M435 215L458 210L428 286L404 286ZM543 199L558 202L582 293L562 293ZM587 205L607 207L679 286L652 286Z","#182a37");
      line("M621 225L728 272L786 291","#f7bc7e",5);
      rect(471,183,83,10,trim,3);rect(484,177,47,7,"#fa6a28",3);
      path("M42 267L506 287L823 278L946 303L918 399L391 409Q208 379 42 267Z",white(270,405),"#b1cbd9",2);
      path("M72 285L444 300L758 287L901 303L920 322L491 347L224 335Z",black(275,342));
      path("M98 301L461 319L601 304L575 315L380 336L202 324Z",custom?accent:copper(302,336));
      path("M175 334L448 370L917 354L920 392L375 414L218 367Z",custom?trim:black(337,413));
      line("M195 349L430 383L914 370",accent,4);
      line("M46 272L268 288","#eefeff",2.6);
      path("M578 339L609 304L629 302L609 338Z",trim);
      for(let j=0;j<6;j++)line("M"+(525+j*9)+" 338l11 -20","#657887",4);
      tag("V E C T O R",422,367,17,ink);
      rect(833,340,110,34,metal(340,374),4);
      rect(945,336,14,41,black(336,377),3);
      for(let j=0;j<2;j++)line("M"+(500+j*64)+" 408l117 -61",metal(342,409),11);
      if(active)for(let j=0;j<3;j++)moving("M920 "+(347+j*8)+"l81 "+(j*14),3,sea,t*1.35);
      for(let j=0;j<24;j++) {
        const px=j*33+109;
        line("M"+px+" "+(392+Math.cos(j+t)*4)+"q14 6 37 0","#8ddaff82",2.5)
      }
    }
    function lunar(t,active) {
      for(const n of [-1,1])local(x,0,()=>{
        pipe("M99 267L234 453M74 331L233 453",17);
        pipe("M106 311L213 438M91 273L95 384L185 419",6);
        line("M153 341L187 388",custom?accent:"#e27432",20);
        line("M151 338L181 380","#f6be70",3);
        rect(184,442,100,21,metal(442,463),4);
        rect(212,429,42,16,copper(430,446),5);
        dot(224,428,11,trim,"#8c9dac",4);
        rect(106,164,51,111,metal(106,157,1),24);
        for(let j=0;j<2;j++)rect(102,195+j*50,57,11,black(195+j*50,206+j*50));
      },0,n,1);
      local(x,0,()=>{
        pipe("M68 152V58",4);dot(68,58,6,amber);
        line("M-92 153V99","#94afb6",6);dot(-92,98,19,metal(79,118));
        path("M-151 270L-137 153L-91 107H75L133 151L151 267L99 336H-99Z",white(104,337),"#c1d6dd",1.5);
        path("M-121 158L-92 123H74L117 158L126 220H-130Z",custom?trim:black(119,217));
        path("M-115 159L-88 135H-12V210H-119ZM3 135H70L106 163L115 210H3Z",glass(134,210),"#8ea7b3",1.3);
        path("M-94 138H-43L-107 202H-119L-113 158Z","#c8f9ff2c");
        line("M-113 218H115",accent,3.3);
        tag("V E C T O R",0,241,15,ink);
        rect(-144,250,288,19,black(250,270),4);
        for(let j=0;j<22;j++)rect(-138+j*12.8,253,5,10,"#8599a6");
        for(let j of [-1,1]) {
          const u=j*100-22;
          rect(u,283,44,62,copper(283,346),9);
          rect(u-1,296,46,8,trim);
          rect(u-1,324,46,8,trim);
          dot(130*j,246,6,ice);lamp(130*j,246,14,sea)
        }
      });
      if(active){
        lamp(x,405,45,sea);
        for(let j=-2;j<=2;j++)moving("M"+(x+j*8)+" 384l"+j*7+" 46",3,"#91ebff80",t)
      }
    }


    function skid(){
      for(let a=131;a<887;a+=74) {
        rect(a,420,40,39,black(420,459),3);
        rect(a-8,451,56,12,metal(451,463),3);
      }
      rect(80,404,836,41,metal(404,445),4,"#7b8c98");
      rect(103,416,791,24,"#122837",2);
      for(let a=111;a<876;a+=38)line("M"+a+" 436l20 -16","#405365",7);
      for(let a of [127,749]){
        rect(a,407,128,22,dark,2);
        for(let j=0;j<8;j++)line("M"+(a+3+j*15)+" 427l10 -17",amber,6)
      }
    }
    function lifting(t,active){
      skid();
      const drive=active?1:0;
      for(let k of [167,765]){
        rect(k,201,63,204,metal(k,k+63,1),5);
        rect(k+11,203,31,202,black(k+11,k+43,1));
        for(let j=0;j<=8;j++)bolt(k+51,213+j*21);
        rect(k-10,389,82,17,metal(389,406),2)
      }
      const delta=drive*19;
      if(id===1){
        rect(634,155,200,234,black(155,389),5);
        for(let j=0;j<=8;j++){
          rect(642,169+j*23-delta,184,20,metal(169+j*23-delta,189+j*23-delta),2);
        }
        rect(627,144,217,26,metal(144,170),4);
        line("M528 338H605V175H663V334","#6a8090",6);
        finWheel(603,338,24,drive*.65);finWheel(607,174,24,drive*1.15);
        finWheel(661,179,25,-drive*.65);
        panel(100,242,150,144,"HANGAR",.27+.43*drive);
        pipe("M182 379V396H310V343H347",10)
      } else {
        rect(120,218-delta,760,42,metal(218-delta,260-delta),3);
        rect(104,210-delta,795,16,black(210-delta,226-delta),2);
        for(let n=0;n<4;n++){
          rect(204+156*n,208-delta,80,3,ice)
        }
        for(let n of [-1,1])local(486,0,()=>{
          path("M167 395L117 "+(237-delta)+"H142L201 395Z",metal(122,198,1));
          pipe("M126 "+(248-delta)+"L269 388M240 "+(245-delta)+"L159 380",16);
          dot(192,320-delta*.5,14,black(307,332),"#8ca0af",3);bolt(192,320-delta*.5,7);
          rect(110,380,182,24,black(380,404),5);
        },0,n,1);
        if(id===3){
          pipe("M107 353V389H352V354H381",13,copper(335,375));
          rect(68,282,85,94,white(68,153,1),31);lines(81,306,56);
          rect(64,341,93,11,copper(341,352));
          tag("STEAM",111,370,10,dark)
        }else{
          panel(91,267,117,104,"RUNWAY",.5+drive*.39)
        }
        finWheel(593,341,27,drive)
      }
      rect(248,387,476,19,metal(386,405),2);
    }
    function pipePlant(t,active){
      skid();
      const k=active?1:0;
      const name=id===4?"RIVER":id===5?"DE-ICE":"GENERATOR";
      pipe("M201 341H834",70);
      pipe("M211 284V244Q211 219 236 219H711Q739 219 739 246V285",20);
      pipe("M247 355V388Q247 407 268 407H732Q772 407 772 370V336",17,sea);
      for(let a of [269,672]){
        rect(a,195,23,45,metal(195,240),3);
        rect(a+4,182,16,19,black(182,201));
        rect(a-9,171,42,12,copper(171,183),5)
      }
      if(k){
        moving("M211 284V244Q211 219 236 219H711Q739 219 739 246V285",4,amber,t);
        moving("M772 336V370Q772 407 732 407H268Q247 407 247 388V354",3.5,sea,t)
      }
      // Distinct peripheral hardware for cooling circuit, mixer and turbine.
      if(id===4){
        rect(119,240,137,157,white(119,256,1),39);
        for(let n=0;n<4;n++)rect(112,269+n*27,151,8,metal(269+n*27,277+n*27));
        tag("STEAM",188,263,12,dark);
        panel(701,287,150,110,name,k*.45+.3);
        finWheel(649,337,65,k*t*3,9)
      }else if(id===5){
        for(let j=0;j<2;j++){
          const a=92+118*j;
          rect(a,214+j*35,100,184-j*35,white(a,a+100,1),38);
          for(let n=0;n<3;n++)rect(a-3,284+n*41,106,10,black(284+n*41,294+n*41));
          tag(j?"WATER":"STEAM",a+50,269,12,dark);
          rect(a+16,304,68,15,j?"#2c87bd":"#e6793b",3)
        }
        panel(655,254,154,144,name,k*.6+.17);
        pipe("M814 335H884V280",18);
        rect(857,238,49,42,metal(857,906,1),6);lines(862,249,39,4)
      }else{
        rect(114,205,155,175,black(114,269,1),48);
        for(let j=0;j<=6;j++) {
          const v=237+j*21;
          rect(112,v,158,13,copper(v,v+13),6)
        }
        tag("BOILER",191,229,12);
        rect(600,263,238,136,white(263,399),28);
        for(let j=0;j<=5;j++)rect(619+j*9,261,5,140,black(261,401));
        for(let j=0;j<=2;j++)rect(797+j*10,267,6,129,copper(267,396));
        panel(679,287,112,84,name,k*.76+.21);
        finWheel(855,334,48,t*k*2);
      }
      for(let j=0;j<3;j++){
        const Y=186-j*16;
        pipe("M"+(313-j*11)+" 218V"+(Y+13)+"Q"+(313-j*11)+" "+Y+" 333 "+Y+"H625Q"+(644+j*11)+" "+Y+" "+(644+j*11)+" "+(Y+13)+"V218",4)
      }
    }
    function storage(t,active){
      skid();
      rect(144,220,681,189,black(220,409),11,"#516c7c",2);
      for(let j=0;j<8;j++)rect(200+j*75,229,17,170,metal(200+j*75,217+j*75,1),3);
      pipe("M230 344H722",18,sea);
      pipe("M209 268V202Q209 182 228 182H618Q636 182 636 205V285",11);
      pipe("M201 285V220Q201 202 221 202H610Q661 202 661 231V303",12,sea);
      if(active)moving("M201 285V220Q201 202 221 202H610Q661 202 661 231V303",3,sea,t);
      for(let j=0;j<4;j++){
        const a=252+j*107;
        rect(a,171,10,43,metal(171,214),2);
      }
      for(let j=0;j<6;j++)rect(112,265+j*21,131,14,black(265+j*21,279+j*21),4);
      rect(156,205,52,199,black(156,208,1));
      finWheel(177,246,49,0);
      panel(114,298,124,92,id===8?"OXYGEN":"RECEIVER",active?.82:.19);
      if(id===7){
        rect(658,197,199,202,metal(197,399),13);
        rect(671,211,174,174,black(211,384),27,"#92a7b4",3);
        const a=active?1:0;
        for(let j of [-1,1])rect(738+j*(40+a*12),287,45,21,metal(287,308),4);
        finWheel(759,297,54,a*.6,6);
        rect(799,226,23,8,active?cyan:amber,3)
      } else if(id===8){
        rect(660,187,190,213,white(660,850,1),50);
        rect(686,210,138,98,black(210,308),36);
        rect(692,218,126,81,glass(218,299),31,"#97aab8");
        line("M708 262Q755 279 797 242","#94bdcb",2);
        tag("O₂",755,277,27,ice);tag("CABIN",755,345,14,dark);
        for(let j=0;j<7;j++)rect(706+15*j,357,7,13,active?"#146964":"#476776")
      }else{
        path("M603 305L788 218V395L603 355Z",white(233,395),"#a9c0cd",2);
        path("M610 319L796 261V377L610 339Z",black(266,365));
        rect(766,223,91,176,metal(223,399),15);
        finWheel(810,311,82,active?t*2.5:0,18);
        if(active)moving("M589 333L792 318",4,sea,t*1.5)
      }
      for(const n of [323,548]) {
        rect(n,372,22,30,metal(n,n+22,1));
        rect(n-8,390,38,12,black(390,402),4)
      }
    }


    // Actual modules are translated into their own cutout. Rotor, fluid and
    // linkage animation begins at coupling, not while suspended.
    function module(t,live){
      c.save();c.translate(-w/2,-h/2);c.scale(w/200,h/100);
      const spin=live?t:0;
      if(id===13){
        rect(7,7,187,88,black(7,95),11,"#a6c0ce",2);
        rect(10,8,181,9,copper(8,17),2);
        rect(15,19,140,65,"#09131b",4);
        const m=readings.motor||{};
        const drive=spin*(m.rate||20)*Math.PI/24;
        for(let n=0;n<6;n++){
          const a=18+n*23,ang=drive+[0,2,4,5,3,1][n]*Math.PI/3;
          const crank=Math.sin(ang);
          const py=36+(m.volume||50)*.055+10*Math.cos(ang);
          const gas=grad(20,py,["#ffce77","#f77435","#b92e21"]);
          rect(a,20,22,44,metal(a,a+22,1));
          rect(a+3,21,16,py-20,gas);
          dot(a+11,78,10,"#192929","#b6c7cc",2);
          line("M"+(a+11)+" "+(py+3)+"L"+(a+11+crank*7)+" "+(76+Math.cos(ang)*7),"#cedee8",4);
          dot(a+11+crank*7,76+Math.cos(ang)*7,3.8,amber);
          rect(a+3,py,16,10,metal(py,py+10),2);
          rect(a+6,3,10,13,metal(a+6,a+16,1),2)
        }
        finWheel(176,67,20,drive,7);finWheel(176,33,14,drive,7);
        line("M164 32L157 66M188 32L195 66",ice,2);
      }else if(id===15){
        // The descent cartridge includes a gas tank, metering throat and bell.
        c.scale(2,.5);
        rect(8,0,84,88,metal(8,92,1),32,"#9cafc4",2);
        rect(16,8,68,71,glass(16,84,1),25);
        rect(5,33,90,12,copper(33,45),3);rect(4,62,92,10,copper(62,72),3);
        pipe("M26 89V119H50M76 88V118H50",7,sea);
        rect(37,80,26,48,metal(37,63,1),4);finWheel(50,105,14,0,6);
        rect(20,123,60,14,black(123,137));
        path("M32 134Q52 150 6 194H94Q47 150 68 134Z",metal(0,100,1),"#a9c5d3",2);
        for(let j=0;j<6;j++)rect(30-j*3,137+j*8,40+j*6,4,"#324455");
        rect(8,191,84,6,"#16252e");
        if(live)moving("M50 12V190",4,sea,t)
      }else if(id<=3){
        rect(2,7,144,86,metal(7,93),6,"#a6c4cd");
        rect(9,17,128,65,glass(17,82),3);
        const stop=live?98+Math.sin(t*2)*12:68;
        rect(12,19,stop-11,61,grad(19,80,id===3?["#416780","#9abae1","#3271a1"]:["#1a4561","#4296b8","#204962"]));
        rect(stop,13,18,74,metal(stop,stop+18,1),2);rect(stop+6,14,3,72,dark);
        rect(stop+18,37,199-stop-18,27,metal(37,64));
        if(id>1)for(let j=0;j<6;j++){
          const step=(198-stop-19)/6,a=stop+18+j*step;
          line("M"+a+" 31l"+(step/2)+" 41l"+(step/2)+" -41",amber,3)
        }
        rect(186,12,13,76,metal(186,199,1));
        for(let j of [10,89])rect(2,j-2,147,4,"#b9d0dd")
      }else if(id<=6||id>=10){
        const a=id===12||id===14,b=id===6;
        const color=(id===5||id===6||id===11||id===12)?amber:sea;
        rect(6,6,188,87,metal(6,93),14,"#b3ccda",1.4);
        rect(9,16,180,67,"#0b1d29",6);
        for(let j of [2,188]){
          rect(j,3,9,94,metal(3,97),2);
          for(let k of [13,86])bolt(j+4,k)
        }
        if(id===4){
          rect(21,20,160,59,glass(20,79),5);
          for(let j=0;j<4;j++){
            const yy=29+j*13;
            pipe("M18 "+yy+"H183",7);
            if(live)moving("M18 "+yy+"H183",2,sea,t)
          }
        } else if(id===5){
          finWheel(86,49,42,spin*3,8);
          rect(135,7,15,86,copper(7,93));
          if(live)moving("M18 49H182",3,color,t)
        } else {
          if(a||id===11) {
            const shape=id===11?"M11 37L176 19V80L11 61Z":"M15 20L133 40L183 26V74L133 60L15 80Z";
            path(shape,glass(20,80),"#e4f1f4",4);
            if(id===14)finWheel(62,50,34,spin*4);
            if(id===11)for(let j=0;j<8;j++)line("M"+(30+j*6)+" 33l4 32",copper(32,65),3)
          } else {
            rect(12,44,176,12,metal(44,56));
            for(let j=0;j<9;j++){
              const u=b?j:8-j,X=26+18*j,L=16+u*2;
              const angle=j*1.31+spin*3.3;
              for(let n=0;n<4;n++) {
                const v=n*tau/4+angle;
                const tip=50+L*Math.sin(v);
                line("M"+X+" 50L"+(X+6*Math.cos(v))+" "+tip,n%2?"#cee5ec":"#8ca0ab",5)
              }
              dot(X,50,5,amber)
            }
          }
          if(live)for(let k=-1;k<=1;k++)
            moving("M8 "+(50+k*(a?19:8))+"L112 "+(50+k*8)+"L197 "+(50+k*13),2.3,color,t*1.45+k*.13)
        }
      }else{
        rect(3,6,194,87,white(6,93),38,"#d7e9f1",2);
        rect(16,12,168,75,glass(12,87),29);
        for(let j=0;j<54;j++){
          const a=36+128*(.5+.47*Math.sin(31.71*j+.73*spin)),e=49+27*Math.sin(j*49+1.5*spin);
          dot(a,e,1+j%3*.43,id===8?"#b5feff":"#6fcffe")
        }
        for(let j of [32,149]){
          rect(j,3,15,94,metal(3,97),3);rect(j+5,3,5,94,black(3,97));
        }
        if(id===9) {
          for(let j=0;j<7;j++)line("M"+(54+12*j)+" 64l6 -32l6 32",live?amber:"#987867",3.5)
        } else {
          dot(104,48,26,"#10202d","#bbced5",4);
          for(let j=0;j<10;j++)local(104,48,()=>rect(0,-20,2,4,ice),-2.1+j*.46);
          const p=readings.rows.at(-1)?.pressure;
          local(104,48,()=>rect(-1.5,-18,3,23,amber),live?(p?clamp(p/7000)*3.4-1.6:.65):-1.6)
        }
      }
      c.restore()
    }
    function stand(W,H,clock,progress,locked,complete,dragging){
      c.save();c.lineJoin="round";c.lineCap="round";
      studio(W,H,clock);
      const live=complete;
      (id===13?race:id===14?boat:id===15?lunar:id<4?lifting:id<7?pipePlant:id<10?storage:jet)(clock,live);
      const left=x-w/2, right=x+w/2;
      // Chassis target, datum lines and mechanical clamps.
      rect(left-10,y-h/2-8,w+20,h+16,"#091523",9,"#829eae",2);
      rect(left-3,y-h/2-2,w+6,h+4,"#193641",7);
      if(progress<1){
        c.save();c.setLineDash([10,9]);c.lineDashOffset=-clock*15;
        rect(left,y-h/2,w,h,null,3,cyan,2.5);c.restore();
        lamp(x,y,53,"#129984");
        for(let n=-1;n<=1;n++) {
          const d=5*Math.sin(clock*3)+12*n;
          if(id===15)line("M"+(x-6+d)+" "+(y-10)+"l9 10l-9 10",cyan,2.5);
          else line("M"+(x-12)+" "+(y-5+d)+"l12 10l12 -10",cyan,2.5)
        }
      }
      const side=id===15;
      const u=side?mix(159,x,progress):x,v=side?y:mix(101,y,progress);
      const scale=1+(1-progress)*.23;
      const stroke=clamp((progress-.67)*3.1);
      const up=v-h*.5*scale-6;
      if(progress<1){
        c.save();c.setLineDash([7,7]);
        if(side)for(let s of [-1,1])line("M"+u+" "+(v+s*h*.5)+"H"+x,"#8cf8df93",1.8);
        else for(let s of [-1,1])line("M"+(x+s*w/2)+" "+v+"V"+y,"#8cf8df93",1.8);
        c.restore();
        // Service rail follows a captive hoist. The player can only travel
        // along the rails so no dropped module is left outside the scene.
        c.save();c.globalAlpha=1-stroke;
        if(!side){
          for(let j of [-1,1]){
            const q=u+j*w*.38*scale;
            line("M"+q+" -500V"+up,"#091820",6);
            line("M"+q+" -500V"+up,"#bbcfda",1.55);
            rect(q-10,up-9,20,18,black(up-9,up+9),2,"#a4b2bf");
            bolt(q,up)
          }
          rect(u-w*.49*scale,up,w*.98*scale,14,copper(up,up+14),2);
          for(let j=-4;j<=4;j++)line("M"+(u+j*w*.09)+" "+(up+11)+"l6 -9",dark,4);
        }else {
          pipe("M"+u+" "+(v-42)+"H-600M"+u+" "+(v+42)+"H-600",9);
          rect(u-w*.52*scale,v-h*.54*scale,13,h*1.08*scale,copper(v-h*.54*scale,v+h*.54*scale))
        }
        c.restore();
      }
      c.save();
      if(progress<1){
        c.shadowColor="#03101a";c.shadowBlur=14;c.shadowOffsetY=10;
        rect(u-w*.48*scale,v-h*.42*scale,w*.96*scale,h*.9*scale,"#101f29",7);
        c.shadowBlur=c.shadowOffsetY=0
      }
      local(u,v,()=>module(clock,live),0,scale);
      c.restore();
      for(let n of [-1,1]) {
        const q=x+n*(w/2+25-21*locked);
        rect(q-13,y-20,26,40,black(y-20,y+20),5,"#6e8ba1",1.8);
        rect(q-9,y-11,18,22,locked>.98?cyan:progress===1?amber:"#3a5668",3);
        bolt(q,y+15,2.8);bolt(q,y-15,2.8);
        if(live)lamp(q,y,25,cyan);
        if(progress===1&&!live){
          lamp(q,y,36+5*Math.sin(clock*5),amber);
          local(q,y,()=>{line("M-4 -6L2 0L-4 6",dark,3)},0,-n,1)
        }
      }
      if(dragging) {
        c.save();c.setLineDash([9,9]);
        rect(u-w*.55*scale,v-h*.56*scale,w*1.1*scale,h*1.12*scale,null,5,cyan,2.5);
        c.restore()
      }
      c.restore()
    }
    return {stand,jet}
  }


  function mount(el,options) {
    const {mission,values=[],motor={},paused=()=>false,onReady,onBack}=options;
    const id=mission.id, [x,y,w,h,title,place,link,vehicle,purpose]=fits[id];
    const root=document.createElement("section");
    root.className="vDock";
    root.setAttribute("aria-label","Install "+title);
    root.innerHTML=`<div class="dGrid">
      <div class="dStage"><canvas aria-label="Cross-section of the ${vehicle} with the ${title} on its guide rails"></canvas>
      <div class="dTag">${vehicle}</div></div>
      <div class="dControl">
        <div><div class="dSteps" aria-hidden="true"><i></i><i></i><i></i></div>
        <div aria-live="polite" aria-atomic="true"><h2></h2><p></p></div></div>
        <dl class="dStats"></dl>
        <div class="dActions"><button type="button" data-dock-next><span></span><kbd>Enter</kbd></button>
          <button type="button" data-dock-back>Back to tuning</button>
        </div>
      </div>
    </div>`;
    el.append(root);
    const $=s=>root.querySelector(s);
    const btn=$("[data-dock-next]"), back=$("[data-dock-back]"), cv=$("canvas"),ctx=cv.getContext("2d");
    const {stand:printer}=illustration(ctx,id,{motor,rows:values});
    const steps=[...root.querySelectorAll(".dSteps i")];
    const metric=(label,n,unit)=>{
      const row=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");
      row.className="dStat";
      dt.textContent=label;
      dd.textContent=n+(unit?" "+unit:"");
      row.append(dt,dd);$(".dStats").append(row)
    };
    if(id===13) {
      const m=Sprint.motor(motor);
      metric("Peak pressure",m.pressure,"MPa");
      metric("Work per stroke",m.work.toFixed(1),"J");
      metric("Wheel power",m.wheels.toFixed(1),"kW")
    } else {
      values.forEach((r,i)=>{
        if(Number.isFinite(r?.value)&&r.label) metric(r.label,r.value.toFixed(r.digits??2),r.unit);
        else if(Number.isFinite(r?.x))metric(mission.stages[i].input,r.x,mission.stages[i].unit)
      })
    }
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let dead=false,raf,last=0,age=0,move=0,lock=0,step=0,lastPaint=-Infinity,ending=false;
    let interaction=null,tween=null;
    let width=1000,height=520,scale=1;
    function render(){
      const clock=reduced.matches?0:age;
      ctx.setTransform(scale,0,0,scale,cv.width*.5-500*scale,cv.height*.5-260*scale);
      printer(width,height,clock,move,lock,step===2,!!interaction);
      lastPaint=age;
      steps[0].style.setProperty("--engaged",move);
      steps[1].style.setProperty("--engaged",lock);
      steps[2].style.setProperty("--engaged",step===2?1:0)
    }
    function size(){
      if(dead)return;
      const box=cv.getBoundingClientRect();
      const dpr=Math.min(devicePixelRatio||1,2,1900/Math.max(1,box.width));
      cv.width=Math.max(1,Math.round(box.width*dpr));
      cv.height=Math.max(1,Math.round(box.height*dpr));
      scale=Math.min(cv.width/1010,cv.height/540);
      width=cv.width/scale;height=cv.height/scale;
      render()
    }
    function refresh(){
      root.dataset.dockStep=step;
      const what=[title,link,title+" installed"][step];
      const help=[id===15?"Slide the thruster along the rail into the highlighted bay.":"Drag the assembly down to the highlighted bay or use the control below.","Select either amber lock to secure both sides of the assembly.",purpose][step];
      $("h2").textContent=what;
      $("p").textContent=help;
      btn.firstElementChild.textContent=[place,link,start[id]+" →"][step];
      btn.disabled=!!tween;
      cv.style.cursor=step?"default":"grab"
    }
    function finish(){
      if(dead||!tween)return;
      const which=tween.which;
      tween=null;
      if(which===0){move=1;step=1}
      else if(which===1){lock=1;step=2}
      else {move=0;step=0}
      globalThis.Radio?.ping(which===1?"perfect":which===0?"sync":"click");
      refresh();
      if(document.activeElement===document.body||document.activeElement===btn) btn.focus({preventScroll:true});
      render()
    }
    function animate(which){
      if(dead||tween||paused())return;
      tween={which,base:move,at:age,duration:which===0?Math.max(.18,.91*(1-move)):which===1?.58:.26};
      btn.disabled=true;cv.style.cursor="default";
      if(reduced.matches)finish()
    }
    function advance(){
      if(dead||ending||paused()||interaction||tween)return;
      if(step===2){ending=true;onReady();return}
      animate(step)
    }
    function loop(now){
      if(dead)return;
      if(paused()||document.hidden) {
        last=0;
        if(interaction){interaction=null;move=0;render()}
      } else {
        const dt=last?Math.min(.15,Math.max(0,(now-last)/1000)):0;
        last=now;age+=dt;
        if(tween){
          const f=reduced.matches?1:clamp((age-tween.at)/tween.duration);
          if(tween.which===1)lock=ease(f);
          else move=mix(tween.base,tween.which===0?1:0,ease(f));
          if(f>=1)finish()
        }
        if(!reduced.matches&&(age-lastPaint>1/42||tween))render()
      }
      raf=requestAnimationFrame(loop)
    }
    function coords(evt){
      const box=cv.getBoundingClientRect();
      return [(evt.clientX-box.left-box.width/2)*width/box.width+500,
              (evt.clientY-box.top-box.height/2)*height/box.height+260]
    }
    function onKey(e){
      if(e.key!=="Enter"||e.altKey||e.ctrlKey||e.metaKey||dead||paused()||ending)return;
      if(e.target.closest?.("button,input,textarea,select")&&e.target!==btn)return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)advance()
    }
    function pointer(e) {
      if(!e.isPrimary||paused()||tween||e.button!==0||dead||interaction)return;
      const [a,b]=coords(e);
      if(step===1){
        if(Math.abs(a-x)<w*.5+62&&Math.abs(b-y)<h*.5+32)advance();
        return
      }
      const near=Math.abs(a-(id===15?159:x))<w*.73+26&&Math.abs(b-(id===15?y:101))<h*.73+32;
      if(step||!near)return;
      e.preventDefault();cv.setPointerCapture(e.pointerId);
      interaction={id:e.pointerId,a,b};
      cv.style.cursor="grabbing";
      lastPaint=-Infinity;
    }
    function motion(e) {
      if(!interaction||paused()||interaction.id!==e.pointerId)return;
      const [a,b]=coords(e);
      move=clamp(id===15?(a-interaction.a)/(x-159):(b-interaction.b)/(y-101));
      if(reduced.matches)render()
    }
    function release(e){
      if(!interaction||interaction.id!==e.pointerId)return;
      const [a,b]=coords(e);
      const tap=Math.hypot(a-interaction.a,b-interaction.b)<12;
      interaction=null;
      if(paused()){move=0;render();return}
      animate(e.type==="pointerup"&&(move>.72||tap)?0:2)
    }
    const observer=new ResizeObserver(size);
    observer.observe(cv);
    btn.onclick=advance;
    back.onclick=()=>{if(!ending&&!paused()&&!dead){ending=true;onBack()}};
    cv.onpointerdown=pointer;
    cv.onpointermove=motion;
    cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=release;
    window.addEventListener("keydown",onKey);
    refresh();size();
    btn.focus({preventScroll:true});
    raf=requestAnimationFrame(loop);
    return ()=>{
      dead=true;interaction=tween=null;
      observer.disconnect();cancelAnimationFrame(raf);
      window.removeEventListener("keydown",onKey);
      root.remove()
    }
  }
  return {mount,airframe:ctx=>illustration(ctx,10,{}).jet}
})();

