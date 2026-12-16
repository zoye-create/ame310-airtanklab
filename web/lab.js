/* VE–01 | Meridian engineering annex. All stations share one mounted surface.
   Main owns page routing. Playback is bounded by the bench sample interval. */
(() => {
  'use strict';
  const pages = {
    professor: 'Air lab tour',
    assembly: 'Assembly',
    studies: 'Mission data',
    investigations: 'Air studies',
    validation: 'Validation',
    facility: 'Research stations',
  };
  const colors = ['#8bedda', '#ffbd7d', '#b2caff'];
  const dashes = ['none', '10 5', '2 4'];
  const trace = (i) => `stroke="${colors[i]}" stroke-dasharray="${dashes[i]}"`;
  const icons = {
    professor: 'M2 8 12 3 22 8 12 13ZM6 10v6l6 3 6-3v-6M22 8v8',
    assembly: 'M2 6h6v12H2zM16 6h6v12h-6zM8 10h8M8 14h8M5 3v3m14-3v3M5 18v3m14-3v3',
    studies:'M2 18h20M4 15l5-7 5 4 6-8M15 4h5v5',
    investigations: 'M3 3v17h19M5 15l5-7 4 4 7-9',
    validation: 'M6 3H3v18h3M18 3h3v18h-3M6 12l4 4 8-9',
    facility: 'M7 3h10m-7 0v7l-7 10h18l-7-10V3M7 15h10',
  };
  const icon = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="${icons[id]}"/></svg>`;
  const escape = (v) =>
    String(v).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const fmt = (v, n = 2) =>
    !Number.isFinite(v)
      ? '—'
      : v !== 0 && (Math.abs(v) < 10 ** -n || Math.abs(v) > 1e6)
        ? v.toExponential(2)
        : v.toLocaleString('en-US', { maximumFractionDigits: n, useGrouping: false });
  const num = (v) => fmt(v, 5);
  const btn = (txt, act, cls = '', attrs = '') =>
    `<button type="button" data-l="${act}" class="${cls}" ${attrs}>${txt}</button>`;
  const kicker = (txt) => `<div class="vl-kicker">${txt}</div>`;
  const table = (head, rows) =>
    `<div class="vl-scroll"><table><thead><tr>${head.map((s) => '<th>' + s + '</th>').join('')}</tr></thead><tbody>${rows.map((row) => '<tr>' + row.map((s) => '<td>' + s + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
  const stats = (pairs) =>
    `<div class="vl-stats">${pairs.map(([a, b, c = '']) => `<div><small>${a}</small><b>${b}</b> <span>${c}</span></div>`).join('')}</div>`;
  const swatch = (i) => `<svg class="vl-trace" viewBox="0 0 36 8" aria-hidden="true"><path d="M0 4H36" ${trace(i)} stroke-width="2"/></svg>`;
  const tag = (pass, text = pass ? 'Pass' : 'Review') =>
    `<span class="vl-tag ${pass ? '' : 'vl-warn'}">${text}</span>`;
  const svg = (w, h, body, alt) =>
    `<svg role="img" aria-label="${escape(alt)}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  function csv(file, rows) {
    const contents = rows
      .map((row) => row.map((s) => '"' + String(s ?? '').replace(/"/g, '""') + '"').join(','))
      .join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + contents], { type: 'text/csv;charset=utf-8' }));
    a.download = 'VECTOR_' + file + '.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // One coordinate mapping for sweep histories and cycle diagrams.
  function graph(lines, xLabel, yLabel, opts = {}) {
    const all = lines.flat(),
      xx = all.map((p) => p[0]),
      yy = all.map((p) => p[1]);
    const compact = window.innerWidth < 670;
    const left = compact ? 100 : 92,
      right = compact ? 507 : 802,
      top = 26,
      bottom = 240;
    let a = Math.min(...xx),
      b = Math.max(...xx),
      c = Math.min(...yy),
      d = Math.max(...yy);
    if (b - a < 1e-10) {
      a -= 0.05;
      b += 0.05;
    }
    const spread = d - c > 1e-10 ? d - c : Math.max(Math.abs(c) * 0.1, 1e-8);
    c -= spread * 0.08;
    d += spread * 0.08;
    const X = (x) => left + ((x - a) * (right - left)) / (b - a),
      Y = (y) => bottom - ((y - c) * (bottom - top)) / (d - c);
    const tick = (v, r) => {
      if (Math.abs(v) < r * 1e-10) return '0';
      const label = fmt(v, Math.max(1, 2 - Math.floor(Math.log10(r))));
      return label.length > 8 ? v.toExponential(1) : label;
    };
    let g = `<g class="vl-axes"><text x="${left}" y="15">${escape(yLabel)}</text><text x="${right}" y="285" text-anchor="end">${escape(xLabel)}</text>`;
    const divisions = compact ? 4 : 5;
    for (let i = 0; i <= divisions; i++) {
      const x = a + ((b - a) * i) / divisions,
        y = c + ((d - c) * i) / divisions;
      g += `<path d="M${X(x)} ${top}V${bottom}M${left} ${Y(y)}H${right}"/><text text-anchor="end" x="${left - 10}" y="${Y(y) + 5}">${tick(y, d - c)}</text><text text-anchor="middle" x="${X(x)}" y="262">${tick(x, b - a)}</text>`;
      if (i < divisions) for (let j = 1; j < 5; j++) {
        const fraction = (i + j / 5) / divisions;
        g += `<path class="vl-ticks" d="M${X(a + (b - a) * fraction)} ${bottom}v4M${left} ${Y(c + (d - c) * fraction)}h-4"/>`;
      }
    }
    g += '</g>';
    lines.forEach((pts, i) => {
      const points = pts.map(([x, y]) => X(x).toFixed(2) + ',' + Y(y).toFixed(2)).join(' ');
      g += `<polyline class="vl-curve" ${trace(i)} points="${points}"/>`;
    });
    if (opts.nodes)
      opts.nodes.forEach(([x, y, label]) => {
        g += `<circle cx="${X(x)}" cy="${Y(y)}" r="10" fill="#f6f6f5"/><text x="${X(x)}" y="${Y(y) + 5}" style="fill:#090a0b" text-anchor="middle">${label}</text>`;
      });
    if (opts.cursor)
      g += `<g data-cursor></g><rect data-plot x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" fill="transparent" style="cursor:crosshair;touch-action:pan-y"/>`;
    return { html: svg(right + 43, 290, g, yLabel + ' versus ' + xLabel), X, Y };
  }
  const fields = {
    inlet: ['Inlet pressure', 'kPa', 70, 120, 0.001],
    tin: ['Inlet temperature', 'K', 250, 330, 0.1],
    flow: ['Mass flow', 'kg/s', 0.001, 0.012, 0.0001],
    eta: ['Compressor η', 'fraction', 0.55, 1, 0.01],
    initial: ['Initial pressure', 'kPa', 70, 800, 0.001],
    temp: ['Initial temperature', 'K', 250, 440, 0.01],
    volume: ['Tank volume', 'm³', 0.04, 0.3, 0.005],
    ua: ['Wall conductance', 'W/K', 0, 40, 0.5],
    room: ['Room temperature', 'K', 250, 330, 0.01],
    duration: ['Test duration', 's', 10, 600, 1],
    cooling: ['Payload cooling', 'fraction', 0, 1, 0.01],
    alt: ['Cruise altitude', 'm', 0, 10000, 100],
  };
  // Copy both inputs so a sweep never changes an active aircraft or a Python reference.
  function simulate(run, custom = {}) {
    const c = { ...Thermo.base, ...run.c, ...custom },
      u = { ...Thermo.controls, ...run.u };
    const { bench = true, speed = 0, dt = 1 / 60 } = run;
    const alt = custom.alt ?? run.alt ?? 0;
    const sys = Thermo.initial(c);
    if (!bench) sys.spool = u.throttle;
    const rows = [{ ...Thermo.read(sys, c, u, alt, speed, bench), time: 0 }];
    const duration = run.rows?.at(-1)?.time ?? c.duration;
    let peakT = rows[0].T,
      chargeTime = 0,
      sampleTime = 0;
    for (let i = 1, n = Math.round(duration / dt), stride = Math.max(1,Math.round((run.sampleInterval ?? 1) / dt)); i <= n; i++) {
      const d = Thermo.advance(sys, c, u, alt, speed, bench, dt);
      peakT = Math.max(peakT, d.T);
      if (d.mi > 0) chargeTime += dt;
      if (d.collecting) sampleTime += dt;
      if (!(i % stride) || i === n) rows.push({ ...d, time: i * dt });
    }
    const summary = { peakT, chargeTime, sampleTime, ...rows.at(-1) };
    return { ...run, c, alt, u, speed, bench, dt, rows, summary };
  }

  // Cutaway symbols share port spacing, so links stay anchored when a module is flipped.
  const parts = ['Compressor', 'Check valve', 'Rigid tank', 'Sensor', 'Inlet filter', 'Vent valve'];
  function symbol(i, back = false, overlay = '') {
    // Cutaway views. The two threaded unions meet the drawing datum at ±80.
    const repeat = (n, f) => Array.from({length:n}, (_, j) => f(j)).join('');
    const barrel = (x, r, w, surface = 'steel') =>
      `<rect x="${x}" y="${-r}" width="${w}" height="${2*r}" fill="url(#va-${surface})"/>`;
    const union = [1, -1].map(sign =>
      `<g transform="scale(${sign} 1)">${barrel(36, 10, 43)}
      ${repeat(5, j => `<path d="M${70+j*2} -10l-1 20"/>`)}
      ${barrel(61, 15, 7)}${barrel(53, 12, 8, 'graphite')}
      <path d="M61 -8h7m0 16h-7M75 0h5"/></g>`).join('');
    const casing = [
      `<path d="M-52 -37H-39L41 -20H52V20H41L-39 37H-52Z" fill="url(#va-steel)"/>
      <path d="M-45 -30L43 -15V15L-45 30Z" fill="#1c1d1d"/>
      <path d="M-48 0H47" stroke="#999" stroke-width="6"/>
      ${repeat(6, j => `<g transform="translate(${j*14-40} 0) scale(1 ${1-j*.087})">
        <path d="M1 -5L-3 -29L4 -28L7 -5 M1 5L-3 29L4 28L7 5" fill="#ff9c42"/>
        <path d="M6 -27l4 19h2v-18M6 27l4 -19h2v18" fill="#c45f20"/>
        ${barrel(-2, 6, 10)}</g>`)}
      ${barrel(-55, 39, 8)}${barrel(43, 24, 8)}
      ${repeat(5,j=>`<path d="M-55 ${(j-2)*17}h8M43 ${(j-2)*10}h8" stroke-width="2"/>`)}
      <path d="M-42 -38L39 -21M-42 38L39 21M-30 36v5h17v-10M22 26v7h12v-10" fill="url(#va-steel)"/>`,
      `<path d="M-54 -14L-36 -29H35L52 -14V14L35 29H-36L-54 14Z" fill="url(#va-steel)"/>
      ${barrel(-52, 19, 10)}${barrel(41, 19, 10)}
      ${barrel(-35, 32, 7,"gold")}${barrel(29, 32, 7,"gold")}
      <path d="M-27 -21H28V21H-27Z" fill="#222"/>
      <path d="M-26 -6h9m-9 12h9m13 -6h32" stroke="#aaa" stroke-width="3"/>
      <path d="M-25 -20h9v8l-5 3h-4Zm0 40h9v-8l-5 -3h-4Z" fill="#bbb"/>
      <path d="M-18 0l12 -16h4v32h-4Z" fill="url(#va-steel)"/>
      <path d="M-2 8l4 -17 5 18 5 -18 5 18 5 -18 5 18" stroke="#eee" stroke-width="2"/>
      <path d="M-32 -33v-4h65v4M-32 33v4h65v-4" stroke-width="2"/>`,
      `<path d="M-42 -28h84v57h-84Z" fill="#222"/>
      <rect x="-60" y="-32" width="120" height="64" rx="28" fill="url(#va-blue)"/>
      <path d="M-32 -32Q-56 0 -32 32M32 -32Q56 0 32 32M-11 -32v64" stroke="#444"/>
      ${[-30,21].map(x=>barrel(x,34,9,'graphite')+barrel(x+3,33,3)).join('')}
      <path d="M-33 32v5h16v-5M17 32v5h16v-5" fill="url(#va-steel)"/>
      <rect x="-6" y="-10" width="21" height="15" fill="#242526"/>
      <path d="M-3 -6h15M-3 -3h10M-3 0h14" stroke="#eee"/>
      <path d="M-59 3Q-58 24 -37 29M59 3Q58 24 37 29" stroke="#efefef"/>`,
      `${barrel(-53, 17, 106)}${barrel(-47, 21, 8)}${barrel(39, 21, 8)}
      <rect x="-33" y="-33" width="66" height="66" rx="5" fill="url(#va-steel)"/>
      ${[-1,1].map(x=>[-1,1].map(y=>`<circle cx="${27*x}" cy="${27*y}" r="2" fill="#333"/>`).join('')).join('')}
      <path d="M-16 -33v-8h32v8M-12 -41v-3h24v3" fill="#777"/>
      <circle r="27" fill="#1aa98e"/><circle r="23" fill="#fdfdfd"/>
      ${repeat(25,j=>`<path d="M0 -21v${j%4?3:6}" transform="rotate(${j*10-120})"/>`)}
      <path d="M-4 6L11 -12L0 6Z" fill="#d32824"/><circle r="3" fill="#222"/>
      <path d="M-7 12H7" stroke-width="4"/>`,
      `${barrel(-50,25,100)}${barrel(-43,29,86,'graphite')}
      ${repeat(14,j=>barrel(-41+6*j,25,5,'blue'))}
      ${[-49,40].map(x=>barrel(x,32,9)).join('')}
      <path d="M-41 -18H40M-41 18H40" stroke="#fff8" stroke-width="2"/>
      <rect x="-20" y="-8" width="40" height="16" fill="#182831"/>
      <path d="M-14 0H12m-6 -4 6 4-6 4" stroke="#69daff" stroke-width="2"/>`,
      `${barrel(-54,16,108)}${barrel(-50,19,10)}${barrel(40,19,10)}
      ${barrel(-10,30,20,'graphite')}<circle r="29" fill="url(#va-steel)"/>
      <circle r="21" fill="#303641"/><path d="M-16 -8L0 0-16 8ZM16 -8L0 0 16 8Z" fill="#ff815f"/>
      <rect x="-32" y="-41" width="64" height="11" rx="3" fill="url(#va-red)"/>
      <path d="M-26 -39h52" stroke="#fff8"/>`,
    ][i];
    return `<g transform="translate(80 46) scale(${back ? -1 : 1} 1)" stroke="#191a1a" stroke-width="1.25" stroke-linejoin="round" fill="none">${union}${casing}${overlay}</g>`;
  }
  const metals = `<svg class="va-defs" aria-hidden="true" width="0" height="0"><defs>
    ${[['blue','#138bcb','#a3edff','#11426c'],['gold','#e99835','#ffdc75','#894219'],['red','#ff5643','#ff9180','#9a2d17']].map(([id,a,b,c])=>`<linearGradient id="va-${id}" x2="0" y2="100%"><stop stop-color="${a}"/><stop offset=".21" stop-color="${b}"/><stop offset=".44" stop-color="${a}"/><stop offset=".85" stop-color="${c}"/><stop offset="1" stop-color="${a}"/></linearGradient>`).join('')}
    <linearGradient id="va-heat"><stop stop-color="#61d8f7"/><stop offset=".34" stop-color="#7cdef0"/><stop offset=".73" stop-color="#ffbd66"/><stop offset="1" stop-color="#ff9e56"/></linearGradient>
    <radialGradient id="va-depth"><stop stop-color="#1f6381"/><stop offset="1" stop-color="#082033"/></radialGradient>
    <radialGradient id="va-hot-core" cx="50%" cy="10%" r="95%"><stop stop-color="#ffb375"/><stop offset="1" stop-color="#e88749" stop-opacity=".14"/></radialGradient>
    <linearGradient id="va-steel" x2="0" y2="100%">
      <stop stop-color="#717171"/><stop offset=".12" stop-color="#dedede"/>
      <stop offset=".27" stop-color="#fff"/><stop offset=".5" stop-color="#c2c2c2"/>
      <stop offset=".83" stop-color="#777"/><stop offset=".96" stop-color="#aaa"/><stop offset="1" stop-color="#eee"/>
    </linearGradient><linearGradient id="va-graphite" x2="0" y2="100%">
      <stop stop-color="#222"/><stop offset=".28" stop-color="#888"/><stop offset=".6" stop-color="#333"/><stop offset="1" stop-color="#141414"/>
    </linearGradient></defs></svg>`;
  const order = [2, 5, 0, 3, 4, 1];
  const blankRig = () => ({
    slots: Array(6).fill(null),
    links: [],
    vent: true,
    flow: 0.5,
    diagnosed: false,
    pick: null,
    port: null,
    guide: false,
    test: null,
  });
  let rig = blankRig(),
    config = null,
    studyIdx = 0,
    stationIdx = 0;
  const partRoles = ['Compress', 'Stop return', 'Store', 'Sample', 'Filter', 'Dump'];
  function conditionSummary(c) {
    const values = [
      ['Tank volume', fmt(c.volume*1000,2)+' L'],
      ['Rated flow', fmt(c.flow*1000,3)+' g/s'],
      ['Compressor efficiency', fmt(c.eta*100,2)+'%'],
      ['Bench duration', fmt(c.duration,1)+' s'],
    ];
    return values.map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
  }
  function setup(c, expanded=false) {
    return `<div class="va-options"><div class="va-row"><h3 id="va-title">Test conditions</h3>
      ${btn(expanded?'Done':'Edit', 'edit-conditions', 'va-edit', `aria-expanded="${expanded}" aria-controls="va-custom" aria-label="${expanded?'Finish editing':'Edit'} test conditions"`)}</div>
      <dl class="va-summary" ${expanded?'hidden':''}>${conditionSummary(c)}</dl>
      <div id="va-custom" role="group" aria-labelledby="va-title" ${expanded?'':'hidden'}>
      <div class="vl-fields">${Object.entries(fields)
       .filter(([k]) => k !== 'alt')
       .map(([k, [label, unit, min, max]]) =>
          `<label>${k === 'duration' ? 'Bench duration' : label} <span>${unit}</span><input type="number" value="${c[k]}" data-c="${k}" min="${min}" max="${max}" step="any" required title="${min} – ${max} ${unit}"></label>`
       ).join('')}</div>
       <p>Use absolute pressures. Bench duration applies only to the ground test. The circuit check always lasts 10 s.</p></div>
       <div class="va-tools">${btn('Defaults', 'defaults')}${btn('Open ground test →', 'bench', 'va-bench')}</div></div>`;
  }
  function chargeTest(c, {flow = 1, vent = false} = {}) {
    return simulate({
      c: { ...c, duration: 10 }, sampleInterval: .1,
      u: { charge: true, flow, fan: 0, vent, sensor: false, engine: false },
      bench: true,
    });
  }
  function verified(test) {
    return test && test.summary.M > test.rows[0].M && Math.abs(test.summary.err) < 0.01 && Math.abs(test.summary.dm) < 1e-8;
  }
  // Endpoints of each design connection occupy adjacent entries. Store actual
  // pairs separately, so a crossed hose can be inspected, removed or undone.
  const layout = [4,0,1,3,2,5];
  const runspec = [
    ['Intake', '#61d8f7'], ['Charge', '#ffad58'],
    ['Sample', '#6ce8ca'], ['Vent', '#ff8974'],
  ];
  const ports = [
    ['AIR',30,85,0,'Outside air'],['FI',100,85,0,'Filter inlet'],
    ['FO',280,85,0,'Filter outlet'],['CI',410,85,0,'Compressor inlet'],
    ['CO',590,85,1,'Compressor outlet'],['VI',720,85,1,'Check inlet'],
    ['VO',900,85,1,'Check outlet'],['IN',500,195,1,'Tank inlet'],
    ['TS',410,255,2,'Tank sample'],['SI',280,255,2,'Sensor inlet'],
    ['SO',100,255,2,'Sensor outlet'],['OUT',30,255,2,'Sample exhaust'],
    ['TV',590,255,3,'Tank vent'],['DI',720,255,3,'Dump inlet'],
    ['DO',900,255,3,'Dump outlet'],['ATM',970,255,3,'Atmosphere'],
  ];
  const pairName = p => ports[p][0] + ' → ' + ports[p^1][0];
  const portName = p => ports[p][0] + ' · ' + ports[p][4];
  const soundPair = ([p,q]) => (p^1) === q;
  // Every port has a hardware endpoint. Null is the environment. A preview
  // tests one loose component. A supply trace follows only continuous hoses.
  const portBay = [null,4,4,0,0,1,1,2,2,3,3,null,2,5,5,null];
  const mounted = (s,i) => i===null || (s.slots[i]?.id===i && !s.slots[i].back);
  const available = (s,p) => mounted(s,portBay[p]) && mounted(s,portBay[p^1]);
  function circuit(s) {
    const paired = p => available(s,p) && s.links.some(pair => soundPair(pair) && pair.includes(p));
    const intake = paired(0);
    const motor = intake && paired(2);
    const valve = motor && paired(4);
    const tank = valve && paired(6);
    const dump = tank && paired(12) && s.vent;
    return {
      links:[intake,motor,valve,tank,false,false,dump,dump && paired(14)],
      fed:[motor,valve,tank,false,intake,dump],
      local:i => mounted(s,i) && !s.test && !s.links.some(pair => pair.some(p => portBay[p]===i))
    };
  }

  // A narrow glass channel, a coloured core and directional packets. Shared by
  // the cutaways, the hoses and the reference charge in the tour.
  const gas = { air:runspec[0][1], hot:runspec[1][1], dump:runspec[3][1] };
  function tracer(path, hue, w=6, offset=0) {
    return `<g fill="none" stroke-linecap="round" pointer-events="none">
      <path d="${path}" stroke="#041723" stroke-width="${w+2}" opacity=".85"/>
      <path d="${path}" stroke="${hue}" stroke-width="${w}" opacity=".69"/>
      <path d="${path}" class="va-current" style="animation-delay:${offset}s" stroke="#f0ffff" stroke-width="${w*.57}" stroke-dasharray="8 20"/>
    </g>`;
  }
  function gateMarker(isOpen) {
    return isOpen ? `<path d="M-13 29h26" stroke="#ffa586" stroke-width="3"/>`
                  : `<rect x="-4" y="-17" width="8" height="34" rx="2" fill="#f5ae8e"/>
                     <path d="M0 -16V15" stroke="#63281d" stroke-width="2"/>`;
  }

  function glassTank(withInlet, withOutlet, topInlet=true) {
    // Even spacing by irrational rotations keeps the cloud representative
    // as the number of visible marks changes with gas density.
    const cloud = Array.from({length:56},(_,i)=>{
      const x=(-34+68*((i*.61803)%1)).toFixed(1),
            y=(-17+34*((.57+i*.75488)%1)).toFixed(1);
      return `<circle class="va-mote" cx="${x}" cy="${y}" r="${1.35+(i%3)*.34}"
        opacity="${.6+(i%4)*.13}" style="animation-delay:-${(i*1.57).toFixed(2)}s;animation-duration:${1.6+(i%6)*.23}s"/>`;
    }).join('');
    return `<g class="va-glass" stroke="none">
      <rect x="-45" y="-23" width="90" height="46" rx="17" fill="url(#va-depth)" stroke="#16334b" stroke-width="2"/>
      <rect x="-44" y="-22" width="88" height="44" rx="16" fill="url(#va-hot-core)" class="va-charge-fill"/>
      <path d="M-39 -12Q-35 -20 -28 -20H27" fill="none" stroke="#b4e8fc" opacity=".7"/>
      <g fill="#bcf6ff">${cloud}</g>
      ${withInlet ? `<g class="va-stream charge">
        ${tracer(topInlet?'M0 -39V-11':'M-80 0H-29',gas.hot,6)}
        <g stroke="${gas.hot}" fill="none" stroke-width="2.7" stroke-linecap="round" stroke-dasharray="1 9">
          <path class="va-current va-mix" d="${topInlet?'M0 -12Q0 5 26 12M0 -12Q0 5 -26 12':'M-29 0Q-21 0 1 -11M-29 0Q-21 0 1 11'}"/>
        </g></g>` : ''}
      ${withOutlet ? `<g class="va-stream vent">${tracer('M31 0H80',gas.dump,5)}</g>` : ''}
      <path d="M-28 20H26" stroke="#97dcf5" opacity=".45" stroke-width=".8"/>
    </g>`;
  }

  function cutaway(i, fed, local, exhaust, open) {
    if(i===2) return glassTank(fed,exhaust);
    if(i===5) {
      const pass=(fed||local) && open;
      return `<g class="va-stop">
        <circle r="18" fill="#112333"/><path d="M-16 -10H16M-16 10H16" stroke="#728699" stroke-width="2"/>
        ${pass ? `<g class="va-stream vent">${tracer("M-80 0H80",gas.dump,8)}
                  <path d="M-4 -5L3 0-4 5" fill="none" stroke="#fff" stroke-width="2"/></g>` : ''}
        ${gateMarker(open)}</g>`;
    }
    if(!(fed || local)) return '';
    const segment = i===0 ? `
      ${tracer('M-80 0H-64Q-57 0 -51 -10L-43 -16L37 -9Q47 0 53 0H80','url(#va-heat)',4.3)}
      ${tracer('M-80 0H-64Q-57 0 -51 10L-43 16L37 9Q47 0 53 0H80','url(#va-heat)',4.3,-.44)}
      <path d="M-3 -4L3 0-3 4" fill="none" stroke="#182b3b" stroke-width="2"/>`
      : i===1 ? `<g class="va-nonreturn">
          ${tracer('M-80 0H-26Q-22 -16 -9 -16H12Q28 0 34 0H80',gas.hot,5)}
          ${tracer('M-80 0H-26Q-22 16 -9 16H12Q28 0 34 0H80',gas.hot,5,-.43)}
        </g>`
      : i===4 ? `${tracer('M-80 0H80',gas.air,6.5)}
         <path d="M-5 -4L2 0-5 4" fill="none" stroke="#fff" stroke-width="2.2"/>` : '';
    return segment ? `<g class="va-stream charge">${segment}</g>` : '';
  }

  // The animation uses measured rates from the selected instant. Relief flow
  // is an independent model term and never lights a closed manual dump path.
  function flowFrame(holder, r, c) {
    const q = r?.mi ?? c.flow, dump = r ? Math.max(0,r.mo-(r.relief||0)) : 0;
    holder.classList.toggle('va-no-in',r && q<=1e-9);
    holder.classList.toggle('va-no-dump',r && dump<=1e-9);
    const pace = rate => Math.max(.18, Math.min(.9, .52*Math.sqrt(.002/Math.max(1e-8,rate))));
    holder.style.setProperty('--va-intake',pace(q)+'s');
    holder.style.setProperty('--va-dump',pace(r?dump:.002)+'s');
    const den = r ? r.M/c.volume : c.initial/(.287*c.temp);
    const amount = Math.min(56,Math.round(4+52*den/(4+den)));
    if(Number(holder.dataset.grains)!==amount) {
      holder.dataset.grains=String(amount);
      holder.querySelectorAll('.va-mote').forEach((d,i)=>d.style.display=i<amount?'':'none');
    }
    const heat=Math.min(1,Math.max(0,((r?.T??c.temp)-280)/110));
    holder.style.setProperty('--va-warm',heat);
  }

  function manifold(s, next, line) {
    const route=circuit(s);
    const bays = layout.map((i,j)=>{
      const v = s.slots[i], top = j < 3;
      const active = s.guide && s.port===null && (s.pick ?? next) === i;
      const name = v ? parts[v.id] : s.guide ? parts[i] : "Empty";
      const flip = v && [0,1,5].includes(v.id);
      const options = flip ? btn((v.back?'←':'→')+' Flip','flip'+i,'va-rotate '+(v.back?'va-reverse':''),`aria-label="Flip ${name} in bay ${i+1}"`) : '';
      const valid = mounted(s,i);
      const signal = !v?'': !valid ? 'blocked' : route.fed[i]?'fed' : route.local(i)?'preview':'idle';
      const motion = valid ? cutaway(i,route.fed[i],route.local(i),route.fed[5],s.vent) : '';
      const label = `<div class="va-caption"><b>0${i+1}</b> ${name} ${options}</div>`;
      return `<div data-flow="${signal}" class="va-cell ${active?'va-focus':''} ${top?'':'va-lower'}" style="left:${19+(j%3)*31}%;top:${top?25:75}%">
        ${label}${btn(v ? svg(160,92,symbol(v.id,v.back,motion),name) : '+','slot'+i,'va-slot '+(v?'va-filled':''),`aria-label="${v?'Remove '+name+' from':'Fit module in'} bay 0${i+1}"`)}
      </div>`;
    }).join('');
    const hose = ([a,b],ghost=false) => {
      if (soundPair([a,b]) && a%2) [a,b]=[b,a];
      const [,x,y,k] = ports[a], [,u,v] = ports[b];
      const good=soundPair([a,b]);
      const d = good && a===6 ? 'M900 85H945Q962 85 962 102V136Q962 154 944 154H518Q500 154 500 172V195'
        : good ? `M${x} ${y}H${u}` : `M${x} ${y}Q${(x+u)/2} 170 ${u} ${v}`;
      const hue = good ? runspec[k][1] : '#ff417e';
      if (ghost) return `<path d="${d}" stroke="${hue}" stroke-width="3" stroke-dasharray="6 6" opacity=".45"/>`;
      const flowing=good && route.links[a/2];
      return `<path d="${d}" stroke="#050e17" stroke-width="13"/><path d="${d}" stroke="${hue}" opacity="${good ? .42 : .92}" stroke-width="9"/>
        <path d="${d}" stroke="${hue}" opacity=".7" stroke-width="1" transform="translate(0 -3)"/>
        ${flowing ? `<g data-line="${a}" class="va-stream ${k===3?'vent':'charge'}">${tracer(d,hue,7)}</g>` : ''}`;
    };
    const selected = s.port ?? line;
    const connectors = ports.map(([name,x,y,k],i)=>{
      const pair = s.links.find(p=>p.includes(i));
      const ready = s.guide && !pair && ((s.port===null && next===-1 && i===line) || (s.port!==null && i===(selected^1)));
      const hue = pair && !soundPair(pair) ? '#ff759b' : runspec[k][1];
      return btn(name,'port'+i,'va-pin '+(pair?'va-live ':'')+(ready?'va-ready ':'')+(s.port===i?'va-armed':''),
        `style="left:${x/10}%;top:${y/3.4}%;--hue:${hue}" aria-label="${portName(i)}" title="${portName(i)}${pair?' · click to detach':''}" ${!pair && !available(s,i)?'disabled':''}`);
    }).join('');
    return `<div class="va-legend">${runspec.map(([name,h])=>`<span style="--hue:${h}">${name}</span>`).join('')}
        <em>${s.test?'Test replay':'Flow preview'}</em></div>
      <div class="va-scroll ${s.test?'va-wide-view':''}"><div class="va-board" data-circuit>
      ${svg(1000,340,`<g fill="none">
        ${s.guide ? Array.from({length:8},(_,j)=>hose([j*2,j*2+1],true)).join('') : ''}
        ${mounted(s,2) ? '<path d="M500 195v30" stroke="#383f45" stroke-width="16"/><path d="M500 195v30" stroke="#b5bfc7" stroke-width="10"/>' : ''}
        ${s.links.map(p=>hose(p)).join('')}</g>`,'Pneumatic routing board')}
        ${bays}${connectors}</div></div>
        ${s.test ? btn('Zoom in','board-zoom','va-zoom','aria-pressed="false"') : ''}`;
  }
  // Store actual admitted mass and net change on the same scale. Their
  // vertical separation is cumulative outflow, including any relief flow.
  function chargeChart(test) {
    const rows=test.rows, initial=rows[0].M;
    const mass=rows.map(r=>r.M-initial);
    const lo=Math.min(0,...mass), hi=Math.max(.0001,rows.at(-1).Min,...mass);
    const y=v=> +(68-62*(v-lo)/(hi-lo)).toFixed(2);
    const points=values=>values.map((value,i)=>[4+264*i/(rows.length-1),y(value)].join(','));
    const inlet=points(rows.map(r=>r.Min)), stored=points(mass);
    return `<div class="va-curves"><span data-admitted></span><span data-held></span></div>
      ${svg(272,74,`<g fill="none">
        <path d="M4 ${y(0)}H268 M4 6V68M70 6V68M136 6V68M202 6V68M268 6V68" stroke="#233948"/>
        <polygon points="${inlet.concat(stored.slice().reverse()).join(' ')}" fill="#ff8974" opacity=".3"/>
        <polyline points="${stored.join(' ')}" stroke="#6ce8ca" stroke-width="2.5"/>
        <polyline points="${inlet.join(' ')}" stroke="#ffad58" stroke-width="1.8" stroke-dasharray="5 3"/>
        <path data-clock d="M4 1V73" stroke="#f4fbff" opacity=".85"/>
      </g>`,'Admitted air and net mass gain over ten seconds. The shaded gap measures mass lost to outflow.')}`;
  }
  function readings(c,test,r=test?.summary) {
    return [
      ['kPa', r?.P ?? c.initial,0,850,'#70c9ff'],
      ['K', r?.T ?? c.temp,200,460,'#ffb45f'],
      ['Δm · g', r ? 1000*(r.M-test.rows[0].M):0,0,c.flow*10000,'#63e0ba']
    ].map(([unit,value,min,max,color])=>({
      unit, value, color, angle:-115+230*Math.min(1,Math.max(0,(value-min)/(max-min)))
    }));
  }
  function gauges(c,test) {
    return `<div class="va-id">${test?'Tank · 10 / 10 s':'Tank · Initial state'}</div><div class="va-gauges">${readings(c,test).map(({unit,value,color,angle})=>
      `<div>${svg(100,64,`<g transform="translate(50 50)" stroke="#626870">
        ${Array.from({length:24},(_,i)=>`<path data-tick d="M0 -45v${i%23 && i%5 ? 5:9}" stroke-width="2" transform="rotate(${i*10-115})" stroke="${i*10-115<=angle?color:'#4a5159'}"/>`).join('')}
        <path data-hand d="M-2 4L0 -35 2 4Z" fill="${color}" stroke="${color}" transform="rotate(${angle})"/>
        <circle r="5" fill="#ddd"/></g>`,unit)}<strong>${fmt(value,1)}</strong> ${unit}</div>`
    ).join('')}</div>`;
  }
  function updateGauges(holder,c,test,row) {
    holder.querySelector('[data-states] .va-id').textContent='Tank · '+fmt(row.time,1)+' / 10 s';
    const dials=holder.querySelectorAll('.va-gauges>div');
    readings(c,test,row).forEach(({value,angle,color},i)=>{
      const dial=dials[i];
      dial.querySelector('strong').textContent=fmt(value,1);
      dial.querySelector('[data-hand]').setAttribute('transform','rotate('+angle+')');
      const limit=Math.floor((angle+115)/10);
      if(+dial.dataset.limit!==limit) {
        dial.dataset.limit=limit;
        dial.querySelectorAll('[data-tick]').forEach((tick,k)=>tick.setAttribute('stroke',k<=limit?color:'#4a5159'));
      }
    });
    holder.querySelector('[data-clock]').setAttribute('transform','translate('+(264*row.time/10)+' 0)');
    holder.querySelector('[data-admitted]').textContent='In '+fmt(row.Min*1000,1)+' g';
    holder.querySelector('[data-held]').textContent='Δm '+fmt((row.M-test.rows[0].M)*1000,1)+' g';
  }

  function assembly({ root, api, listen, signal }) {
    let playback = 0;
    const stop = () => {
      if(playback) cancelAnimationFrame(playback);
      playback=0;
      const btn=root.querySelector('[data-l="replay-test"]');
      if(btn) {
        const slider=root.querySelector('[data-charge]');
        btn.textContent=slider && +slider.value<+slider.max?'Play':'Replay';
      }
    };
    signal.addEventListener('abort',stop,{once:true});
    const frame = index => {
      const row = rig.test.rows[index], board=root.querySelector('[data-circuit]');
      const slider=root.querySelector('[data-charge]');
      slider.value=index;
      slider.setAttribute('aria-valuetext', fmt(row.time,1)+' seconds');
      updateGauges(root,config,rig.test,row);
      root.querySelector('[data-rate]').textContent=fmt(row.mi*1000,2)+' g/s in · '+fmt(row.mo*1000,2)+' g/s out';
      flowFrame(board,row,config);
    };
    function play() {
      if(playback) return stop();
      if(!rig.test) return;
      const slider=root.querySelector('[data-charge]');
      const last=rig.test.rows.length-1;
      const first=+slider.value>=last?0:+slider.value;
      const begin=performance.now();
      root.querySelector('[data-l="replay-test"]').textContent='Pause';
      frame(first);
      function tick(now) {
        if(signal.aborted || !rig.test || !slider.isConnected) return stop();
        const at=Math.min(last,first+Math.max(0,Math.floor((now-begin)/40)));
        if(+slider.value!==at) frame(at);
        if(at===last) return stop();
        playback=requestAnimationFrame(tick);
      }
      playback=requestAnimationFrame(tick);
    }
    const s = rig, history=[];
    const hasKit = () => ['installed', 'tested'].includes(api.kit?.status);
    if (hasKit()) {
      config = { ...Thermo.base, ...api.c, ...api.kit.c };
      s.slots = parts.map((_, id) => ({id, back:false}));
      s.links = Array.from({length:8},(_,i)=>[2*i,2*i+1]);
      s.pick = s.port = null;
      Object.assign(s,{flow:1,vent:false,diagnosed:true,test:chargeTest(config)});
      if (!verified(s.test)) api.invalidate?.();
    } else {
      config = { ...Thermo.base, ...api.c, ...config };
    }
    function edit(save=true) {
      if (save) {
        history.push({slots:s.slots.map(v=>v&&{...v}),links:s.links.slice(),flow:s.flow,vent:s.vent,diagnosed:s.diagnosed,c:{...config}});
        if (history.length>60) history.shift();
      }
      if (hasKit()) api.invalidate?.();
      s.test = s.port = s.pick = null;
    }
    root.innerHTML = `<div class="va-app">${metals}<div data-desk></div><div class="va-side"><div data-dials></div>${setup(config)}<section class="rigBridge"><strong>Storm Shelter</strong>
 <p>The compressor supplies air continuously. The tank accumulates mass and energy. Can you close the valve before cooling takes the pressure below 600 kPa?</p>
 <div>${btn('Reserve test →','reserve')}${btn('Mission data','recordStudy:7')}</div></section></div></div>`;
    const desk = root.querySelector('[data-desk]');
    function setEditor(open) {
      const toggle = root.querySelector('[data-l="edit-conditions"]');
      const summary = root.querySelector('.va-summary');
      toggle.setAttribute('aria-expanded',String(open));
      toggle.setAttribute('aria-label',open?'Finish editing test conditions':'Edit test conditions');
      toggle.textContent=open?'Done':'Edit';
      root.querySelector('#va-custom').hidden=!open;
      summary.hidden=open;
      if (!open) summary.innerHTML=conditionSummary(config);
    }
    function refreshEditor() {
      const open = !root.querySelector('#va-custom').hidden;
      root.querySelector('.va-options').outerHTML=setup(config, open);
    }
    const complete = () => s.flow===1 && !s.vent;
    const openPort = () => ports.findIndex((_,i)=>!s.links.some(pair=>pair.includes(i)));
    const wrong = () => s.links.find(pair=>!soundPair(pair));
    function diagnose() {
      if (s.vent && s.flow<1) return 'Underfill. Compare mass in and out below. Isolate the dump line and bring the compressor to rated flow.';
      if (s.vent) return 'Vent open. Close the dump line to retain the charge, then retest.';
      if (s.flow<1) return 'Low inlet mass. Set the compressor to rated flow and retest.';
      return 'Charge failed. High initial pressure or discharge temperature can limit flow. Check test conditions or restore Defaults.';
    }
    function draw(message = '', bad = false, animate=false) {
      stop();
      const next = layout.find(i=>s.slots[i]?.id!==i || s.slots[i].back) ?? -1;
      const line = openPort(), mismatch=wrong();
      const good = complete() && verified(s.test);
      const installed = good && api.kit?.status === 'installed';
      const step = installed ? 4 : good ? 3 : next !== -1 ? 0 : line !== -1 || mismatch ? 1 : 2;
      const focus = document.activeElement?.dataset.l;
      const scroll = desk.querySelector('.va-scroll')?.scrollLeft || 0;
      let hint;
      if (installed) hint = 'Installed in VE-01. Editing this module requires retesting and installation.';
      else if (good) hint = 'Flow verified. Install the circuit in VE–01 or test it on the stand.';
      else if (s.test) { hint=diagnose(); bad=true; }
      else if (s.port!==null) hint=portName(s.port)+' selected. '+(s.guide?'Connect to '+portName(s.port^1)+'.':'Choose a second port.')+' Select again to cancel.';
      else if (s.pick!==null) hint='Fit the '+parts[s.pick].toLowerCase()+(s.guide?' in bay 0'+(s.pick+1):' in the matching bay')+'.';
      else if (next>=0) {
        const item=s.slots[next];
        const taken=s.slots.findIndex(v=>v?.id===next);
        if (!s.guide) hint='Fit parts by function. Charge through the top row, then split the tank outlet between sampling and venting. Both valves point right.';
        else if (item?.id===next) hint='Flip the '+parts[next].toLowerCase()+' in bay 0'+(next+1)+' so the arrow points right.';
        else if (item || taken>=0) hint='Remove the misplaced part in bay 0'+((item?next:taken)+1)+' by selecting it.';
        else hint='Select the '+parts[next].toLowerCase()+', then bay 0'+(next+1)+'. '+(s.slots.some(Boolean) ? 'You can also connect lit ports.' : 'You can also drag it into place.');
      } else if (mismatch && s.guide) {
        hint='Crossed line. Tap '+ports[mismatch[0]][0]+' to detach it, then join '+pairName(mismatch[0]&~1)+'.'; bad=true;
      } else if (line!==-1) hint=s.guide ? 'Tap two ports to route a hose. Next pair · '+portName(line)+' → '+portName(line^1)+'.' :
        'Tap two ports per hose. Feed the tank from the check valve. Route the sample left and the dump right.';
      else hint=s.diagnosed ? 'Run the test again. Compare retained mass against the sealed charge at rated flow.' : 'Run the 10 s circuit test. Check for an unexpected loss of air.';
      const tray = order.map(i => {
        const bay = s.slots.findIndex(v => v?.id === i);
        const lit = s.guide && next === i && s.pick === null;
        const selected = s.pick === i;
        return btn(`<span class="va-id">${bay !== -1 ? '✓ Bay 0'+(bay+1) : selected ? 'Selected' : partRoles[i]}</span>` +
          svg(160, 92, symbol(i), parts[i]) + `<strong>${parts[i]}</strong>`,
          'part'+i, 'va-part ' + (selected ? 'va-picked' : lit ? 'va-lit' : ''),
          bay >= 0 ? 'disabled' : `draggable="true" aria-pressed="${selected}"`);
      }).join('');
      const r = s.test?.summary;
      const mass=v=>fmt(1000*v,2);
      const report = r ? `<div data-test class="${good?'va-success':'va-fault'}">
        <div class="va-id">${good?'Accepted':'Check charge'} &nbsp; / &nbsp; After 10 s · ${mass(config.flow*10)} g target</div>
        <div class="va-balance">Δm = ${mass(r.Min)} g in − ${mass(r.Mout)} g out = <b>${mass(r.M-s.test.rows[0].M)} g</b></div>
        <p>Work ${fmt(r.W)} kJ · Mass residual ${num(r.dm)} kg · Energy residual ${num(r.err)} J</p></div>`:'';
      const settings = s.diagnosed && step>=2 ? `<div class="va-trim">
        <div><span>Compressor · ${fmt(1000*config.flow*s.flow)} g/s</span>
          ${[.5,.75,1].map((v,i)=>btn(v*100+'%', ['half','trim','full'][i],'',`aria-pressed="${s.flow===v}"`)).join('')}</div>
        <div><span>Dump valve</span>${btn(s.vent?'Open · Close valve':'Closed · Open valve','vent',s.vent?'va-alert':'va-sealed',`aria-pressed="${s.vent}"`)}</div></div>` : '';
      root.querySelector('[data-dials]').innerHTML=`<div data-states>${gauges(config,s.test)}</div>
        ${r?`<div class="va-playback">${chargeChart(s.test)}<div>${btn('Replay','replay-test')}<input data-charge type="range" min="0" step="1" max="${s.test.rows.length-1}" value="${s.test.rows.length-1}" aria-label="Review tank charge"></div><output data-rate></output></div>`:''}`;
      desk.innerHTML = `<div class="va-row va-top"><div>
          ${good || installed ? `<div class="va-id">${api.kit?.serial ? escape(api.kit.serial) + ' · ' : ''}${installed ? 'Installed' : 'Tested'}</div>` : ''}
          <h2>Air system assembly</h2></div><div>${btn(s.guide ? 'Hide hints' : 'Hints', 'guide', '', `aria-pressed="${s.guide}" title="Toggle placement and routing hints"`)}${btn('Undo', 'undo','',history.length?'':'disabled')}${btn('Reset', 'reset')}</div>
        </div>
        <div class="va-steps">${['Fit parts','Route lines','Test','Install'].map((label,i)=>
          `<div ${i === step ? 'aria-current="step"' : ''} class="${i < step ? 'va-done' : ''}"><span>${i<step?'✓':'0'+(i+1)}</span>${label}</div>`).join('')}</div>
        <div class="va-command">
        <div class="va-note ${bad ? 'vl-fail' : ''}" role="status">${message || hint}</div>
        <div class="va-row va-bottom"><span class="va-id">${s.slots.filter(Boolean).length}/6 parts &nbsp; · &nbsp; ${s.links.length}/8 lines</span>
          ${installed ? btn('Browse missions →', 'go:missions', 'va-primary') :
             good ? btn('Install in VE-01 →', 'install', 'va-primary') :
             btn('Test circuit · 10 s', 'test', step === 2 ? 'va-primary' : '')}
        </div>
        </div>
        ${step===0 ? `<div class="va-tray">${tray}</div>` : ''}
        ${manifold(s,next,line)}
        ${settings}${report}
        <details><summary>Port map &amp; acceptance criteria</summary>
          <p>${runspec.map(([name,h],i)=>`<b style="color:${h}">${name}</b> &nbsp; ${pairName(i*4)} &nbsp; / &nbsp; ${pairName(i*4+2)}`).join('<br>')}</p>
          <p>The preview shows flow through individual parts. Connecting hoses extends the trace from the inlet. A broken path interrupts the supply. Tank dots show density. In a test, the gap between air admitted and net mass gain (Δm) measures air lost.</p>
          <p>Select a fitted part to remove it. Select an attached port to detach its hose. The filter has no modeled pressure loss. The check valve prevents reverse flow and the sensor stays off during the charge test.</p>
          <p>With the vent closed and the compressor at 100%, Δm = ∫ ṁᵢₙ dt when there is no relief flow. Temperature and pressure limits can reduce inflow. ΔU = Hᵢₙ − Hₒᵤₜ + Q.</p>
          <p>Acceptance requires sealed, rated operation, positive mass gain, mass residual below 10⁻⁸ kg and energy residual below 0.01 J in absolute value.</p>
        </details>`;
      if (s.test) {
        frame(s.test.rows.length-1);
        if(animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) play();
      } else flowFrame(desk.querySelector('[data-circuit]'),null,{...config,flow:s.flow*config.flow});
      const viewport=desk.querySelector('.va-scroll');
      viewport.scrollLeft=scroll;
      if (focus) desk.querySelector(`[data-l="${focus}"]`)?.focus({preventScroll:true});
      if (s.guide && viewport.scrollWidth>viewport.clientWidth) {
        const target=viewport.querySelector('.va-ready')||viewport.querySelector('.va-focus');
        if(target) viewport.scrollLeft=target.offsetLeft-viewport.clientWidth/2;
      }
    }
    function slot(i) {
      const id = s.pick;
      if (id === null && !s.slots[i]) return draw('Select a part from the tray first.', true);
      if (id !== null && s.guide && i !== id) return draw('The ' + parts[id].toLowerCase() + ' fits in bay 0' + (id+1) + '. Select that bay.', true);
      edit();
      s.slots[i] = id === null ? null : { id, back: id === 1 || id === 5 };
      disconnect(i);
      draw();
    }
    function disconnect(i) {
      s.links=s.links.filter(pair=>!pair.some(p=>portBay[p]===i));
    }
    listen('dragstart', e => {
      const act = e.target.closest('.va-part')?.dataset.l;
      if (!act) return;
      s.pick = +act.slice(4);
      e.dataTransfer.setData('text/plain', act);
    });
    listen('dragover', e => {
      if (e.target.closest('.va-slot')) e.preventDefault();
    });
    listen('drop', e => {
      const target = e.target.closest('.va-slot');
      if (target && s.pick !== null) {
        e.preventDefault();
        slot(+target.dataset.l.slice(4));
      }
    });
    listen('dragend', () => { if (s.pick !== null) draw(); });
    listen('input', e => {
      const t = e.target;
      if (t.hasAttribute('data-charge')) { stop(); frame(+t.value); return; }
      if (!t.dataset.c) return;
      edit();
      if (t.validity.valid) config[t.dataset.c] = t.valueAsNumber;
      draw(t.validity.valid ? 'Conditions changed. Test the circuit before installation.' : 'Enter a value within the permitted range.', !t.validity.valid);
    });
    draw();
    return act => {
      const invalid = root.querySelector('input:invalid');
      if (invalid && ['test','install','bench','edit-conditions'].includes(act)) {
        setEditor(true);
        return invalid.reportValidity();
      }
      if (act==='board-zoom') {
        const small = desk.querySelector('.va-scroll').classList.toggle('va-wide-view');
        const zoom = desk.querySelector('.va-zoom');
        zoom.setAttribute('aria-pressed',String(!small));
        zoom.textContent=small?'Zoom in':'Show all';
        return;
      }
      if (act==='replay-test') return play();
      if (act==='edit-conditions') return setEditor(root.querySelector('#va-custom').hidden);
      const i = +act.match(/\d+$/)?.[0];
      if (act.startsWith('part')) {
        s.port = null;
        s.pick = s.pick === i ? null : i;
        return draw();
      }
      if (act.startsWith('slot')) return slot(i);
      if (act.startsWith('flip')) {
        edit();
        s.slots[i].back = !s.slots[i].back;
        disconnect(i);
        return draw();
      }
      if (act.startsWith('port')) {
        const used=s.links.findIndex(pair=>pair.includes(i));
        if (used<0 && !available(s,i)) return;
        s.pick=null;
        if (used>=0) {
          if (s.port!==null) return draw('Port occupied. Select your starting port to cancel, then detach the occupied hose.',true);
          edit(); s.links.splice(used,1);
        } else if (s.port===null || s.port===i) s.port=s.port===i?null:i;
        else {
          const pair=[s.port,i];
          edit(); s.links.push(pair);
        }
        return draw();
      }
      if (act==='undo' && history.length) {
        const {c,...snapshot}=history.pop();
        edit(false);
        Object.assign(s,snapshot);
        config=c;
        refreshEditor();
        return draw();
      }
      if (['vent','half','trim','full'].includes(act)) {
        if (act!=='vent' && s.flow==={half:.5,trim:.75,full:1}[act]) return;
        edit();
        if (act==='vent') s.vent=!s.vent;
        else s.flow={half:.5,trim:.75,full:1}[act];
        return draw();
      }
      if (act === 'guide') {
        s.guide = !s.guide;
        s.port = s.pick = null;
        return draw();
      }
      if (act === 'reset') {
        edit();
        Object.assign(s, blankRig(), { guide: s.guide });
        return draw();
      }
      if (act === 'defaults') {
        edit();
        config = { ...Thermo.base };
        refreshEditor();
        root.querySelector('[data-l="defaults"]').focus({preventScroll:true});
        return draw();
      }
      if (act === 'test') {
        if (s.slots.includes(null)) return draw('Fill all six bays before testing.', true);
        if (s.slots.some((v, j) => v.id !== j))
          return draw('Incorrect sequence. Fit filter, compressor and check valve above sensor, tank and vent.', true);
        const back = s.slots.find(v => v.back);
        if (back) return draw('Reverse flow detected. Flip the ' + parts[back.id].toLowerCase() + ' to point right.', true);
        if (wrong()) return draw('Crossed line. Detach '+ports[wrong()[0]][0]+' and reconnect '+pairName(wrong()[0]&~1)+'.',true);
        if (openPort()>=0) return draw('Open connection. Join '+pairName(openPort())+' to continue.', true);
        s.port = null;
        s.diagnosed=true;
        s.test = chargeTest(config,s);
        if (!complete() || !verified(s.test)) return draw('', false, true);
        if (api.certify?.(config, s.test.summary) === false) {
          s.test = null;
          return draw('The ground test did not confirm this result. Restore defaults and test again.', true);
        }
        return draw('',false,true);
      }
      if (act === 'bench') return api.bench?.({ ...api.c, ...config });
      if (act === 'install' && complete() && verified(s.test)) {
        if (!api.install) return draw('Flow verified. Aircraft installation is available in the full simulator.');
        api.install();
        if (desk.isConnected) draw();
      }
    };
  }
  const quantities = {
    E: ['Electrical energy', 'kJ'],
    el: ['Auxiliary load', 'kW'],
    Out: ['Outgoing enthalpy', 'kJ'],
    fuelUsed: ['Fuel burned', 'kg'],
    P: ['Pressure', 'kPa'],
    T: ['Temperature', 'K'],
    M: ['Stored mass', 'kg'],
    W: ['Shaft work', 'kJ'],
    Q: ['Wall heat', 'kJ'],
    kw: ['Shaft power', 'kW'],
    hot: ['Discharge', 'K'],
    U: ['Internal energy', 'kJ'],
    H: ['Incoming enthalpy', 'kJ'],
    S: ['Entropy generated', 'J/K'],
    mi: ['Inflow', 'kg/s'],
    mo: ['Outflow', 'kg/s'],
    payload: ['Payload', 'K'],
    sampleTime: ['Sampling', 's'],
    chargeTime: ['Charging', 's'],
    peakT: ['Peak temperature', 'K'],
    thrust: ['Thrust', 'N'],
    fuelRate: ['Fuel rate', 'kg/s'],
    err: ['Energy residual', 'J'],
    dm: ['Mass residual', 'kg'],
  };
  function rail(title, names, idx) {
    return `<aside>${kicker(title)}${names.map((name, i) => btn('<span>' + String(i + 1).padStart(2, '0') + '</span>' + escape(name), 'idx' + i, idx === i ? 'vl-active' : '', `aria-pressed="${idx === i}"`)).join('')}</aside>`;
  }
  // A walkthrough shortcut overrides the suggested study for one entry.
  let requestedStudy;
  function missionContext(focus, kind, index) {
    if (!focus) return '';
    const related = focus[kind] === index;
    const name = escape(focus.name || focus.title || '');
    return `<div class="vl-context">
      <strong>${name}</strong><span class="vl-mono">${related ? 'Related ' + kind : 'Independent lab'}</span>
      ${btn('Mission data →', 'recordStudy:'+(globalThis.ExamCases?.find(c=>c.name===focus.name)?.id||7))}</div>`;
  }
  function investigations({ root, api, listen }) {
    const { studies } = Evidence;
    const next = requestedStudy ?? api.focus?.study;
    requestedStudy = undefined;
    if (Number.isInteger(next) && studies[next]) studyIdx = next;
    let runs,
      key,
      series,
      chart,
      instant = 0,
      custom = false;
    function point(n) {
      instant = n;
      const vals = series.map((pts) => pts[Math.min(pts.length - 1, n)]);
      const x = chart.X(vals[0][0]);
      root.querySelector('[data-cursor]').innerHTML =
        `<path d="M${x} 26V240" stroke="#bdbfc1" stroke-dasharray="3 3"/>` +
        vals
          .map(
            ([t, v], i) =>
              `<circle cx="${chart.X(t)}" cy="${chart.Y(v)}" r="5" fill="${colors[i]}" stroke="#090a0b" stroke-width="2"/>`,
          )
          .join('');
      root.querySelector('[data-seek]').value = n;
      root.querySelector('[data-t]').textContent = fmt(vals[0][0]) + ' s';
      vals.forEach(
        ([, v], i) =>
          (root.querySelector('[data-v="' + i + '"]').textContent = num(v) + ' ' + quantities[key][1]),
      );
    }
    function plot() {
      series = runs.map((r) => r.rows.map((d) => [d.time, d[key]]));
      chart = graph(series, 'Time · s', quantities[key].join(' · '), { cursor: true });
      root.querySelector('[data-chart]').innerHTML = chart.html;
      point(instant);
    }
    function draw(reset = true) {
      const st = studies[studyIdx];
      if (reset) {
        runs = st.runs;
        custom = false;
        key = { eta: 'W', ua: 'T', alt: 'thrust', cooling: 'payload' }[st.key] || 'P';
      }
      const label = (v) => num(v) + ' ' + escape(st.unit);
      const columns = [
        'P',
        'T',
        'M',
        'peakT',
        'W',
        'Q',
        'chargeTime',
        ...(st.key === 'alt' ? ['thrust', 'fuelRate'] : []),
        ...(st.key === 'cooling' ? ['payload', 'sampleTime'] : []),
      ];
      const choices = Object.keys(quantities).filter((k) => Number.isFinite(runs[0].rows[0][k]));
      const f = fields[st.key];
      const sorted = [...runs].sort((a, b) => a.value - b.value),
        low = sorted[0],
        high = sorted.at(-1);
      const delta = high.summary.P - low.summary.P;
      const comparison = custom
        ? `<p>From ${label(low.value)} to ${label(high.value)}, final pressure changed by ${fmt(delta)} kPa and shaft work changed by ${fmt(high.summary.W - low.summary.W)} kJ. Check the inflow trace for any regulator cutback.</p>`
        : '';

      instant = runs[0].rows.length - 1;
      root.innerHTML = `${missionContext(api.focus, 'study', studyIdx)}<div class="vl-layout">${rail(
        'Controlled studies',
        studies.map((s) => s.title),
        studyIdx,
      )}<div class="vl-panel">
        <div class="vl-row"><div><h2>${escape(st.title)}</h2></div>
        <select aria-label="History quantity" data-measure>${choices.map((k) => `<option value="${k}" ${k === key ? 'selected' : ''}>${quantities[k].join(' · ')}</option>`).join('')}</select></div><p>${escape(st.description)}</p>
        <div class="vl-legend">${runs.map((r, i) => `<span>${swatch(i)}${label(r.value)} <b data-v="${i}"></b></span>`).join('')}</div>
        <div data-chart></div><div class="vl-seek">${kicker(custom ? 'Browser sweep' : runs[0].bench ? 'Test stand' : 'Cruise')}<input type="range" min="0" max="${instant}" step="1" aria-label="Inspect a time" data-seek><output data-t></output></div>
        <div class="vl-row">${kicker('Final readings')}${btn('Export CSV ↓', 'csv')}</div>
        ${runs[0].bench && ['tested', 'installed'].includes(api.kit?.status) ? '<p>Choosing “Set up” replaces your current assembly settings. Repeat the flow test to verify your new configuration.</p>' : ''}
        ${table(
          ['Input', ...columns.map((k) => quantities[k].join('<br>')), ...(runs[0].bench ? ['Repeat'] : [])],
          runs.map((r, i) => [
            swatch(i) + label(r.value),
            ...columns.map((k) => fmt(r.summary[k], ['M', 'fuelRate'].includes(k) ? 5 : 2)),
            ...(r.bench ? [btn('Set up →', 'load' + i)] : []),
          ]),
        )}
        ${comparison}<div class="vl-note">${custom ? 'Original study · ' : ''}${escape(st.interpretation)}</div>
        ${
          f
            ? `<div class="vl-row vl-sweep">${kicker('Set three values · ' + escape(st.unit))}${runs
                .slice(0, 3)
                .map(
                  (r, i) =>
                    `<input aria-label="Condition ${i + 1}" data-val type="number" step="any" min="${f[2]}" max="${f[3]}" required title="${f[2]} – ${f[3]}" value="${r.value}">`,
                )
                .join('')}${btn('Run sweep', 'sweep', 'vl-main')}${btn('Restore', 'restore')}</div>`
            : ''
        }
        ${st.key==='flow'?linkedExperiment(api,7,([added])=>{
          if(runs.some(r=>+r.value<=0))return '';
          const times=runs.map(r=>fmt(added/(+r.value)/60,1)+' min at '+fmt(+r.value*1000,2)+' g/s');
          return `You admitted ${added} kg. At constant flow, t = Δm / ṁ gives ${times.join(', ')}. These are ideal times. The ground regulator limits pressure well below the shelter rating.`;
        }):''}
        <details><summary>Controlled inputs and solver settings</summary><p>Time step ${num(runs[0].dt)} s · ${runs[0].bench ? 'ground power' : 'speed ' + num(runs[0].speed) + ' m/s'} · fan ${fmt(runs[0].u.fan)} · sensor ${runs[0].u.sensor ? 'on' : 'off'}</p>
        ${table(
          ['Fixed parameter', 'Value', 'Unit'],
          Object.entries(fields)
            .filter(([k]) => k !== st.key && k !== 'alt')
            .map(([k, v]) => [v[0], num(runs[0].c[k]), v[1]]),
        )}</details>
        </div></div>`;
      plot();
    }
    listen('input', (e) => {
      if (e.target.hasAttribute('data-measure')) {
        key = e.target.value;
        plot();
      }
      if (e.target.hasAttribute('data-seek')) point(+e.target.value);
    });
    function inspectPoint(e) {
      if (!e.target.hasAttribute('data-plot')) return;
      if (e.type === 'pointerdown' && e.pointerType !== 'mouse') e.target.setPointerCapture(e.pointerId);
      const box = e.target.getBoundingClientRect();
      point(
        Math.max(
          0,
          Math.min(
            series[0].length - 1,
            Math.round(((e.clientX - box.left) / box.width) * (series[0].length - 1)),
          ),
        ),
      );
    }
    listen('pointerdown', inspectPoint);
    listen('pointermove', inspectPoint);
    draw();
    return (act) => {
      const st = studies[studyIdx];
      if (act.startsWith('idx')) {
        studyIdx = +act.slice(3);
        draw();
      }
      if (act.startsWith('load')) {
        config = { ...api.c, ...runs[+act.slice(4)].c };
        rig.test = null;
        api.invalidate?.();
        api.go('assembly');
      }
      if (act === 'restore') draw();
      if (act === 'sweep') {
        const inputs = Array.from(root.querySelectorAll('[data-val]'));
        if (inputs.some((t) => !t.reportValidity())) return;
        runs = inputs.map((t) => ({ ...simulate(st.runs[0], { [st.key]: +t.value }), value: +t.value }));
        custom = true;
        draw(false);
      }
      if (act === 'csv') {
        const cols = Object.keys(quantities).filter((k) => Number.isFinite(runs[0].rows[0][k]));
        csv(st.key, [
          [st.key + ' ' + st.unit, 'Time s', ...cols.map((k) => quantities[k].join(' '))],
          ...runs.flatMap((r) => r.rows.map((d) => [r.value, d.time, ...cols.map((k) => d[k])])),
        ]);
      }
    };
  }
  function validation({ root, api }) {
    let tests = [...Evidence.tests];
    function draw() {
      const passes = tests.filter((t) => t.pass).length;
      root.innerHTML = `<div class="vl-panel"><div class="vl-row"><div><h2>Conservation &amp; accuracy</h2></div>
        <div class="vl-actions">${btn('Export CSV ↓', 'export')}${btn('Compare browser to Python', 'parity', 'vl-main')}</div></div>
        ${MissionChecks.panel(api)}<p>Open a check to see what it measures. Compare one run from each study with the Python results.</p>
        <div class="vl-row">${tag(passes === tests.length, passes + ' / ' + tests.length + ' passed')}${kicker('Python checks' + (tests.length > Evidence.tests.length ? ' + browser replay' : ''))}</div>
        ${table(
          ['Check', 'Computed', 'Reference', 'Error', 'Tolerance', 'Unit', 'Result'],
          tests.map((t) => [
            `<details><summary>${escape(t.name)}</summary><p>${escape(t.description)}</p></details>`,
            ...[t.actual, t.expected, t.error, t.tolerance].map((v) =>
              Number.isFinite(v) ? fmt(v, 8) : escape(v),
            ),
            escape(t.unit),
            tag(t.pass),
          ]),
        )}
        <div class="vl-note">The tank has no moving boundary. Its compressor work arrives through inlet enthalpy. Adding shaft work to the tank balance a second time would inflate the stored energy.</div>
        </div>`;
    }
    draw();
    return (act) => {
      if (act === 'parity') {
        tests = Evidence.studies
          .map((st) => {
            const ref = st.runs[0],
              trial = simulate(ref);
            let error = 0,
              where = 'all sampled channels';
            const keys = ['P', 'T', 'M', 'W', 'Q', 'U', 'S', 'thrust', 'fuelRate', 'payload'];
            ref.rows.forEach((d, i) => {
              const r = trial.rows[i];
              for (const k of keys) {
                const delta =
                  r && Math.abs(r.time - d.time) < 1e-6
                    ? Math.abs(r[k] - d[k]) / Math.max(1, Math.abs(d[k]))
                    : Infinity;
                if (!Number.isFinite(delta) || delta > error) {
                  error = delta;
                  where = k + ' at ' + d.time + ' s';
                }
              }
            });
            const tolerance = 1e-6;
            return {
              name: 'Browser · ' + st.title,
              actual: error,
              expected: 0,
              error,
              tolerance,
              unit: 'scaled',
              pass: error <= tolerance,
              description:
                'Largest |JS − Python| / max(1, |Python|) across P, T, m, work, heat, U, entropy generation, thrust, fuel rate and payload temperature in displayed SI units. Peak at ' +
                where +
                '. Both solvers use the same equations. This checks implementation agreement.',
            };
          })
          .concat(Evidence.tests);
        draw();
      }
      if (act === 'export') {
        const keys = ['name', 'actual', 'expected', 'error', 'tolerance', 'unit', 'pass', 'description'];
        csv('verification', [keys, ...tests.map((t) => keys.map((k) => t[k]))]);
      }
    };
  }
  // Supplemental course experiments. cp, cv and R are in kJ/(kg K).
  const R = 0.287,
    cv = 0.718,
    cp = 1.005,
    k = cp / cv;
  const span = (a, b, fn) => Array.from({ length: 65 }, (_, i) => fn(a + ((b - a) * i) / 64));
  function airPath(states, exponents) {
    const pts = [];
    for (let i = 0; i < exponents.length; i++) {
      const [p, v] = states[i],
        [p2, v2] = states[(i + 1) % states.length];
      if (v === v2 || exponents[i] === null) pts.push([v, p], [v2, p2]);
      else pts.push(...span(v, v2, (x) => [x, p * (v / x) ** exponents[i]]));
    }
    const nodes = states.map(([p, v], i) => [v, p, i + 1]);
    return (
      graph([pts], 'Specific volume · m³/kg', 'Pressure · kPa', { nodes }).html +
      table(
        ['State', 'P · kPa', 'v · m³/kg', 'T · K'],
        states.map(([p, v], i) => [i + 1, fmt(p), num(v), fmt((p * v) / R)]),
      )
    );
  }
  function phPath(states) {
    const nodes = states.map(([name, p, h], i) => [h, p, i + 1]);
    return (
      graph([[...nodes, nodes[0]]], 'Enthalpy · kJ/kg', 'Pressure · kPa', { nodes }).html +
      table(
        ['State', 'P · kPa', 'h · kJ/kg'],
        states.map(([name, p, h], i) => [i + 1 + ' · ' + name, fmt(p), fmt(h)]),
      )
    );
  }
  const stations = [
    {
      name: 'Piston cylinder',
      title: 'Polytropic compression',
      goal: 'Reach 600 kPa or more while keeping the charge below 390 K.',
      inputs: [
        ['Polytropic index n', 1, 1.6, 0.01, 1.35],
        ['Volume ratio', 1.1, 10, 0.1, 3],
      ],
      model(n, r) {
        const p = 100 * r ** n,
          v = (R * 300) / 100,
          t = 300 * r ** (n - 1);
        const w = n === 1 ? -300 * R * Math.log(r) : ((p * v) / r - 100 * v) / (1 - n),
          q = cv * (t - 300) + w;
        const x = 40 + 500 / r;
        const piston = svg(
          790,
          112,
          `<defs><pattern id="vl-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 0V7" stroke="#8c9195" stroke-width="2"/></pattern></defs>
          <g transform="translate(70 8)" fill="none" stroke="#dbddde">
          <path d="M550 18H40V78H550V85H33V11H550Z" fill="url(#vl-hatch)"/>
          <path d="M38 48H631" stroke="#616569" stroke-dasharray="10 3 2 3"/>
          <path d="M540 14V87" stroke-dasharray="4 4" stroke="#929597"/>
          <rect x="41" y="19" width="${x - 41}" height="58" stroke="none" fill="#fff" fill-opacity="${0.1 + Math.min(0.36, (t - 300) / 1100)}"/>
          <path d="M${x} 41H603L607 45V51L603 55H${x}Z" fill="#343639"/>
          <rect x="${x}" y="19" width="19" height="58" fill="#e2e4e6"/>
          <path d="M${x + 4} 20v56M${x + 8} 20v56" stroke="#25282b" stroke-width="2"/>
          <path d="M609 22H563M572 14L563 22 572 30" stroke-width="2"/>
          <path d="M40 92H540M40 86V98M540 86V98M${x} 86V98"/>
          ${Array.from({length: 49}, (_, i) => `<path d="M${50 + i * 10} 92v${i % 5 === 4 ? 6 : 3}" stroke="#86898c"/>`).join('')}</g>`,
          'Piston position proportional to final gas volume',
        );
        return [
          p >= 600 && t < 390,
          [
            ['Final P', fmt(p), 'kPa'],
            ['Final T', fmt(t), 'K'],
            ['Work by air', fmt(w), 'kJ'],
            ['Heat in', fmt(q), 'kJ'],
          ],
          piston +
            airPath(
              [
                [100, v],
                [p, v / r],
              ],
              [n],
            ),
          'PVⁿ = constant · W = ∫P dV · Q = m cᵥ ΔT + W',
          'One kilogram of ideal air moves quasi-statically. At n = 1 the temperature stays constant and W = −mRT ln r. Raise n toward 1.400 to approach reversible adiabatic compression.',
        ];
      },
    },
    {
      name: 'Spring & stops',
      title: 'Two-stage expansion',
      goal: 'Reach the stops and raise pressure to 240–260 kPa.',
      inputs: [
        ['Final temperature · K', 300, 1100, 5, 600],
        ['Spring slope · kPa/m³', 0, 300, 5, 100],
        ['Stop volume · m³', 1, 1.6, 0.01, 1.2],
      ],
      model(t, a, stop) {
        const v0 = (R * 300) / 100,
          b = 100 - a * v0;
        const vs = a === 0 ? (R * t) / 100 : (Math.sqrt(b * b + 4 * a * R * t) - b) / (2 * a);
        const v = Math.min(vs, stop),
          pf = (R * t) / v,
          ps = 100 + a * (v - v0),
          w = ((ps + 100) * (v - v0)) / 2;
        const path = [
          [100, v0],
          [ps, v],
        ];
        if (vs > stop) path.push([pf, v]);
        return [
          vs >= stop && pf >= 240 && pf <= 260,
          [
            ['Final P', fmt(pf), 'kPa'],
            ['Work out', fmt(w), 'kJ'],
            ['Heat in', fmt(cv * (t - 300) + w), 'kJ'],
            ['Stop', vs >= stop ? 'Engaged' : 'Clear'],
          ],
          airPath(path, vs > stop ? [null, null] : [null]),
          'P = 100 + a(V − V₁) · W = ½(P₁ + Pₛ)(V − V₁)',
          'One kilogram of ideal air heats against a linear spring. Before contact the gas pressure balances the load. After contact, fixed volume forces the remaining heat entirely into internal energy. Zero slope gives a constant-pressure first stage.',
        ];
      },
    },
    {
      name: 'Gas cycles',
      title: 'Air-standard comparison',
      goal: 'Exceed 48% thermal efficiency and deliver at least 350 kJ/kg.',
      inputs: [
        ['Cycle', ['Otto', 'Diesel', 'Stirling'], 0],
        ['Compression ratio', 5, 18, 0.5, 7],
        ['Peak temperature · K', 1200, 1900, 10, 1400],
      ],
      model(cycle, r, t) {
        const v = (R * 300) / 100,
          a = v / r,
          ts = 300 * r ** (k - 1),
          p = 100 * r ** k;
        let states, exps, qin, qout;
        if (cycle === 2) {
          states = [
            [100, v],
            [100 * r, a],
            [(R * t) / a, a],
            [(R * t) / v, v],
          ];
          exps = [1, null, 1, null];
          qin = R * t * Math.log(r);
          qout = R * 300 * Math.log(r);
        } else {
          const c = cycle ? t / ts : 1,
            te = t * (c / r) ** (k - 1);
          states = [
            [100, v],
            [p, a],
            [(R * t) / (a * c), a * c],
            [(R * te) / v, v],
          ];
          exps = [k, cycle ? 0 : null, k, null];
          qin = (cycle ? cp : cv) * (t - ts);
          qout = cv * (te - 300);
        }
        const w = qin - qout,
          eta = w / qin;
        return [
          eta > 0.48 && w >= 350,
          [
            ['Heat input', fmt(qin), 'kJ/kg'],
            ['Net work', fmt(w), 'kJ/kg'],
            ['Efficiency', fmt(eta * 100), '%'],
            ['Carnot', fmt(100 * (1 - 300 / t)), '%'],
          ],
          airPath(states, exps),
          'η = 1 − qₒᵤₜ / qᵢₙ · ηCarnot = 1 − Tₗ / Tₕ',
          [
            'Otto adds heat at constant volume. Compression and expansion are isentropic.',
            'Diesel adds heat at constant pressure. The cutoff ratio equals T₃/T₂.',
            'Stirling uses isothermal compression and expansion. Perfect internal regeneration supplies the constant-volume heating, giving the Carnot limit.',
          ][cycle] + ' Ideal air with constant specific heats.',
        ];
      },
    },
    {
      name: 'Brayton',
      title: 'Recuperated gas turbine',
      goal: 'Generate 280 kJ/kg or more at over 40% efficiency.',
      inputs: [
        ['Pressure ratio', 2, 20, 0.5, 8],
        ['Recuperator effectiveness', 0, 1, 0.01, 0.25],
        ['Turbine efficiency', 0.75, 1, 0.01, 0.88],
      ],
      model(r, e, et) {
        const a = r ** (R / cp),
          t2 = 300 * (1 + (a - 1) / 0.85),
          t3 = 1400,
          t4 = t3 * (1 - et * (1 - 1 / a));
        const regen = e * Math.max(0, t4 - t2),
          q = cp * (t3 - t2 - regen),
          w = cp * (t3 - t4 - t2 + 300),
          eta = w / q;
        const states = [
          [100, 300],
          [100 * r, t2],
          [100 * r, t3],
          [100, t4],
        ];
        const s = states.map(([p, t]) => [cp * Math.log(t / 300) - R * Math.log(p / 100), t]);
        const pts = [
          s[0],
          s[1],
          ...span(t2, t3, (t) => [cp * Math.log(t / 300) - R * Math.log(r), t]),
          s[3],
          ...span(t4, 300, (t) => [cp * Math.log(t / 300), t]),
        ];
        return [
          w >= 280 && eta > 0.4,
          [
            ['Net work', fmt(w), 'kJ/kg'],
            ['Recuperated', fmt(cp * regen), 'kJ/kg'],
            ['Heat input', fmt(q), 'kJ/kg'],
            ['Efficiency', fmt(eta * 100), '%'],
          ],
          graph([pts], 'Entropy change · kJ/(kg K)', 'Temperature · K', {
            nodes: s.map((p, i) => [...p, i + 1]),
          }).html +
            table(
              ['State', 'P · kPa', 'T · K'],
              states.map(([p, t], i) => [i + 1, p, fmt(t)]),
            ),
          'ΔTᵣ = ε max(T₄ − T₂, 0) · qᵢₙ = cₚ(T₃ − T₂ − ΔTᵣ)',
          'Ideal air with a compressor efficiency of 0.85 and no pressure loss. The recuperator preheats the air to ' +
            fmt(t2 + regen) +
            ' K. Hot exhaust can reduce external heating but leaves net work unchanged. Straight compression and expansion lines connect end states.',
        ];
      },
    },
    {
      name: 'Intercooling',
      title: 'Two-stage air supply',
      goal: 'Compress air from 100 to 900 kPa with less than 275 kJ/kg and discharge below 460 K.',
      inputs: [
        ['Interstage pressure · kPa', 120, 800, 5, 550],
        ['Intercooler effectiveness', 0, 1, 0.01, 0.55],
        ['Stage efficiency', 0.7, 1, 0.01, 0.85],
      ],
      model(p, e, eta) {
        const factor = (r) => 1 + (r ** (R / cp) - 1) / eta,
          t2 = 300 * factor(p / 100),
          t3 = t2 - e * (t2 - 300),
          t4 = t3 * factor(900 / p);
        const w = cp * (t2 - 300 + t4 - t3),
          single = cp * 300 * (factor(9) - 1),
          q = cp * (t2 - t3);
        const states = [
          [100, 300],
          [p, t2],
          [p, t3],
          [900, t4],
        ];
        const curve = span(100, 900, (x) => {
          const u = 300 * factor(x / 100),
            v = u - e * (u - 300);
          return [x, cp * (u - 300 + v * (factor(900 / x) - 1))];
        });
        return [
          w < 275 && t4 < 460,
          [
            ['Work in', fmt(w), 'kJ/kg'],
            ['Heat removed', fmt(q), 'kJ/kg'],
            ['Single stage', fmt(single), 'kJ/kg'],
            ['Discharge', fmt(t4), 'K'],
          ],
          graph([curve], 'Interstage pressure · kPa', 'Total work · kJ/kg', { nodes: [[p, w, '×']] }).html +
            table(
              ['State', 'P · kPa', 'T · K'],
              states.map(([x, t], i) => [i + 1, x, fmt(t)]),
            ),
          'T₃ = T₂ − ε(T₂ − 300) · w = cₚ(T₂ − T₁ + T₄ − T₃)',
          'The cooler rejects heat to a 300 K reservoir without pressure loss. With perfect intercooling and matched efficiencies, equal pressure ratios minimize compression work. The cross marks the selected pressure.',
        ];
      },
    },
    {
      name: 'Steam power',
      title: 'Rankine ground power',
      goal: 'Deliver at least 550 kJ/kg with an exhaust quality above 0.82.',
      inputs: [
        ['Boiler · kPa', [1000, 2000, 3000], 1],
        ['Condenser · kPa', [5, 10, 20], 1],
        ['Turbine efficiency', 0.8, 1, 0.01, 0.88],
      ],
      model(a, b, eta) {
        const high = [1000, 2000, 3000][a],
          low = [5, 10, 20][b];
        const [h3, s3] = [
          [2778.08, 6.5864],
          [2799.51, 6.3408],
          [2804.14, 6.1869],
        ][a];
        const [vf, hf, hfg, sf, sfg] = [
          [0.001005, 137.79, 2423.66, 0.4763, 7.9187],
          [0.00101, 191.81, 2392.82, 0.6492, 7.501],
          [0.001017, 251.38, 2358.33, 0.8319, 7.0766],
        ][b];
        const wp = vf * (high - low),
          h2 = hf + wp,
          h4s = hf + (hfg * (s3 - sf)) / sfg,
          wt = eta * (h3 - h4s),
          h4 = h3 - wt,
          x = (h4 - hf) / hfg,
          w = wt - wp;
        return [
          w >= 550 && x > 0.82,
          [
            ['Pump input', fmt(wp), 'kJ/kg'],
            ['Exhaust quality', fmt(x, 4)],
            ['Net work', fmt(w), 'kJ/kg'],
            ['Efficiency', fmt((100 * w) / (h3 - h2)), '%'],
          ],
          phPath([
            ['Pump inlet', low, hf],
            ['Boiler inlet', high, h2],
            ['Turbine inlet', high, h3],
            ['Condenser inlet', low, h4],
          ]),
          'w<sub>p</sub> = v<sub>f</sub> ΔP · x<sub>4s</sub> = (s₃ − s<sub>f</sub>) / s<sub>fg</sub> · h₄ = h₃ − η<sub>t</sub>(h₃ − h<sub>4s</sub>)',
          'Saturated vapor enters the turbine. Saturated liquid feeds the ideal pump. Lower condenser pressure can raise net work while leaving the exhaust wetter. Straight lines join states from course water Table B.1.2.',
        ];
      },
    },
    {
      name: 'Refrigeration',
      title: 'R-134a cold loop',
      goal: 'Supply at least 5 kW of cooling with under 1.35 kW of shaft power.',
      inputs: [
        ['Cooling demand · kW', 0.5, 8, 0.25, 3],
        ['Compressor efficiency', 0.55, 1, 0.01, 0.8],
      ],
      model(load, eta) {
        const h1 = 392.28,
          h2s = 420.25 + ((431.24 - 420.25) * (1.7319 - 1.7148)) / (1.7494 - 1.7148);
        const h2 = h1 + (h2s - h1) / eta,
          h3 = 249.1 + ((256.54 - 249.1) * (1000 - 887.6)) / (1017 - 887.6);
        const m = load / (h1 - h3),
          w = m * (h2 - h1),
          x = (h3 - 186.72) / 205.56;
        return [
          load >= 5 && w < 1.35,
          [
            ['Mass rate', fmt(m, 4), 'kg/s'],
            ['Power', fmt(w), 'kW'],
            ['Cooling COP', fmt(load / w)],
            ['Heating COP', fmt(1 + load / w)],
          ],
          phPath([
            ['Suction', 201.7, h1],
            ['Discharge', 1000, h2],
            ['Condenser exit', 1000, h3],
            ['Valve exit', 201.7, h3],
          ]),
          'h₄ = h₃ · COP = (h₁ − h₄) / (h₂ − h₁) · Q̇ₕ = ' + fmt(load + w) + ' kW',
          'Vapor enters at saturation at −10 °C. At 1 MPa, interpolate h₂ₛ at s₁ between 40 and 50 °C and interpolate saturated liquid h₃ between 887.6 and 1017 kPa. Throttling gives x₄ = ' +
            fmt(x, 4) +
            '. Straight lines join states from Tables B.5.1 and B.5.2.',
        ];
      },
    },
    {
      name: 'Air mixing',
      title: 'Adiabatic mixing chamber',
      goal: 'Deliver 320–340 K air while destroying less than 10 kW of exergy.',
      inputs: [
        ['Hot flow fraction', 0, 1, 0.01, 0.5],
        ['Hot inlet · K', 350, 650, 5, 480],
        ['Cold inlet · K', 250, 315, 5, 280],
      ],
      model(x, h, c) {
        const mix = (f) => f * h + (1 - f) * c,
          temp = mix(x);
        const entropy = (f) => cp * (f * Math.log(mix(f) / h) + (1 - f) * Math.log(mix(f) / c));
        const destroyed = 300 * entropy(x);
        return [
          temp >= 320 && temp <= 340 && destroyed < 10,
          [
            ['Outlet', fmt(temp), 'K'],
            ['Entropy produced', fmt(1000 * entropy(x)), 'W/K'],
            ['Lost work', fmt(destroyed), 'kW'],
            ['Outlet flow', 1, 'kg/s'],
          ],
          graph(
            [span(0, 1, (f) => [f, 300 * entropy(f)])],
            'Hot stream mass fraction',
            'Exergy destruction · kW',
            { nodes: [[x, destroyed, '×']] },
          ).html +
            table(
              ['Stream', 'Flow · kg/s', 'T · K', 'Enthalpy flow · kW'],
              [
                ['Hot', fmt(x), h, fmt(x * cp * h)],
                ['Cold', fmt(1 - x), c, fmt((1 - x) * cp * c)],
                ['Mixed', 1, fmt(temp), fmt(cp * temp)],
              ],
            ),
          'T₃ = xT₁ + (1 − x)T₂ · Ė<sub>D</sub> = T₀ Ṡ<sub>gen</sub>',
          'Two ideal-air streams at equal pressure mix without heat loss or work. Total flow is 1 kg/s. Sum the entropy flows relative to both inlets using cₚ ln(T₃/Tᵢ). Mixing conserves enthalpy but destroys work potential at a 300 K reference temperature.',
        ];
      },
    },
    {
      name: 'Vacuum fill',
      title: 'Insulated receiver',
      goal: 'Reach 390–410 kPa with a final temperature under 420 K.',
      inputs: [
        ['Supply temperature · K', 260, 340, 5, 305],
        ['Duration · s', 1, 180, 1, 70],
        ['Initial pressure · kPa', 0, 200, 5, 0],
      ],
      model(tin, time, p0) {
        const v = 0.1,
          m0 = (p0 * v) / (R * 300),
          step = 0.004,
          rate = (R * k * tin * step) / v,
          limit = (500 - p0) / rate;
        const duration = Math.min(limit, time),
          m = m0 + step * duration,
          p = p0 + duration * rate,
          t = (p * v) / (R * m);
        const line = span(0, 180, (u) => [u, Math.min(500, p0 + u * rate)]);
        return [
          p >= 390 && p <= 410 && t < 420,
          [
            ['Pressure', fmt(p), 'kPa'],
            ['Final T', fmt(t), 'K'],
            ['Final mass', fmt(m, 4), 'kg'],
            ['Charge time', fmt(duration), 's'],
          ],
          graph([line], 'Time · s', 'Tank pressure · kPa', { nodes: [[time, p, '×']] }).html,
          'm₂ cᵥ T₂ = m₁ cᵥ T₁ + mᵢₙ cₚ Tᵢₙ · T₂ = kTᵢₙ for vacuum',
          'A regulated 500 kPa line admits 0.004 kg/s into an insulated 0.1 m³ tank until pressures match. Any initial gas starts at 300 K. Vacuum has zero mass and no defined temperature. The filling gas carries flow work, so the final gas can be hotter than the supply.',
        ];
      },
    },
    {
      name: 'Air cooling',
      title: 'Reversed Brayton cycle',
      goal: 'Supply over 35 kJ/kg of refrigeration with a COP above 0.50.',
      inputs: [
        ['Pressure ratio', 4, 12, 0.1, 5],
        ['Compressor efficiency', 0.7, 1, 0.01, 0.82],
        ['Expander efficiency', 0.75, 1, 0.01, 0.84],
      ],
      model(r, ec, et) {
        const factor = r ** (R / cp),
          t1 = 250,
          t2 = t1 * (1 + (factor - 1) / ec),
          t3 = 310,
          t4 = t3 * (1 - et * (1 - 1 / factor));
        const w = cp * (t2 - t1 - (t3 - t4)),
          q = cp * (t1 - t4),
          cop = q / w;
        const states = [
          [100, t1],
          [100 * r, t2],
          [100 * r, t3],
          [100, t4],
        ];
        const s = states.map(([p, t]) => [cp * Math.log(t / t1) - R * Math.log(p / 100), t]);
        const points = [
          s[0],
          s[1],
          ...span(t2, t3, (t) => [cp * Math.log(t / t1) - R * Math.log(r), t]),
          s[3],
          ...span(t4, t1, (t) => [cp * Math.log(t / t1), t]),
        ];
        return [
          q > 35 && cop > 0.5,
          [
            ['Cooling', fmt(q), 'kJ/kg'],
            ['Work input', fmt(w), 'kJ/kg'],
            ['COP', fmt(cop)],
            ['Carnot COP', fmt(t1 / (t3 - t1))],
          ],
          graph([points], 'Entropy change · kJ/(kg K)', 'Temperature · K', {
            nodes: s.map((p, i) => [...p, i + 1]),
          }).html +
            table(
              ['State', 'P · kPa', 'T · K'],
              states.map(([p, t], i) => [i + 1, fmt(p), fmt(t)]),
            ),
          'COP = (T₁ − T₄) / [(T₂ − T₁) − (T₃ − T₄)]',
          'Air absorbs heat from a 250 K reservoir and rejects it to a 310 K sink. Assume zero approach temperatures at both exchanger exits, no pressure losses and full recovery of expander work. Straight lines connect the end states of compression and expansion.',
        ];
      },
    },
  ];
  // Preserve each station's last test while the player compares different machines.
  const stationValues = new Map();
  const solvedStations = new Set();
  // Carry a measured boundary condition into a second model only when its
  // units and meaning agree. These extensions never overwrite the recording.
  function linkedExperiment(api,id,fn){
    const t=api.recent?.find(r=>r.id===id&&r.complete&&r.setup?.length&&r.setup.every(Number.isFinite));
    if(!t)return "";
    const name=globalThis.ExamCases?.find(c=>c.id===id)?.name;
    if(!name)return "";
    const note=fn(t.setup,t.values);
    if(!note)return "";
    return `<div class="linkedExperiment"><div><strong>Using your last ${escape(name)} run</strong><p>${escape(note)}</p></div>${btn('Run data →','recordStudy:'+id)}</div>`;
  }
  function linkStation(api,i,inputs,metrics){
    if(i===0)return linkedExperiment(api,13,([p,v],old)=>{
      // MPa cm³ = J. Use the same cylinder endpoints for a second expansion.
      const n=inputs[0], a=1200/v;
      const w=Math.abs(n-1)<1e-10?p*v*Math.log(a):p*v*(a**(1-n)-1)/(1-n);
      return `Reverse the process for your engine. Expanding from ${v} to 1,200 cm³ at an initial ${p} MPa with this station’s n = ${n} predicts ${w.toFixed(1)} J per stroke. The original stroke produced ${old[3][1]} at n = 1.5.`;
    });
    if(i===5)return linkedExperiment(api,6,([,mass],old)=>{
      const net=parseFloat(metrics[2][1]);
      return `Feed this cycle your recorded ${mass} kg/s of steam. At ${net} kJ/kg net work the predicted output is ${(net*mass/1000).toFixed(2)} MW. The superheated mission cycle delivered ${old[3][1]}.`;
    });
    if(i===8)return linkedExperiment(api,7,([,T],old)=>{
      const p=+metrics[0][1],hot=+metrics[1][1];
      return `Apply your recorded ${T} K endpoint to the sealed receiver. From ${p} kPa and ${hot} K, P₂ = P₁T₂/T₁ predicts ${(p*T/hot).toFixed(2)} kPa. The shelter bottle ended at ${old[3][1]} under different starting conditions.`;
    });
    if(i===4)return linkedExperiment(api,10,([flow],old)=>{
      return `Passing the same ${flow} kg/s through this two-stage compressor at ${metrics[0][1]} kJ/kg would require ${(flow*parseFloat(metrics[0][1])).toFixed(1)} kW of shaft input. On the jet, the electrical supply also covers motor losses.`;
    });
    return "";
  }
  function facility({ root, listen, api }) {
    const next = api.focus?.station;
    if (Number.isInteger(next) && stations[next]) stationIdx = next;
    let done = false;
    function update(sound = true) {
      const station = stations[stationIdx];
      const inputs = [...root.querySelectorAll('[data-knob]')];
      inputs.forEach((t) => {
        if (t.nextElementSibling) t.nextElementSibling.textContent = t.value;
      });
      const values = inputs.map(t => +t.value);
      const [pass, metrics, diagram, equation, text] = station.model(...values);
      if (sound) {
        stationValues.set(stationIdx, values);
        if (pass) solvedStations.add(stationIdx);
      }
      for (const i of solvedStations) {
        const tab = root.querySelector('[data-l="idx'+i+'"]');
        tab.classList.add('vl-cleared');
        tab.querySelector('span').textContent = '✓';
        tab.setAttribute('aria-label', stations[i].name + ', completed');
      }
      const nextButton = root.querySelector('[data-l="next-station"]');
      nextButton.hidden = !pass || solvedStations.size === stations.length;
      if (pass && !done && sound) api.sound('pass');
      done = pass;
      const status = root.querySelector('[data-status]');
      const label = pass ? (solvedStations.size === stations.length ? 'All targets met' : 'Target met') : 'Tune inputs';
      if (status.textContent !== label) status.innerHTML = tag(pass, label);
      root.querySelector('[data-results]').innerHTML =
        stats(metrics) +
        diagram +
        '<div class="vl-note vl-formula">' +
        equation +
        '</div><p>' +
        text +
        '</p>'+linkStation(api,stationIdx,values,metrics);
    }
    function draw() {
      const s = stations[stationIdx];
      root.innerHTML = `${missionContext(api.focus, 'station', stationIdx)}<div class="vl-layout">${rail(
        'Ground research',
        stations.map((t) => t.name),
        stationIdx,
      )}<div class="vl-panel">
        <div class="vl-row"><div><h2>${s.title}</h2></div><div class="vl-actions">${btn('Reset', 'reset')}${btn('Next station →', 'next-station', 'vl-main', 'hidden')}</div></div>
        <div class="vl-row vl-mission"><span data-status role="status"></span><strong>${s.goal}</strong></div>
        <div class="vl-knobs">${s.inputs
          .map(
            ([name, a, b, step, v]) =>
              `<label>${name}${
                Array.isArray(a)
                  ? '<select data-knob>' +
                    a
                      .map(
                        (x, i) =>
                          '<option value="' + i + '" ' + (i === b ? 'selected' : '') + '>' + x + '</option>',
                      )
                      .join('') +
                    '</select>'
                  : `<input data-knob type="range" min="${a}" max="${b}" step="${step}" value="${v}"><output></output>`
              }</label>`,
          )
          .join('')}</div>
        <div data-results></div></div></div>`;
      const saved = stationValues.get(stationIdx);
      if (saved) root.querySelectorAll('[data-knob]').forEach((knob,i) => knob.value = saved[i]);
      update(false);
    }
    listen('input', (e) => {
      if (e.target.hasAttribute('data-knob')) update();
    });
    draw();
    return (act) => {
      if (act.startsWith('idx')) stationIdx = +act.slice(3);
      if (act === 'reset') stationValues.delete(stationIdx);
      if (act === 'next-station') {
        for (let step = 1; step < stations.length; step++) {
          const nextId = (stationIdx + step) % stations.length;
          if (!solvedStations.has(nextId)) { stationIdx = nextId; break; }
        }
      }
      draw();
      if (act === 'next-station') root.querySelector('[data-knob]')?.focus();
    };
  }
  function professor({ root, api, listen }) {
    const tested = api.kit?.status === 'tested';
    const steps = [
      ['assembly', 'Build the air supply', 'Fit six parts, route the lines and run a 10-second test.'],
      ...(tested ? [['install', 'Install the air supply', 'Mount the tested circuit on the aircraft.']] : []),
      ['bench', 'Fill the tank', 'Start the compressor, watch the pressure and open the vent.'],
      ['studies', 'Study a mission', 'Compare two recorded trials, then vary one control to predict its effect.'],
      ['investigations', 'Compare three settings', 'Change one input and compare the curves.'],
      ['analysis', 'Replay a run', 'Line up the traces to see where the readings diverge.'],
      ['validation', 'Check the model', 'Test the energy balance against the reference calculation.'],
      ['facility', 'Try another machine', 'Tune pistons, turbines and cooling systems to hit their targets.'],
      ['missions', 'Choose a mission', 'Build a new system and test it under load.'],
    ];
    const st = Evidence.studies[0],
      run = st.runs[1];
    root.innerHTML = `<div class="vl-tour"><div class="vl-panel"><h2>Fill the air tank</h2>
      <p>Drag the time slider to watch tank pressure and temperature rise during filling.</p>
      <div class="vl-paper">${metals}<div class="va-tour-path" data-circuit>${[4,0,1,2].map((i,idx)=>
        `<div>${svg(160,92,symbol(i,false,i===2?glassTank(true,false,false):cutaway(i,true,false,false,false)),parts[i])}
        <span>${parts[i]}</span>${idx<3?`<svg class="va-jumper va-stream charge" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 32 92">${tracer("M0 46H32",idx===0?gas.air:gas.hot,7)}</svg>`:''}</div>`).join('')}</div></div>
      <div class="vl-seek">${btn('Start', 'start-charge')}<input data-seek type="range" min="0" max="${run.rows.length - 1}" value="60" aria-label="Inspect reference charge"><output data-t></output>${btn('End', 'end-charge')}</div>
      <div class="vl-row">${btn('Run ground test →', 'reference', 'vl-main')}${btn('Compare runs', 'go:analysis')}</div>
      <div data-ledger></div>

      <details><summary>Assumptions and sign convention</summary><p>Ideal air, constant specific heats and uniform tank properties. Compressor storage, kinetic and potential energy changes are neglected in this ground experiment. Pressure is absolute. Work into the compressor and heat into the tank are positive. Shaft work is already included in the enthalpy delivered to the tank.</p></details>
      </div><div class="vl-panel"><div class="vl-route">${steps.map(([id, name, desc], i) => btn(`<span>0${i + 1}</span><div><strong>${name}</strong><small>${desc}</small></div>→`, id === 'install' ? 'install' : 'go:' + id)).join('')}</div></div></div>
      <div class="vl-panel vl-row">${kicker('Test conditions')}${Evidence.cases.map((c, i) => btn(escape(c.name) + ' →', 'case' + i, '', `title="${escape(c.description)}"`)).join('')}</div>`;
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="vl-panel vl-row" style="margin-top:14px">${kicker('Compare settings')}${Evidence.studies
        .slice(0, 5)
        .map((s, i) => btn(escape(s.title) + ' →', 'study' + i))
        .join('')}</div>`,
    );
    function update() {
      const d = run.rows[+root.querySelector('[data-seek]').value];
      flowFrame(root.querySelector('[data-circuit]'),d,run.c);
      root.querySelector('[data-t]').textContent = fmt(d.time) + ' s';
      root.querySelector('[data-ledger]').innerHTML =
        stats([
          ['Shaft power', fmt(d.kw, 3), 'kW'],
          ['Discharge', fmt(d.hot), 'K'],
          ['Pressure', fmt(d.P), 'kPa'],
          ['Tank T', fmt(d.T), 'K'],
        ]) +
        `<div class="vl-note vl-formula">m = m₀ + ∫ ṁᵢₙ dt = ${fmt(run.rows[0].M, 4)} + ${fmt(run.value * d.time, 4)} = ${fmt(d.M, 4)} kg<br>ΔU = Hᵢₙ + Q = ${fmt(d.H)} + (${fmt(d.Q)}) = ${fmt(d.U - run.rows[0].U)} kJ</div><p>Rigid receiver · ${run.c.volume} m³ · ${run.value} kg/s · η = ${run.c.eta} · no outflow<br>Mass residual ${num(d.dm)} kg &nbsp; / &nbsp; Energy residual ${num(d.err)} J</p>`;
    }
    listen('input', update);
    update();
    return (act) => {
      if (act === 'start-charge' || act === 'end-charge') {
        root.querySelector('[data-seek]').value = act === 'start-charge' ? 0 : run.rows.length-1;
        update();
        return;
      }
      if (act.startsWith('study')) {
        requestedStudy = +act.slice(5);
        api.go('investigations');
        return;
      }
      if (act === 'install') return api.install?.();
      if (act === 'reference') api.bench({ ...run.c });
      if (act.startsWith('case')) api.bench({ ...Thermo.base, ...Evidence.cases[+act.slice(4)].c });
    };
  }
  function mount(el, api, section) {
    const ctl = new AbortController();
    el.innerHTML = `<div class="vl"><div class="vl-inner"><nav aria-label="Laboratory sections">${Object.entries(
      pages,
    )
      .map(([id, name]) => btn(icon(id) + name, 'go:' + id, section === id ? 'vl-active' : '', section === id ? 'aria-current="page"' : ''))
      .join(
        '',
      )}${btn('Ground test →', 'go:bench', 'vl-link')}</nav><div class="vl-content"></div></div></div>`;
    const root = el.querySelector('.vl-content');
    const listen = (type, fn) => root.addEventListener(type, fn, { signal: ctl.signal });
    const fn = { assembly, investigations, validation, facility, professor }[section]({ root, api, listen, signal:ctl.signal });
    el.addEventListener(
      'click',
      (e) => {
        const t = e.target.closest('[data-l]');
        if (!t || t.disabled) return;
        const act = t.dataset.l;
        if(act==="reserve")return api.reserveMission();
        if(act.startsWith("recordStudy:"))return api.study(+act.split(":")[1]);
        if (act.startsWith('go:')) {
          api.go(act.slice(3));
          return;
        }
        const keepFocus = document.activeElement === t;
        fn(act);
        if (keepFocus && !t.isConnected && root.isConnected && document.activeElement === document.body) {
          const replacement = root.querySelector('[data-l="' + CSS.escape(act) + '"]:not(:disabled)');
          replacement?.focus({preventScroll:true});
        }
        api.sound(act === 'test' ? (root.querySelector('.vl-fail') ? 'fail' : 'pass') : 'click');
      },
      { signal: ctl.signal },
    );
    return () => ctl.abort();
  }
  globalThis.Laboratory = { mount };
})();
