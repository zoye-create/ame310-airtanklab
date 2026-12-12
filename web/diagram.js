// keep the openings at the same height so the pipes line up
const parts = [
    ['Compressor', 'Suction → discharge', 'Steady, adiabatic compressor. The outlet pressure follows receiver pressure during filling. Efficiency sets the work needed for the pressure rise.', 'Ẇ = ṁ cₚ (T₂ − T₁)'],
    ['Check valve', 'Forward flow →', 'Opens toward the receiver and prevents reverse flow when the compressor stops. The model neglects forward pressure loss.', 'ṁ ≥ 0'],
    ['Air receiver', 'Fill port → isolated service port', 'Rigid, well-mixed tank. Incoming enthalpy increases internal energy. Heat passes through the wall to the room.', 'dU/dt = ṁ h₂ + UA (Troom − T)'],
    ['Shutoff valve', 'Receiver → service line', 'Closed during a fill. It isolates the tool circuit so that receiver mass increases by the inlet flow alone.', 'ṁservice = 0'],
    ['Tool hose', 'Supply coupling → tool', 'Flexible service hose downstream of the closed shutoff valve. No tool consumption during a charging run.', 'dm/dt = ṁin']
];
const steel = '<linearGradient id="steel" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#647e94"/><stop offset=".22" stop-color="#c3d2da"/><stop offset=".42" stop-color="#607b91"/><stop offset="1" stop-color="#233849"/></linearGradient>';
const drawingStyles = '<defs>' + steel + '<linearGradient id="vessel" x2="0" y2="1"><stop stop-color="#8dacc2"/><stop offset=".17" stop-color="#d0dce3"/><stop offset=".45" stop-color="#6b879d"/><stop offset=".8" stop-color="#405971"/><stop offset="1" stop-color="#233447"/></linearGradient><pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#203449" stroke-width=".6"/></pattern></defs>';

function partDrawing(itemIndex) {
    const steel = 'fill="url(#steel)" stroke="#263949" stroke-width="2"';
    if (itemIndex === 0) {
        return '<path d="M8 71H116V85H8Z" ' + steel + '/>' + '<rect x="9" y="45" width="47" height="28" rx="7" fill="#476273"/>' +
            Array.from({ length: 7 },(_, settingName) => '<path d="M' + (15 + settingName * 5) + ' 47v23" stroke="#8ca6b7" stroke-width="2"/>').join('') +
            '<path d="M58 58L39 24l17-9 19 32 12-33 18 7-14 36z" ' + steel + '/>' + [0, 1, 2, 3].map(settingName => '<path d="M' +
            (37 + settingName * 3) + ' ' + (25 + settingName * 5) + 'l24-12 M' + (79 - settingName * 2) +
            ' ' + (19 + settingName * 5) + 'l27 8" stroke="#9eb1c0" stroke-width="3"/>').join('') + '<circle cx="76" cy="57" r="21" ' +
            steel + '/><g class="rotor"><circle cx="76" cy="57" r="14" fill="#243440" stroke="#96aebf"/><path d="M76 43v28m-14-14h28" stroke="#91a8b9" stroke-width="4"/></g><path d="M99 18h12v27h12" fill="none" stroke="#a6b8c4" stroke-width="6"/>';
    }
    if (itemIndex === 2) {
        return '<path d="M18 70v13h12l5-13m52 0 5 13h12V70" ' + steel + '/>' + '<rect x="2" y="18" width="116" height="54" rx="25" fill="url(#vessel)" stroke="#9db3c6"/><path d="M22 22q-12 26 0 46m78-46q12 25 0 46" stroke="#61788b" fill="none"/><path d="M61 19V9" stroke="#bdc9ce" stroke-width="4"/><circle cx="61" cy="8" r="9" fill="#dfebf0" stroke="#59738c" stroke-width="2"/><path d="M61 8l4-4" stroke="#1763a1" stroke-width="2"/><rect x="24" y="31" width="73" height="27" rx="12" fill="#12283c" stroke="#829aab"/>';
    }
    if (itemIndex === 4) {
        return '<path d="M0 45h24c20 0 20 35 7 35s-14-47 0-47 26 47 12 47-15-47 0-47 26 47 13 47-15-47 0-47 22 36 36 32l14-9" fill="none" stroke="#437fa4" stroke-width="6"/><path d="M97 53l14-7 5 8-14 8z" ' +
            steel + '/>';
    }
    if (itemIndex === 1) {
        return '<path d="M0 40h28l16-11h31l16 11h29v11H91L76 61H43L28 51H0Z" ' + steel + '/>' +
            '<path d="M47 35l21 10-21 11z" fill="#273e50"/><path d="M69 34v23" stroke="#243b4e" stroke-width="4"/>';
    }
    return '<path d="M0 40h30l30-12 30 12h30v11H90L60 63 30 51H0Z" ' + steel + '/>' +
        '<path d="M60 37V17" stroke="#a3b7c3" stroke-width="6"/><rect x="50" y="8" width="20" height="13" rx="5" fill="#558dd0"/>';
}

