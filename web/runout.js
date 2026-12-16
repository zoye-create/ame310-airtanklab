/* After the checkered line. The saved race state and recording stay frozen.
   The same drivetrain powers the continuing drive. The governor is engaged
   only here, never between the starting lights and the finish. */
globalThis.Runout = (() => {
  const clip = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  function begin(finish) {
    if (!finish.over || finish.failed) return null;
    return {
      ...finish, after:true, afterTime:0, view:0, ghost:null, warn:"",
      crossed:finish.d >= 700, assist:false, limited:false,
      obstacles:finish.obstacles.filter(o => o.d > finish.d + 2.4)
    };
  }
  function step(s,k,dt,drive) {
    if (!s || !s.after || dt<=0) return;
    s.afterTime += dt;
    s.time += dt;
    // Rolling cruise holds 126 km/h if the installed engine can supply it.
    // A held accelerator overrides the cruise, braking always has priority.
    const target = 35;
    const drag = 0.33*s.speed*s.speed+62;
    const holdPower = Math.max(0,drag + 510*1.2*(target-s.speed))*Math.max(8,s.speed)/1000;
    const requested = k.brake ? 0 : k.gas ? 1 : clip(holdPower/s.engine.wheels,0,1);
    const loss = s.engine.power*12*0.18;
    // Smoothly taper toward the cooler's sustainable load. A full buffer
    // must never retroactively cause a seizure after a completed race.
    const safeLoad = clip((8.6 + (0.87-s.heat)*105 / 1.35)/loss,0,1);
    const load = Math.min(requested,safeLoad);
    s.limited = requested-load > .004;
    s.drive = s.engine.wheels*load;
    s.brake = !!k.brake;
    s.speed=clip(s.speed+dt*(drive(s.speed,s.drive)-(s.brake?10:0)),0,90);
    s.cooling = Math.min(8.6,loss*load + s.heat*105/dt);
    s.heat=clip(s.heat + (loss*load-s.cooling)*dt/105,0,1);
    s.d += s.speed*dt;
    // If the rival crosses first the car still reaches the line. A temporary
    // steering assist clears any remaining barriers on this unscored stretch.
    s.crossed = s.d>=700;
    s.assist=false;
    const lane = k.right?1:0, left=k.left?1:0;
    let cmd = lane-left;
    const gate=s.obstacles.find(o=>o.d>s.d-2.4);
    if (gate && gate.d-s.d < Math.max(75, s.speed*2.25)) {
      const aim = gate.x===0?-5:0;
      const dx = aim - s.x - 0.10*s.steer*10 - s.vx/9;
      if ((Math.abs(dx)>.7 && !cmd) || Math.abs(s.x + s.vx/9 + cmd*3-gate.x)<3.1 || Math.abs(s.x-gate.x)<2.5) {
        cmd=clip(dx*.65,-1,1);
        s.assist=true;
      }
    }
    if(s.crossed && s.obstacles.length)s.obstacles=[];
    // Keep the right lane for the other car until it leaves the frame.
    if(!s.rivalGone){
      s.rivalSpeed+=dt*drive(s.rivalSpeed,40);
      s.rivalD+=s.rivalSpeed*dt;
      if (s.d-s.rivalD>16 || s.rivalD-s.d>400) s.rivalGone=true;
    }
    const laneFree=s.rivalGone || (s.rivalD-s.d>Math.max(16,1.5*(s.speed-s.rivalSpeed)));
    const xMax=laneFree?6.15:Math.max(2.1, s.x-dt*7);
    s.steer += (cmd-s.steer)*Math.min(1,dt*10);
    s.vx += (s.steer*10*Math.min(s.speed/9,1)-s.vx)*Math.min(1,dt*9);
    const x = s.x + dt*s.vx;
    s.x=clip(x,-6.15,xMax);
    if(s.x!==x){s.vx=0;s.steer=0}
  }
  // Derive a visual aftermath from the frozen incident record. The skid,
  // rebound and continuing rival have no path back into the score or trace.
  function wreck(s) {
    const t=Math.max(0,s.crashTime || 0);
    const hit=s.incident, seizure=hit==="heat";
    const side=hit==="rival" ? -1 : hit==="wall" ? -Math.sign(s.x) :
      (s.x<-3 ? 1 : -1);
    const barrier=s.obstacles.find(o=>o.d>s.d && Math.abs(o.x-s.x)<2.5);
    const clear=barrier?Math.max(0,barrier.d-s.d-3.3):Infinity;
    const velocity=seizure?s.speed:s.speed*(hit==="barrier" ? .04:.32);
    const length=hit==="barrier"?0:Math.min(clear,velocity*velocity/(seizure?23:32));
    const duration=velocity>0 ? 2*length/velocity : 0;
    const u=duration>0?Math.min(1,t/duration):1;
    const travel=length*(2*u-u*u);
    const recoil=hit==="barrier"?0.66*(1-Math.exp(-t*7)):0;
    const slide=(seizure ? .16:hit==="barrier" ? .48:1.68)*(1-Math.exp(-t*4));
    const rivalSpeed=hit==="rival"?s.rivalSpeed*.55:s.rivalSpeed;
    return {
      ...s,ghost:null,brake:true,steer:s.steer*Math.exp(-4*t),
      speed:velocity*(1-u),d:s.d+travel-recoil,
      x:clip(s.x+side*slide,-6.5,6.5),
      rivalSpeed,rivalD:s.rivalD+t*rivalSpeed,
      time:s.time+t,
      yaw:side*(seizure ? .035:hit==="barrier" ? .156:.36)*(1-Math.exp(-t*4)),
      impact:hit
    };
  }
  return {begin,step,wreck};
})();
