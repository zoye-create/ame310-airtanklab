/* SI values with unit conversions shown on the HUD. The central scale
   encodes the signed result, never safety, score or percentage completion. */
globalThis.EquationHUD = (() => {
  const n = (x, k = 1) => (Math.abs(x) < 0.5 / 10 ** k ? (0).toFixed(k) : x.toFixed(k));
  const signed = (x, k = 1) => (Math.abs(x) < 0.5 / 10 ** k ? "" : x > 0 ? "+" : "−") + n(Math.abs(x), k);
  function read(s) {
    const d = s.f.d;
    const inlet = d.mi * 1000;
    const outlet = d.mo * 1000;
    return {
      title: "Tank mass rate",
      eq: "dm/dt = ṁᵢₙ − ṁₒᵤₜ",
      sub: n(inlet, 2) + " − " + n(outlet, 2),
      y: inlet - outlet,
      unit: "g/s",
      scale: Math.max(4, s.c.flow * 1000),
      k: 2,
      meaning:
        "Charge adds air. Venting and sampling remove air. The difference is the rate of mass storage in the tank.",
    };
  }
  function render(box, s, open) {
    const a = read(s),
      color = a.y < -0.5 / 10 ** a.k ? "255,173,99" : a.y > 0.5 / 10 ** a.k ? "99,239,226" : "202,211,217",
      mag = Math.min(1, Math.abs(a.y) / a.scale),
      value = signed(a.y, a.k);
    if (!box.querySelector(".eqLine"))
      box.innerHTML =
        '<button data-act="cue" aria-label="Explain live equation"><div class="eqLine"><b></b><i></i></div><div class="subLine"><span></span><em></em></div><div class="eqScale"><u></u></div></button><div class="eqHelp"></div>';
    box.style.setProperty("--signal", color);
    box.style.setProperty("--strength", 0.11 + mag * 0.28);
    box.style.setProperty("--bar", mag * 50 + "%");
    box.classList.toggle("loss", a.y < 0);
    box.querySelector("b").textContent = a.eq;
    box.querySelector("i").textContent = a.title + " " + (open ? "−" : "+");
    box.querySelector("span").textContent = a.sub + " =";
    box.querySelector("em").textContent = value + " " + a.unit;
    const h = box.querySelector(".eqHelp");
    h.hidden = !open;
    if (open)
      h.textContent =
        a.meaning +
        "   Teal + / amber −. Longer bars mean larger magnitude. Scale ±" +
        a.scale +
        " " +
        a.unit +
        ". Inputs are rounded.";
  }
  return { read, render };
})();