function icon(itemIndex) {
    return '<svg viewBox="-8 -13 140 102" aria-hidden="true">' + benchPart(itemIndex) + '</svg>'
}
const partPositions = [95, 285, 455, 675, 838];

function stationPart(itemIndex) {
    const x = partPositions[itemIndex], installed = placed.has(itemIndex), part = parts[itemIndex];
    let flip;
    if (itemIndex === 1 && !forward) {
        flip = 'translate(120 0) scale(-1 1)';
    } else {
        flip = '';
    }
    let drawing;
    if (installed) {
        drawing = '<g transform="' + flip + '">' + benchPart(itemIndex) + '</g>';
    } else {
        drawing = '<path d="M5 45h110" stroke="#6483a1" stroke-dasharray="3 6"/><text x="60" y="32" text-anchor="middle" fill="#b6c9dc" font-size="15">Port ' +
            (itemIndex + 1) + '</text>';
    }
    const tasks = ['Compress inlet air', 'Prevent backflow', 'Store air', 'Isolate outlet', 'Supply tool'];
    return '<g transform="translate(' + x + ' 67)" data-slot="' + itemIndex + '" tabindex="0" role="button" aria-label="Port ' +
        (itemIndex + 1) + ', ' + (installed ? part[0]: tasks[itemIndex]) + '"><rect class="socket ' +
        (installed ? 'installed': '') + '" x="-6" y="-7" width="133" height="100" rx="7"/>' + drawing +
        '<text x="60" y="112" text-anchor="middle" fill="#e6f4ff" font-size="14">' + (installed ? part[0]: tasks[itemIndex]) +
        '</text><text class="portuse" x="60" y="130" text-anchor="middle" fill="#a7c4dd" font-size="11">' +
        (installed ? portUse[itemIndex]: '') + '</text></g>';
}

