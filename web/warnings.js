globalThis.Warnings = (() => {
  "use strict";
  const { abs } = Math;
  const warn = (key, message, urgent = false) => ({ key, message, level: urgent ? "critical" : "caution" });

  function safety({ f, u, c }, east, north) {
    const { speed, agl, vs, x, z } = f;
    if (f.ground) {
      if (speed > 12 && abs(x + east * 2) > 32)
        return warn("edge", "Runway edge · steer back to center", abs(x) > 26);
      const room = 3200 + z;
      if (speed > 12 && f.landed && ((!u.ap && u.brake < 0.2) || room < speed ** 2 / 6))
        return warn("brake", "Runway ending · idle throttle and brake", room < speed * 6);
      if (speed > 20 && !f.landed && room < speed * 9)
        return warn(
          "rotate",
          speed >= 55 ? "Runway ending · raise the nose" : "Short runway · brake now",
          true,
        );
      return null;
    }
    if (f.stall) return warn("stall", "Stall · lower nose and add power", true);
    if (f.mach > 0.94) return warn("mach", "Mach limit 1.02 · reduce thrust and level off", f.mach > 0.99);
    if (f.alt > 14100 && vs > 0) return warn("ceiling", "Ceiling 14,500 m · level off", f.alt > 14400);
    if (agl > 20 && speed < 1.08 * f.stallSpeed && vs <= 0)
      return warn("slow", "Near stall · level wings and add power");
    // Check gear and approach before suppressing terrain alerts over the runway.
    const impact = vs < 0 ? agl / -vs : Infinity;
    const tx = x + east * impact,
      tz = z - north * impact;
    if (impact < 15 && abs(tx) <= 35 && tz <= 0 && tz >= -3200) {
      if (!u.gear || (f.wheel < 0.95 && impact < 1))
        return warn("gear", "Gear unlocked · extend gear or go around", impact < 5);
      if (speed > 94) return warn("fast", "Fast approach · slow to 74 m/s", impact < 6);
      if (vs < -5) return warn("sink", "Hard landing risk · ease descent below 5 m/s", impact < 5);
      if (abs(f.roll) > 0.15) return warn("bank", "Wing strike risk · level wings", impact < 5);
      return null;
    }
    if (impact < 7) return warn("terrain", "Off runway · pull up and add power", impact < 4);
    if (agl < 650 && globalThis.Scenery && (agl > 12 || vs <= 0)) {
      for (let t = 1; t <= 5; t++) {
        const h = Scenery.height(x + east * t, z - north * t, c?.region);
        if (h > 0 && f.alt + vs * t < h + 10) return warn("terrain", "Rising terrain · climb now", t <= 3);
      }
    }
    return null;
  }

  function read(s) {
    const { f } = s;
    if (!f?.d || f.crash || s.home || s.bench || s.stand || f.mode === "bench") return null;
    const d = f.d,
      v = f.speed * Math.cos(f.gamma);
    const east = v * Math.sin(f.heading) + (f.ground ? 0 : f.wind),
      north = v * Math.cos(f.heading);
    const danger = safety(s, east, north);
    if (danger) return danger;
    if (f.fuel <= 0) return warn("fuel", "Fuel empty · glide toward runway", true);
    if (f.fuel < d.fuelRate * 20)
      return warn("fuel", "Fuel low · reduce thrust and land", f.fuel < d.fuelRate * 8);
    return null;
  }
  return { read };
})();