function drawCircuit(workbench = false) {
    if (workbench) {
        return technicalBench();
    }
    // draw the inside of each part and label it underneath
    let equipment = '';
    for (let partIndex = 0; partIndex < parts.length; partIndex++) {
        const x = partPositions[partIndex];
        equipment += '<g data-device="' + partIndex + '" transform="translate(' + x +
            ' 67)">' + partDrawing(partIndex) + '</g><text x="' + (x + 60) +
            '" y="174" text-anchor="middle" fill="#dceaf5" font-size="13">' + parts[partIndex][0] + '</text>';
    }
    return '<svg viewBox="0 0 1060 210" role="' + (workbench ? 'group': 'img') + '" aria-label="Cutaway compressor, valves, receiver and tool hose">' +
        drawingStyles + '<rect width="1060" height="210" fill="url(#grid)"/><path d="M30 112H850" stroke="#253645" stroke-width="12"/><path d="M30 111H850" stroke="#8099ab" stroke-width="6"/><path d="M24 149H1005" stroke="#344a5d"/>' +
        equipment + (typeof currentRun !== 'undefined' && currentRun?.mission ? '<g id="missionmarks" pointer-events="none"></g>': '') +
        '<g id="shaftflow" visibility="hidden" fill="#92d0ff"><text x="100" y="48" font-size="11">Shaft work in</text><path d="M133 53v27m-4-5 4 5 4-5" fill="none" stroke="#92d0ff" stroke-width="2"/><circle id="workdot" cx="133" cy="53" r="2.7"/></g><g id="energyflow" fill="#f6c584" font-size="11"></g><g id="particles" pointer-events="none"></g><text x="22" y="22" fill="#91b0cc" font-size="11">FILL CIRCUIT  /  SECTION VIEW</text></svg>';
}
// show the settings on the parts without starting the fill
function missionDrawing(runInfo, row, preview) {
    const settings = runInfo.p;
    const label = (x, y, text) => '<text x="' + x + '" y="' + y + '" text-anchor="middle" fill="#cee9ff" font-size="12">' +
        text + '</text>';
    const num = (v, d = 0) => Number.isFinite(v) ? v.toFixed(d): '—';
    let scale;
    if (Number.isFinite(settings.volume)) {
        scale = Math.max(.75, Math.min(1.85, Math.sqrt(settings.volume / .1)));
    } else {
        scale = 1;
    }
    visual.tankScale = scale;
    const tank = document.querySelector('.cutaway [data-device="2"]');
    tank.setAttribute('transform', 'translate(' + (515 - 60 * scale) + ' 67) scale(' + scale + ' 1)');
    let marks = label(110, 197, 'Inlet ' + num(settings.inlet_temp, 1) + ' K') + label(265, 197, 'Flow ' +
        num(settings.flow === null ? null: settings.flow * 1000, 1) + ' g/s') +
        label(515, 197, 'Tank ' + num(settings.volume === null ? null: settings.volume * 1000) + ' L · ' +
        num(row.p, 1) + ' kPa abs');
    // fins show the cooling setting. the arrow shows how much heat actually moves
    const fins = Math.min(12, Math.max(0, Math.round((settings.cooling || 0) / 2)));
    for (let itemIndex = 0; itemIndex < fins; itemIndex++) {
        const x = 480 + itemIndex * 5;
        marks += '<path d="M' + x + ' 87v-8" stroke="#71c5f5" stroke-width="2.5"/>';
    }
    marks += label(470, 47, 'Cooling ' + num(settings.cooling) + ' W/K');
    // at the same target pressure, inlet temperature and efficiency affect work per kg
    let rise;
    if (settings.inlet_temp > 0 && settings.efficiency > 0) {
        rise = settings.inlet_temp * ((runInfo.mission[2] / settings.inlet) ** (287 / 1005) - 1) / settings.efficiency;
    } else {
        rise = null;
    }
    marks += label(295, 18, 'Compressor efficiency ' + num(settings.efficiency === null ? null: settings.efficiency * 100) +
        '%');
    let predicted;
    if (rise === null) {
        predicted = 'Set intake and efficiency';
    } else {
        predicted = num(rise * 1.005, 1) + ' kJ/kg at target';
    }
    marks += label(273, 46, predicted);
    // use color for inlet temperature and show the pressure on the tank
    if (Number.isFinite(settings.inlet_temp)) {
        const hue = Math.max(15, Math.min(215, 215 - (settings.inlet_temp - 288) * 6));
        marks += '<path d="M30 107h62" stroke="hsl(' + hue + ' 80% 65%)" stroke-width="4"/>';
    }
    const fill = Math.max(0, Math.min(1,(row.p || 0) / runInfo.mission[2]));
    marks += '<path d="M620 88h90" stroke="#304254" stroke-width="6"/><path d="M620 88h' + 90 * fill +
        '" stroke="#7ec5ff" stroke-width="6"/>' + label(665, 77, 'Target ' + runInfo.mission[2] + ' kPa');
    document.querySelector('#missionmarks').innerHTML = marks;
    document.querySelector('#missionkey').textContent = preview ? 'Setup preview · Inlet particles show the flow you selected. Press Start to fill the tank.': 'Tank pressure is shown against the mission target. The heat arrow shows energy crossing the tank wall.';
}
// each pair is nitrogen or oxygen. only show a few so they're easy to see
let visual = null, phase = 0, thermal = 0, jetPhase = 0, lastFrame = 0;

function motion(now) {
    const seconds = Math.min(.08,(now - lastFrame) / 1000);
    lastFrame = now;
    if (visual && document.querySelector('#particles')) {
        const { row, p: settings, running, on } = visual;
        if (running || visual.preview) {
            phase += seconds;
        }
        if (running || visual.bench) {
            thermal += seconds;
        }
        let flow;
        // show the flow in the preview even before the compressor starts
        if (on || visual.preview) {
            flow = Math.max(0, Math.min(.012, settings.flow || 0));
        } else {
            flow = 0;
        }
        let dots = '';
        function molecule(x, y, itemIndex) {
            const color = itemIndex % 5 === 0 ? '#ffc596': '#77c8ff', angle = (thermal * 90 + itemIndex * 58) % 360;
            dots += '<g transform="translate(' + x + ' ' + y + ') rotate(' + angle + ')"><circle cx="-1.5" r="1.7" fill="' +
                color + '"/><circle cx="1.5" r="1.7" fill="' + color + '"/></g>';
        }
        let dotCount;
        if (visual.emptyTank) {
            dotCount = 0;
        } else {
            dotCount = Math.min(72, Math.max(4, Math.round(8 * row.m / settings.volume)));
        }
        // move the dots faster when the air gets hotter
        // use room temperature as the starting speed for the dots
        const speed = Math.sqrt(row.T / 293.15);
        for (let dot = 0; dot < dotCount; dot++) {
            const horizontal = dot * .713 + thermal * speed * (.7 + (dot % 4) * .09);
            const vertical = dot * 1.137 + thermal * speed * (1 + dot % 3 * .13);
            // bounce the dots back when they reach either edge
            const sideToSide = 1 - Math.abs((horizontal % 2) - 1);
            const upAndDown = 1 - Math.abs((vertical % 2) - 1);
            const x = 515 + (486 + 59 * sideToSide - 515) * (visual.tankScale || 1);
            const y = 102 + 19 * upAndDown;
            molecule(x, y, dot);
        }
        if (flow > 0) {
            const end = visual.traceEnd ?? 466;
            for (let itemIndex = 0; itemIndex < 18; itemIndex++) {
                const x = 28 + (itemIndex * 29 + phase * flow * 22000) % (end - 28);
                if (visual.traceEnd !== undefined || x < 96 || x > 215 && x < 285 || x > 405) {
                    molecule(x, 112 + Math.sin(itemIndex * 2) * 1.6, itemIndex);
                }
            }
        }
        // follow the bend in the hose and spread the air out past the tip
        if (visual.jet > 1e-7) {
            const hose = document.querySelector('.benchscene [data-slot="4"] .hosepath');
            if (hose) {
                // use the length of the bent hose so the dots follow it all the way out
                const length = hose.getTotalLength(), pipe = 838 + 15 - 575;
                jetPhase += seconds * (45 + visual.jet * 36000);
                const total = pipe + length + 108;
                const count = Math.max(2, Math.min(42, Math.ceil(visual.jet * 10500)));
                for (let itemIndex = 0; itemIndex < count; itemIndex++) {
                    const d = (itemIndex * total / count + jetPhase) % total;
                    if (d < pipe) {
                        molecule(575 + d, 112, itemIndex);
                    }
                    else if (d < pipe + length) {
                        const point = hose.getPointAtLength(d - pipe);
                        molecule(838 + point.x, 67 + point.y, itemIndex);
                    } else {
                        const u = d - pipe - length;
                        molecule(934 + u * .88, 113 - u * .49 + Math.sin(itemIndex * 2.7) * u * .065, itemIndex);
                    }
                }
            }
        }
        document.querySelector('#particles').innerHTML = dots;
        const heat = document.querySelector('#energyflow');
        const outward = row.heat < 0;
        // point the arrow in the direction heat is moving
        if (Math.abs(row.heat) < .5) {
            heat.innerHTML = '';
        } else {
            let tip = 78;
            let tail = 54;
            let arrowStep = - 4;
            let destination = 'to tank';
            if (outward) {
                tip = 54;
                tail = 78;
                arrowStep = 4;
                destination = 'to room';
            }
            let arrowWidth = 2;
            if (visual.mission) {
                arrowWidth = 1 + Math.min(5, Math.abs(row.heat) / 175);
            }
            heat.innerHTML = '<path d="M554 ' + tail + 'V' + tip + 'm-3 ' + arrowStep + 'l3 ' +
                (- arrowStep) + ' 3 ' + arrowStep + '" stroke="#f6c584" stroke-width="' +
                arrowWidth + '" fill="none"/><text x="563" y="61">' +
                Math.abs(row.heat).toFixed(0) + ' W ' + destination + '</text>';
        }
        if (visual.bench) {
            const scope = document.querySelector('.benchscene');
            const piston = scope?.querySelector('.piston');
            const angle = phase * 8, lift = 5 * Math.cos(angle);
            if (piston) {
                piston.setAttribute('transform', 'translate(0 ' + lift + ')');
                scope.querySelector('.conrod').setAttribute('d', 'M61 ' + (30 + lift) + 'L' + (61 + 5 * Math.sin(angle)) +
                    ' ' + (60 + lift));
            }
            scope?.querySelector('.poppet')?.setAttribute('transform', 'translate(' + (on && forward ? 4: 0) +
                ' 0)');
            scope?.querySelector('.needle')?.setAttribute('transform', 'rotate(' + Math.min(260, Math.max(0, row.p / 250 * 260)) +
                ' 44 3)');
        }
        const shaft = document.querySelector('#shaftflow');
        if (shaft) {
            shaft.setAttribute('visibility', on && row.power > 0 ? 'visible': 'hidden');
            document.querySelector('#workdot').setAttribute('cy', 53 + (phase * 22) % 24);
        }
        const rotor = document.querySelector('.scene .rotor');
        if (rotor) {
            rotor.setAttribute('transform', 'rotate(' + (on ? phase * 260: 0) + ' 76 57)');
        }
    }
    requestAnimationFrame(motion);
}
requestAnimationFrame(motion);
