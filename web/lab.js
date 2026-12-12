// grab an element from the page
function find(selector) {
    return document.querySelector(selector);
}
const mainView = find('#view');
const tabs = ['Assembly', 'Free play', 'Missions', 'Compare runs', 'Investigations', 'Validation'];
const settingLabels = {
    volume: 'Volume (m³)',
    initial: 'Initial pressure (kPa abs)',
    inlet: 'Inlet pressure (kPa abs)',
    inlet_temp: 'Inlet air (K)',
    tank_temp: 'Initial tank air (K)',
    room: 'Room (K)',
    efficiency: 'Efficiency',
    flow: 'Airflow (kg/s)',
    cooling: 'Cooling UA (W/K)',
    duration: 'Duration (s)'
};
const sliderSteps = {
    volume: .001,
    initial: .001,
    inlet: .001,
    inlet_temp: .01,
    tank_temp: .01,
    room: .01,
    efficiency: .01,
    flow: .0001,
    cooling: .1,
    duration: 1
};

function choices(missionInfo) {
    if (missionInfo) {
        return Object.keys(missionInfo[7]);
    } else {
        return knobs;
    }
}

function bounds(settingName) {
    const mission = currentRun.mission;
    if (mission && mission[7][settingName]) {
        return mission[7][settingName];
    }
    return labSettings.limits[settingName];
}

const live = ['flow', 'cooling'];
const knobs = ['flow', 'cooling', 'efficiency'];
let labSettings;
let currentTab = 0;
let selected = null;
let placed = new Set();
let forward = true;
let missionIndex = 0;
let currentRun = null;
let runRequest = 0;
let savedRuns = [];
let studyResults = null;
let checks = null;
let studyName = 'flow';
let selection = [0, 1];

try {
    savedRuns = JSON.parse(localStorage.getItem('airtank-runs-v1') || '[]')
} catch {
}
// shuffle the five parts before showing the tray
const bench = [];
for (let partIndex = 0; partIndex < parts.length; partIndex++) {
    bench.push(partIndex);
}
for (let partIndex = bench.length - 1; partIndex > 0; partIndex--) {
    const swapIndex = Math.floor(Math.random() * (partIndex + 1));
    const piece = bench[partIndex];
    bench[partIndex] = bench[swapIndex];
    bench[swapIndex] = piece;
}
let isInOrder = true;
for (let partIndex = 0; partIndex < bench.length; partIndex++) {
    if (bench[partIndex] !== partIndex) {
        isInOrder = false;
        break;
    }
}
if (isInOrder) {
    bench.reverse();
}

function notice(message) {
    find('#alert').textContent = message;
    find('#alert').hidden = false;
    clearTimeout(notice.timer);
    notice.timer = setTimeout(() => find('#alert').hidden = true, 5000)
}

async function api(path, data = {}) {
    if (typeof window !== 'undefined' && window.askStreamlit) {
        return window.askStreamlit(path, data);
    }
    const response = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const result = await response.json();
    if (!response.ok) {
        throw Error(result.error || 'Simulation request failed.');
    }
    return result;
}

function title(text, right = '') {
    return '<div class="head"><div><h1>' + text + '</h1></div>' + right + '</div>'
}

function button(id, label, primary = false) {
    return '<button id="' + id + '" class="' + (primary ? 'primary': '') + '">' + label + '</button>'
}

function ready() {
    return placed.size === 5 && forward
}
let sessions = {};

function pauseRun(runInfo, message = 'Paused.') {
    if (!runInfo?.play) {
        return false;
    }
    runInfo.play = false;
    runRequest++;
    runInfo.msg = message;
    return true;
}
// show the pit call before starting a run
function openTab(itemIndex, briefed = false) {
    if (ready() && (itemIndex === 1 || itemIndex === 2) && !briefed) {
        if (pauseRun(currentRun)) {
            refresh();
        }
        brief(itemIndex, missionIndex,() => openTab(itemIndex, true));
        return;
    }
    if (currentRun) {
        pauseRun(currentRun);
        sessions[currentTab] = currentRun
    }
    stopBench();
    currentTab = itemIndex;
    currentRun = null;
    visual = null;
    // only mark the tab that's open
    const buttons = document.querySelectorAll('nav button');
    for (let buttonIndex = 0; buttonIndex < buttons.length; buttonIndex++) {
        const isOpen = itemIndex === buttonIndex;
        buttons[buttonIndex].classList.toggle('active', isOpen);
        if (isOpen) {
            buttons[buttonIndex].setAttribute('aria-current', 'page');
        } else {
            buttons[buttonIndex].setAttribute('aria-current', 'false');
        }
    }
    if (itemIndex === 0) {
        assembly();
        return
    }
    if (!ready()) {
        mainView.innerHTML = title(tabs[itemIndex]) + '<div class="panel"><h2>Connect the fill circuit first</h2><p>Install all five components and verify the check valve direction.</p><div class="actions">' +
            button('back', 'Open assembly', true) + '</div></div>';
        find('#back').onclick = () => openTab(0);
        return;
    }
    if (itemIndex === 1 || itemIndex === 2) {
        currentRun = sessions[itemIndex] || newRun();
        sim();
        return
    }
    if (itemIndex === 3) {
        compare();
    }
    if (itemIndex === 4) {
        studies();
    }
    if (itemIndex === 5) {
        validation();
    }
}
// keep the test fill separate so it doesn't change the mission
let benchTrace = false, benchActive = false, benchState = null, benchRow = null, benchTime = 0, benchRequest = 0;
let valveOpen = false;

// ignore old replies after switching tabs or resetting
function stopBench() {
    benchActive = false;
    valveOpen = false;
    benchRequest++
}

function clearBench() {
    stopBench();
    benchState = null;
    benchRow = null;
    benchTime = 0
}

function benchDisplay() {
    const settings = labSettings.defaults;
    const row = benchRow || { p: settings.initial, T: settings.tank_temp, m: 1000 * settings.initial * settings.volume / (287 * settings.tank_temp), heat: 0 };
    // stop the dots at the first missing or backwards part
    let pathEnd = 466;
    let pathText = 'Path reaches the receiver. ';
    if (!placed.has(1)) {
        pathEnd = partPositions[1];
        pathText = 'Path ends at the empty check-valve port.';
    } else if (!forward) {
        pathEnd = partPositions[1] + 60;
        pathText = 'Check valve blocks the path.';
    } else if (!placed.has(2)) {
        pathEnd = partPositions[2];
        pathText = 'Path ends at the empty receiver port.';
    } else if (placed.has(3)) {
        pathText += 'The service valve is closed.';
    } else {
        pathText += 'Install the outlet shutoff before testing.';
    }
    const tracing = benchTrace && placed.has(0);
    const done = row.p >= 200;
    const valve = find('#outlet');
    valve.disabled = !ready();
    valve.textContent = valveOpen ? 'Close shutoff valve': 'Open shutoff valve';
    valve.setAttribute('aria-pressed', String(valveOpen));
    const inspectorValve = find('#inspectorValve');
    if (inspectorValve) {
        inspectorValve.textContent = valve.textContent;
        inspectorValve.setAttribute('aria-pressed', String(valveOpen));
    }
    find('.benchscene').classList.toggle('venting', valveOpen);
    const label = document.querySelector('.benchscene .valvelabel');
    if (label) {
        label.textContent = valveOpen ? 'Open ball bore': 'Closed ball bore';
    }
    const port = document.querySelector('[data-slot="3"] .portuse');
    if (port) {
        port.textContent = valveOpen ? 'Open to hose': 'Closed during fill';
    }
    find('#benchtest').disabled = !ready() || valveOpen;
    let testLabel = 'Test fill to 200 kPa';
    if (benchActive) {
        testLabel = 'Pause test fill';
    } else if (done) {
        testLabel = 'Repeat test fill';
    } else if (benchState) {
        testLabel = 'Resume test fill';
    }
    find('#benchtest').textContent = testLabel;
    find('#trace').textContent = tracing ? 'Stop tracing': 'Trace air path';

    // show what's happening first, then the readings for the parts in place
    let status = 'Compressor off';
    if (valveOpen) {
        const gramsPerSecond = (row.outflow || 0) * 1000;
        status = 'Valve open · hose outlet ' + gramsPerSecond.toFixed(2) + ' g/s';
    } else if (tracing) {
        status = 'Path preview · ' + pathText;
    } else if (benchActive) {
        status = 'Charging receiver';
    } else if (done) {
        status = 'Test complete';
    } else if (benchState) {
        status = 'Test paused';
    }
    if (placed.has(2)) {
        status += '  |  ' + row.p.toFixed(1) + ' kPa abs · ' + row.T.toFixed(1) +
            ' K · ' + row.m.toFixed(3) + ' kg';
    }
    if (benchState) {
        status += '  |  ' + benchTime.toFixed(1) + ' s';
    }
    find('#benchread').textContent = status;
    const energy = find('#benchpower');
    energy.hidden = !benchState;
    if (benchState) {
        if (valveOpen || row.outflow !== undefined) {
            energy.textContent = 'Discharge test · Compressor off · Outlet to room ' + settings.inlet.toFixed(1) +
                ' kPa abs · Energy balance residual ' + row.residual.toExponential(2) + ' J';
        }
        else {
            energy.textContent = 'Latest fill step · Suction ' + settings.inlet.toFixed(1) + ' kPa abs / ' +
                settings.inlet_temp.toFixed(1) + ' K · Discharge ' + Math.max(row.p, settings.inlet).toFixed(1) +
                ' kPa abs / ' + row.out.toFixed(1) + ' K · Shaft input ' + (row.power / 1000).toFixed(2) +
                ' kW · Heat to room ' + (- row.heat).toFixed(0) + ' W';
        }
    }
    visual = {
        bench: true,
        jet: valveOpen ? (row.outflow || 0): 0,
        row,
        p: settings,
        running: benchActive || tracing,
        on: benchActive || tracing,
        emptyTank: !placed.has(2),
        traceEnd: tracing ? pathEnd: undefined
    };
}

// let air out a little at a time while the valve is open
async function toggleOutlet() {
    if (!ready()) {
        return;
    }
    const opening = !valveOpen;
    stopBench();
    valveOpen = opening;
    benchTrace = false;
    if (benchRow) {
        benchRow.outflow = 0;
    }
    benchDisplay();
    if (!opening) {
        return;
    }
    const id = benchRequest, settings = labSettings.defaults;
    try {
        if (!benchState) {
            const start = await api('start', { p: settings });
            if (id !== benchRequest) {
                return;
            }
            benchState = start.state;
            benchRow = start.row;
        }
        while (valveOpen && id === benchRequest) {
            const next = await api('discharge', { p: settings, state: benchState, seconds: .5, target: 0 });
            if (id !== benchRequest) {
                return;
            }
            benchState = next.state;
            benchRow = next.row;
            benchTime += benchRow.t;
            benchDisplay();
            if (benchRow.outflow < 1e-7 && Math.abs(benchRow.T - settings.room) < .02) {
                break;
            }
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    } catch (error) {
        if (id === benchRequest) {
            stopBench();
            benchDisplay();
            notice(error.message)
        }
    }
}

// stop the bench test at the same pressure each time
async function benchFill() {
    if (benchActive) {
        stopBench();
        benchDisplay();
        return
    }
    if (!ready()) {
        return;
    }
    if (benchRow?.p >= 200) {
        clearBench();
    }
    const id = ++benchRequest, settings = labSettings.defaults;
    benchActive = true;
    benchTrace = false;
    benchDisplay();
    try {
        if (!benchState) {
            const init = await api('start', { p: settings });
            if (id !== benchRequest) {
                return;
            }
            benchState = init.state;
            benchRow = init.row;
        }
        while (benchActive && id === benchRequest) {
            const next = await api('step', { p: settings, state: benchState, seconds: 1, target: 200 });
            if (id !== benchRequest) {
                return;
            }
            benchState = next.state;
            benchRow = next.rows.at(-1);
            benchTime += benchRow.t;
            if (benchRow.p >= 200) {
                benchActive = false;
            }
            benchDisplay();
            if (benchActive) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
    } catch (error) {
        if (id === benchRequest) {
            stopBench();
            benchDisplay();
            notice(error.message)
        }
    }
}

// let the parts be dragged or clicked into place
function assembly(message = '') {
    mainView.innerHTML = title('System assembly', '<span class="tag">' + placed.size + ' / 5 INSTALLED</span>') +
        '<section class="scene benchscene"><div class="bar"><h2>Charging circuit</h2><span class="legend">Blue N₂ · amber O₂</span></div>' +
        drawCircuit(true) +
        '<div class="benchread" id="benchread"></div><div id="benchpower" class="benchpower"></div></section><div class="tech benchtools"><section class="bay"><h2>Parts tray</h2><p>Drag a part onto its port above, or select it and click a port.</p><div class="tray">' +
        bench.filter(itemIndex => !placed.has(itemIndex)).map(itemIndex => '<button draggable="true" data-part="' +
        itemIndex + '" class="part ' + (selected === itemIndex ? 'selected': '') + '">' + icon(itemIndex) +
        parts[itemIndex][0] + '</button>').join('') +
        '</div><div class="actions">' + button('trace', 'Trace air path') + button('benchtest', 'Start test fill', true) +
        button('outlet', 'Open shutoff valve') + '</div><div class="note" role="status">' + (message || (ready() ? 'Circuit connected. Test the receiver or open a simulation.': 'Install the compressor, then trace the path toward the receiver.')) +
        '</div>' +
        (ready() ? '<div class="actions">' + button('tofree', 'Free play') + button('tomission', 'Missions') +
        '</div>': '') + '</section><aside class="panel inspect" id="inspect"></aside></div>';
    find('#trace').disabled = !placed.has(0);
    find('#trace').onclick = () => {
        stopBench();
        benchTrace = !benchTrace;
        benchDisplay()
    };
    find('#benchtest').onclick = benchFill;
    find('#outlet').onclick = toggleOutlet;
    benchDisplay();
    function info(itemIndex) {
        const box = find('#inspect');
        if (itemIndex === null) {
            box.innerHTML = '<div class="eyebrow">COMPONENT INSPECTOR</div><h2>Select a component</h2><p>Inspect its ports, thermodynamic role and governing equation.</p>';
            return
        }
        const settings = parts[itemIndex];
        let description;
        if (itemIndex === 3) {
            description = 'Close the ball valve to fill the receiver. Open it to stop the compressor and discharge the receiver through the hose.';
        } else {
            if (itemIndex === 4) {
                description = 'The hose carries receiver air to the room when the service valve opens. Outlet flow decreases as the pressure difference falls.';
            } else {
                description = settings[2];
            }
        }
        let equation;
        if (itemIndex === 3 || itemIndex === 4) {
            equation = 'During discharge: dm/dt = −ṁout';
        } else {
            equation = settings[3];
        }
        box.innerHTML = '<h2>' + settings[0] + '</h2><p>' + settings[1] + '</p><p>' + description + '</p><p class="eq">' +
            equation + '</p>' + (itemIndex === 1 ? button('flip', forward ? 'Direction → · flip': 'Direction ← · flip'): '') +
            (itemIndex === 3 && ready() ? button('inspectorValve', valveOpen ? 'Close shutoff valve': 'Open shutoff valve'): '') +
            (placed.has(itemIndex) ? button('removePart', 'Return to tray'): '');
        if (find('#inspectorValve')) {
            find('#inspectorValve').onclick = toggleOutlet;
        }
        if (find('#removePart')) {
            find('#removePart').onclick = () => {
                clearBench();
                placed.delete(itemIndex);
                if (itemIndex === 0) {
                    benchTrace = false;
                }
                assembly(settings[0] + ' returned to the tray. Test fill reset.')
            };
        }
        if (find('#flip')) {
            find('#flip').onclick = () => {
                clearBench();
                forward = !forward;
                assembly(forward ? "Arrow points toward the receiver.": "Reverse flow blocked at the check valve. Inspect the arrow and flip the valve.")
            };
        }
    }
    info(selected);
    function select(itemIndex) {
        selected = itemIndex;
        document.querySelectorAll('.part').forEach(element => element.classList.toggle('selected', + element.dataset.part === itemIndex));
        info(itemIndex)
    }
    function put(itemIndex) {
        if (placed.has(itemIndex)) {
            select(itemIndex);
            return
        }
        if (selected === null) {
            assembly('Select a part from the tray first.');
            return
        }
        if (selected !== itemIndex) {
            assembly(parts[selected][0] + ' does not serve this port. Check its function in the inspector.');
            return
        }
        clearBench();
        placed.add(itemIndex);
        if (itemIndex === 0) {
            benchTrace = true;
        }
        if (itemIndex === 1 && !forward) {
            assembly('Reverse flow blocked. Select the check valve and flip it toward the receiver.');
            return
        }
        assembly(ready() ? 'Circuit verified. The service valve is closed for tank charging.': parts[itemIndex][0] +
            ' installed.');
    }
    document.querySelectorAll('[data-part]').forEach(element => {
        const itemIndex = + element.dataset.part;
        element.onclick = () => select(itemIndex);
        element.ondragstart = e => {
            select(itemIndex);
            e.dataTransfer.setData('text/plain', String(itemIndex))
        };
    });
    document.querySelectorAll('[data-slot]').forEach(element => {
        element.onclick = () => put(+ element.dataset.slot);
        element.onkeydown = e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                put(+ element.dataset.slot)
            }
        };
        element.ondragover = e => e.preventDefault();
        element.ondrop = e => {
            e.preventDefault();
            put(+ element.dataset.slot)
        }
    });
    if (ready()) {
        const handle = find('[data-slot="3"] .valvehandle');
        handle.onclick = e => {
            e.stopPropagation();
            select(3);
            toggleOutlet()
        };
    }
    if (ready()) {
        find('#tofree').onclick = () => openTab(1);
        find('#tomission').onclick = () => openTab(2)
    }
}
const calls = [
    ['Inbound pit stop', 'Car 27 is on its in-lap. The crew needs the air receiver charged before the car reaches its marks.'],
    ['Back-to-back stops', 'Car 27 is coming back through after a practice stop. Build the reserve again and keep the receiver below the crew’s temperature limit.'],
    ['Generator-powered bay', 'The crew is servicing Car 27 from a mobile pit bay. Bring the receiver up to pressure within the shaft-energy allowance for this fill.'],
    ['Endurance service', 'The service truck carries several larger receivers. Choose the tank to roll out and set the charging rate before Car 27 arrives.'],
    ['Hot pit lane', 'Car 27 is due in on a hot afternoon. Choose a shaded or garage intake and set the cooling for a receiver already warm from the afternoon heat.'],
    ['High-pressure reserve', 'Before Car 27 returns, the crew needs a higher reserve pressure. Reach it within both the temperature and shaft-energy limits.']
];
const practice = ['Open pit practice', 'Car 27 is returning to the garage for a practice stop. You operate the pit-air station. Try switching the compressor off mid-fill and watch what happens to the receiver while the car approaches.'];

function brief(mode, index, enter, cancel = () => {
}) {
    let missionInfo;
    if (mode === 2) {
        missionInfo = labSettings.missions[index];
    } else {
        missionInfo = null;
    }
    const [headline, story] = missionInfo ? calls[index]: practice;
    const dialog = document.createElement('dialog');
    dialog.className = 'briefing';
    dialog.setAttribute('aria-labelledby', 'calltitle');
    dialog.innerHTML = '<div class="tag">' + tabs[mode] + ' / PIT WALL</div><h2 id="calltitle">' + headline +
        '</h2><p>' + story + '</p>' +
        (missionInfo ? '<p>Set ' + choices(missionInfo).map(settingName => settingLabels[settingName]).join(' · ') +
        '.</p><p class="limits">' +
        missionGoal(missionInfo) + '</p>': '') +
        '<div class="actions">' + button('enterbay', 'Enter pit bay', true) + button('cancelbay', 'Back') +
        '</div>';
    document.body.append(dialog);
    let accepted = false;
    dialog.addEventListener('close',() => {
        dialog.remove();
        if (accepted) {
            enter();
        } else {
            cancel()
        }
    }, { once: true });
    dialog.querySelector('#enterbay').onclick = () => {
        accepted = true;
        dialog.close()
    };
    dialog.querySelector('#cancelbay').onclick = () => dialog.close();
    dialog.showModal();
}
const retry = [
    'Try adjusting the airflow and cooling together.',
    'Try a higher starting reserve or stronger cooling.',
    'Try a more efficient compressor and tune the charging rate.',
    'Try a smaller service receiver or a higher flow.',
    'Try cooler intake air or increase fan cooling.',
    'Try a smaller receiver, a higher starting reserve or a more efficient compressor.'
];

function pitScene() {
    return '<div class="pit"><div class="outdoor"></div><div class="indoors"></div><div class="pitcopy"><div class="pitlabel">PIT WALL &nbsp; / &nbsp; CAR 27</div><h2>' +
        (currentRun.mission ? calls[missionIndex][0]: practice[0]) + '</h2><p id="pitstatus"></p></div><div class="vehicle"><img src="racecar.webp" alt="Red number 27 GT race car entering the garage"></div></div>';
}

function newRun() {
    const settings = { ...labSettings.defaults };
    let mission = null;
    let message = 'Ready to fill.';
    if (currentTab === 2) {
        mission = labSettings.missions[missionIndex];
        // fill in the fixed settings and leave the choices blank
        for (const settingName of Object.keys(mission[6])) {
            settings[settingName] = mission[6][settingName];
        }
        settings.duration = mission[3];
        const neededLabels = [];
        for (const settingName of choices(mission)) {
            settings[settingName] = null;
            neededLabels.push(settingLabels[settingName]);
        }
        message = 'Set ' + neededLabels.join(' · ') + ' to start.';
    }
    return {
        p: settings,
        mission,
        rows:[],
        changes:[],
        state: null,
        play: false,
        done: false,
        on: true,
        speed: 20,
        warning: '',
        outcome: '',
        msg: message,
        saved: false
    };
}
const missionHint = {
    flow: 'More airflow fills the tank faster. Watch the molecules speed up in the inlet pipe.',
    cooling: 'Stronger cooling lets more heat escape when the tank is hotter than the room. It can take longer to reach the same pressure.',
    efficiency: 'A more efficient compressor needs less work and sends cooler air into the tank at the same pressure.',
    initial: 'Higher starting pressure means more air is already in the tank and less filling remains.',
    volume: 'A bigger tank needs more air to reach the target. Watch the receiver change size.',
    inlet_temp: 'Cooler intake air comes out of the compressor cooler, helping the tank stay below its temperature limit.'
};

function missionGoal(missionInfo) {
    return 'Get the tank to ' + missionInfo[2] + ' kPa absolute before the car arrives in ' + missionInfo[3] +
        ' seconds. Keep the tank at or below ' +
        missionInfo[4] + ' K' + (missionInfo[5] ? ' and compressor work at or below ' + missionInfo[5] +
        ' kJ': '') + '.';
}

function field(settingName) {
    const [low, high] = bounds(settingName);
    const setting = currentRun.p[settingName];
    const label = settingLabels[settingName];

    // leave the number blank until a choice is made. the slider still needs a position
    let sliderValue = setting;
    let numberValue = setting;
    if (setting === null || setting === undefined) {
        sliderValue = low;
        numberValue = '';
    }

    // only show a hint for the settings this mission lets us change
    let disabled = '';
    let hint = '';
    if (currentRun.mission) {
        if (choices(currentRun.mission).includes(settingName)) {
            hint = '<p class="missionhint">' + missionHint[settingName] + '</p>';
        } else {
            disabled = 'disabled';
        }
    }

    const range = ' min="' + low + '" max="' + high + '"';
    const slider = '<input type="range" aria-label="' + label + ' slider" id="s_' +
        settingName + '"' + range + ' step="' + sliderSteps[settingName] + '" value="' + sliderValue + '">';
    const numberBox = '<input type="number" id="n_' + settingName + '"' + range +
        ' step="any" placeholder="Enter" value="' + numberValue + '" ' + disabled + '>';
    return '<div class="control"><label for="n_' + settingName + '">' + label +
        '</label>' + slider + numberBox + '</div>' + hint;
}
const metrics = [['p', 'Pressure', 'kPa abs'], ['T', 'Temperature', 'K'], ['m', 'Mass', 'kg']];

function graph(title, unit, series, xLabel = 'Time (s)', xField = 't', yField = 'p') {
    // use one scale so the runs line up
    const xValues = [];
    const yValues = [];
    for (const line of series) {
        for (const row of line.rows) {
            xValues.push(row[xField]);
            yValues.push(row[yField]);
        }
    }
    let x0 = 0;
    let x1 = 1;
    let y0 = 0;
    let y1 = 1;
    if (xValues.length > 0) {
        x0 = Math.min(...xValues);
        x1 = Math.max(...xValues);
        y0 = Math.min(...yValues);
        y1 = Math.max(...yValues);
    }
    if (xField === 'value' && y1 - y0 < 1e-6 * Math.max(1, Math.abs(y0))) {
        // zoom out a little so tiny rounding differences don't look like a big change
        const pad = Math.max(1, Math.abs(y0) * .01);
        y0 -= pad;
        y1 += pad;
    }
    // give the graph some width even when there's only one reading
    if (x0 === x1) {
        x1 += 1;
    }
    if (y0 === y1) {
        y1 += y1 === 0 ? 1: Math.abs(y1) * .02;
    }
    // figure out where each reading goes on the graph
    function xPosition(value) {
        return 46 + 178 * (value - x0) / (x1 - x0);
    }
    function yPosition(value) {
        return 89 - 68 * (value - y0) / (y1 - y0);
    }
    function shortNumber(value) {
        return Number(value.toPrecision(3));
    }
    let drawing = '';
    for (let itemIndex = 0; itemIndex < 3; itemIndex++) {
        let y = 21 + 34 * itemIndex;
        drawing += '<path d="M45 ' + y + 'h180" stroke="#293b4d"/><text x="41" y="' + (y + 4) + '" text-anchor="end">' +
            shortNumber(y1 - (y1 - y0) * itemIndex / 2) + '</text>'
    }
    for (const s of series) {
        const stride = Math.max(1, Math.ceil(s.rows.length / 250));
        // skip points on longer runs but keep the last one
        const points = [];
        for (let rowIndex = 0; rowIndex < s.rows.length; rowIndex++) {
            if (rowIndex % stride === 0 || rowIndex === s.rows.length - 1) {
                const row = s.rows[rowIndex];
                const x = xPosition(row[xField]).toFixed(2);
                const y = yPosition(row[yField]).toFixed(2);
                points.push(x + ',' + y);
            }
        }
        drawing += '<polyline points="' + points.join(' ') + '" fill="none" stroke="' + s.color + '" stroke-width="2.2"/>';
        if (points.length <= 3) {
            for (const pt of points) {
                const [x, y] = pt.split(',');
                drawing += '<circle cx="' + x + '" cy="' + y + '" r="3" fill="' + s.color + '"/>'
            }
        }
    }
    return '<div class="chart"><strong>' + title + ' · ' + unit + '</strong><svg viewBox="0 0 238 127" aria-label="' +
        title + ' chart" role="img"><g font-size="10" fill="#adc1d3">' + drawing + '<text x="45" y="104">' +
        shortNumber(x0) + '</text><text x="225" y="104" text-anchor="end">' + shortNumber(x1) + '</text><text x="135" y="120" text-anchor="middle">' +
        xLabel + '</text></g></svg></div>';
}

// put the controls, graphs and air circuit on the same screen
function sim() {
    const runInfo = currentRun, missionInfo = runInfo.mission;
    const modelLimits = labSettings.free_limits;
    let modelNote;
    if (missionInfo) {
        modelNote = '';
    } else {
        modelNote = '<p class="modelnote">This teaching model stops Free play above ' + modelLimits.pressure +
            ' kPa absolute, ' + modelLimits.tank_temp + ' K tank temperature, or ' + modelLimits.outlet_temp +
            ' K flowing compressor discharge temperature. These are simulation limits, not equipment ratings.</p>';
    }
    const adjustable = choices(missionInfo);
    let mainControls = '';
    let otherControls = '';
    for (const setting of adjustable) {
        mainControls += field(setting);
    }
    for (const setting of Object.keys(settingLabels)) {
        if (!adjustable.includes(setting)) {
            otherControls += field(setting);
        }
    }

    // free play doesn't need the list of missions or the target numbers
    let missionBar = '';
    if (missionInfo) {
        missionBar = '<div class="missionbar"><select id="mission" aria-label="Mission">';
        for (let i = 0; i < labSettings.missions.length; i++) {
            missionBar += '<option value="' + i + '" ';
            if (i === missionIndex) {
                missionBar += 'selected';
            }
            missionBar += '>' + labSettings.missions[i][0] + '</option>';
        }
        const goal = missionInfo[2];
        const deadline = missionInfo[3];
        const maxTemp = missionInfo[4];
        const workLimit = missionInfo[5];
        missionBar += '</select><p>' + missionInfo[1] + ' <b>' + goal +
            ' kPa abs · ' + deadline + ' s · ≤ ' + maxTemp + ' K';
        if (workLimit) {
            missionBar += ' · ≤ ' + workLimit + ' kJ';
        }
        missionBar += '</b></p></div>';
    }

    // keep the selected speed when the controls are drawn again
    let speeds = '';
    for (const speed of [5, 20, 60]) {
        speeds += '<option ';
        if (runInfo.speed === speed) {
            speeds += 'selected';
        }
        speeds += ' value="' + speed + '">' + speed + '× speed</option>';
    }

    mainView.innerHTML = title(tabs[currentTab]) + missionBar +
        '<div class="scene">' + pitScene() + '<div class="stats" id="stats"></div></div><div class="console"><section class="panel"><div class="bar"><h2>Operating controls</h2><select id="speed" aria-label="Playback speed">' +
        speeds + '</select></div>' + mainControls +
        '<details><summary>Tank and inlet conditions</summary>' +
        otherControls +
        '</details><div class="actions">' + button('go', 'Start', true) + button('compress', 'Compressor on') +
        button('reset', 'Reset') + button('save', 'Save run') + '</div>' + modelNote + '</section><section class="right"><div class="charts" id="plots"></div><div class="note" role="status" id="message"></div><div class="limitwarning" id="limitwarning" role="status" hidden></div><details><summary>Device readings and balance</summary><p id="balance"></p></details></section></div><section class="scene cutaway"><div class="bar"><h2>Air circuit cutaway</h2><span class="legend">Blue N₂ · amber O₂</span></div>' +
        drawCircuit() + (missionInfo ? '<div class="missionkey" id="missionkey"></div>': '') + '<div class="energyread" id="energyread"></div></section>';
    if (missionInfo) {
        find('#mission').onchange = e => {
            const next = + e.target.value;
            e.target.value = missionIndex;
            if (pauseRun(runInfo)) {
                refresh();
            }
            brief(2, next,() => {
                missionIndex = next;
                currentRun = newRun();
                sim()
            });
        };
    }
    find('#speed').onchange = e => runInfo.speed = + e.target.value;
    for (const settingName of Object.keys(settingLabels)) {
        const slider = find('#s_' + settingName), num = find('#n_' + settingName);
        slider.oninput = () => {
            num.value = slider.value;
            runInfo.p[settingName] = + slider.value;
            refresh()
        };
        num.oninput = () => {
            runInfo.p[settingName] = num.value === '' ? null: + num.value;
            if (num.value !== '' && num.validity.valid) {
                slider.value = num.value;
            }
            refresh()
        };
    }
    find('#go').onclick = toggle;
    find('#compress').onclick = () => {
        runInfo.on = !runInfo.on;
        refresh()
    };
    find('#reset').onclick = () => {
        runRequest++;
        currentRun = newRun();
        sim()
    };
    find('#save').onclick = saveRun;
    refresh();
}

function drive(runInfo, time) {
    // follow the car up to the garage, then show the pit bay
    let duration;
    if (validSetting('duration', runInfo.p.duration)) {
        duration = runInfo.p.duration;
    } else {
        duration = labSettings.defaults.duration;
    }
    let routeTime = time;
    if (runInfo.done && !runInfo.warning && time < duration) {
        // let the car finish moving without adding time to the run
        runInfo.finishClock ??= performance.now();
        const coast = Math.min(1,(performance.now() - runInfo.finishClock) / 2000);
        routeTime = time + (duration - time) * coast;
        cancelAnimationFrame(runInfo.driveFrame);
        if (coast < 1) {
            runInfo.driveFrame = requestAnimationFrame(() => {
                if (currentRun === runInfo) {
                    drive(runInfo, time)
                }
            });
        }
    }
    const progress = Math.min(1, routeTime / duration);
    const remaining = Math.max(0, duration - routeTime);
    const garage = Math.max(0, Math.min(1,(progress - .83) / .09));
    find('.outdoor').style.backgroundPositionX = (progress * duration * 78) + 'px';
    find('.indoors').style.opacity = garage;
    let approach;
    if (progress < .83) {
        approach = progress / .83;
    } else {
        approach = 1;
    }
    // save the last part of the drive for pulling into the garage
    const parking = Math.max(0,(progress - .83) / .17);
    find('.vehicle').style.transform = 'translateX(' + (62 - 33 * approach - 29 * parking) + '%) scale(' +
        (.60 + .16 * approach + .24 * parking) + ')';
    // match the label above the car to where it is on the track
    let sector;
    if (progress < .30) {
        sector = 'Pit entry';
    } else if (progress < .84) {
        sector = 'Pit straight';
    } else if (progress < 1) {
        sector = 'Box approach';
    } else {
        sector = 'On the marks';
    }

    // once the fill ends, show the result even if the car is still moving
    let station;
    if (runInfo.done) {
        if (runInfo.mission && runInfo.success) {
            station = 'Air reserve ready';
        } else if (runInfo.mission) {
            station = 'Receiver missed specification';
        } else if (runInfo.warning) {
            station = 'Outside model range';
        } else {
            station = 'Practice complete';
        }
    } else if (!runInfo.state) {
        station = 'Awaiting start';
    } else if (!runInfo.play) {
        station = 'Paused';
    } else if (!runInfo.on) {
        station = 'Compressor off';
    } else if (runInfo.p.flow > 0) {
        station = 'Charging';
    } else {
        station = 'No airflow';
    }
    find('#pitstatus').textContent = sector + ' · ' + Math.round(remaining * 10) + ' m to box · ' + remaining.toFixed(1) +
        ' s / ' + station;
}

function limitMessages(missionInfo, peak, work) {
    if (!missionInfo) {
        return[];
    }
    const warnings = [];
    if (peak > missionInfo[4]) {
        warnings.push('Peak temperature ' + peak.toFixed(2) + ' K exceeds the ' + missionInfo[4] + ' K limit.');
    }
    if (missionInfo[5] && work > missionInfo[5]) {
        warnings.push('Shaft energy ' + work.toFixed(2) + ' kJ exceeds the ' + missionInfo[5] + ' kJ budget.');
    }
    return warnings;
}

function value(number, digits, unit = '') {
    if (!Number.isFinite(number)) {
        return '—';
    }
    let result = number.toFixed(digits);
    if (unit) {
        result += ' ' + unit;
    }
    return result;
}

function validSetting(settingName, number) {
    const [low, high] = bounds(settingName);
    return Number.isFinite(number) && number >= low && number <= high;
}

function displayRow(runInfo, last) {
    const settings = runInfo.p;
    if (!last) {
        let pressure = null;
        let temperature = null;
        let mass = NaN;
        if (validSetting('initial', settings.initial)) {
            pressure = settings.initial;
        }
        if (validSetting('tank_temp', settings.tank_temp)) {
            temperature = settings.tank_temp;
        }
        if (pressure !== null && temperature !== null && validSetting('volume', settings.volume)) {
            mass = settings.initial * 1000 * settings.volume / (287 * settings.tank_temp);
        }
        return {
            t: 0,
            p: pressure,
            T: temperature,
            m: mass,
            power: 0,
            work: 0,
            heat: 0,
            stored: 0,
            enthalpy: 0,
            netheat: 0,
            out: null,
            residual: 0
        };
    }

    // copy the settings so a switch can't change the old graph
    const shown = { ...last };
    shown.out = null;
    if (runInfo.done) {
        const final = runInfo.changes.at(-1);
        if (final && final.on && final.flow > 0) {
            shown.out = last.out;
        }
        return shown;
    }

    shown.power = 0;
    if (runInfo.on) {
        shown.power = NaN;
        if (validSetting('flow', settings.flow)) {
            shown.power = settings.flow * last.specific_work;
            if (settings.flow > 0) {
                shown.out = last.out;
            }
        }
    }
    shown.heat = NaN;
    if (validSetting('cooling', settings.cooling)) {
        shown.heat = settings.cooling * last.wall_delta;
    }
    return shown;
}

function showEnergy(row, done) {
    find('#energyread').innerHTML = '<section><h3>Steady-flow compressor</h3><b>' + value(row.power / 1000, 2, 'kW') +
        (done ? ' at final step': ' shaft input') + '</b><p>Total shaft work supplied: ' + value(row.work, 2, 'kJ') +
        '</p></section>' +
        '<section><h3>Transient receiver</h3><b>' + value(row.stored, 2, 'kJ') + ' change in stored energy</b><p>Incoming enthalpy: ' +
        value(row.enthalpy, 2, 'kJ') + ' · Heat into tank: ' + value(row.netheat, 2, 'kJ') + '</p><p>ΔU = Hᵢₙ + Q · Balance residual: ' +
        row.residual.toExponential(2) + ' J</p></section>';
}

// show the latest reading and keep the earlier points
function refresh() {
    const runInfo = currentRun, settings = runInfo.p, last = runInfo.rows.at(-1);
    const row = displayRow(runInfo, last);
    let powerLabel = 'Shaft power';
    if (runInfo.done) {
        powerLabel = 'Final shaft power';
    }
    const stats = [
        ['Time', value(row.t, 1, 's')],
        ['Tank pressure', value(row.p, 1, 'kPa abs')],
        ['Tank temperature', value(row.T, 1, 'K')],
        ['Stored air', value(row.m, 3, 'kg')],
        [powerLabel, value(row.power / 1000, 2, 'kW')],
        ['Shaft energy', value(row.work, 2, 'kJ')]
    ];
    let statsHtml = '';
    for (const [label, number] of stats) {
        statsHtml += '<div class="stat"><span>' + label + '</span><b>' + number + '</b></div>';
    }
    find('#stats').innerHTML = statsHtml;

    const line = { rows: runInfo.rows, color: '#62b6ff' };
    let chartsHtml = '';
    for (const [fieldName, label, unit] of metrics) {
        chartsHtml += graph(label, unit, [line], 'Time (s)', 't', fieldName);
    }
    find('#plots').innerHTML = chartsHtml;
    drive(runInfo, row.t);
    showEnergy(row, runInfo.done);
    let peak = Math.max(row.T);
    for (const point of runInfo.rows) {
        peak = Math.max(peak, point.T);
    }
    const warnings = limitMessages(runInfo.mission, peak, row.work);
    if (runInfo.warning) {
        warnings.push(runInfo.warning + ' This sample is outside the teaching model’s range. Try a larger tank, lower airflow, stronger cooling, or a shorter run.');
    }
    const warning = find('#limitwarning'), warningText = warnings.join(' ');
    warning.hidden = !warnings.length;
    if (warning.textContent !== warningText) {
        warning.textContent = warningText;
    }
    let message;
    if (runInfo.play) {
        message = runningMessage(runInfo);
    } else {
        message = runInfo.msg;
    }
    if (find('#message').textContent !== message) {
        find('#message').textContent = message;
    }
    let outlet;
    if (Number.isFinite(row.out) && Number.isFinite(row.p) && validSetting('inlet', settings.inlet)) {
        outlet = Math.max(row.p, settings.inlet);
    } else {
        outlet = null;
    }
    find('#balance').textContent = 'Inlet ' + value(validSetting('inlet', settings.inlet) ? settings.inlet: null, 1, 'kPa abs') +
        ' / ' + value(validSetting('inlet_temp', settings.inlet_temp) ? settings.inlet_temp: null, 1, 'K') +
        ' · Discharge ' + value(outlet, 1, 'kPa abs') + ' / ' + value(row.out, 1, 'K') + ' · Heat into receiver ' +
        value(row.heat, 1, 'W') + ' · Tank energy residual ' + row.residual.toExponential(2) + ' J.';
    let goText = 'Start';
    if (runInfo.play) {
        goText = 'Pause';
    } else if (runInfo.state) {
        goText = 'Resume';
    }
    find('#go').textContent = goText;
    find('#go').disabled = runInfo.done;
    find('#compress').textContent = 'Compressor ' + (runInfo.on ? 'on': 'off');
    find('#compress').disabled = runInfo.done;
    find('#compress').setAttribute('aria-pressed', String(runInfo.on));
    find('#save').disabled = !runInfo.done || runInfo.saved;
    for (const settingName of Object.keys(settingLabels)) {
        const locked = runInfo.done || (runInfo.mission && !choices(runInfo.mission).includes(settingName)) || ((runInfo.state || runInfo.play) && !live.includes(settingName));
        find('#n_' + settingName).disabled = !!locked;
        find('#s_' + settingName).disabled = !!locked;
    }
    const preview = !!runInfo.mission && !runInfo.state && !runInfo.play;
    visual = {
        row,
        p: settings,
        running: runInfo.play,
        time: row.t,
        mission: runInfo.mission,
        on: runInfo.on && runInfo.play,
        preview
    };
    if (runInfo.mission) {
        missionDrawing(runInfo, row, preview);
    }
}

function problem() {
    for (const settingName of Object.keys(settingLabels)) {
        const [lo, hi] = bounds(settingName), v = currentRun.p[settingName];
        if (!validSetting(settingName, v)) {
            return 'Enter ' + settingLabels[settingName] + ' between ' + lo + ' and ' + hi + '.';
        }
    }
    return '';
}

function runningMessage(runInfo) {
    if (!runInfo.on) {
        return 'Compressor off. The tank can still exchange heat with the room.';
    }
    if (runInfo.p.flow === 0) {
        return 'No airflow. The tank can still exchange heat with the room.';
    }
    return 'Charging run in progress.';
}

function recordSettings(runInfo, time, now) {
    // save the settings Python actually used for this step
    const last = runInfo.changes.at(-1);
    let changed = !last;
    if (last) {
        for (const settingName of Object.keys(now)) {
            if (now[settingName] !== last[settingName]) {
                changed = true;
                break;
            }
        }
    }
    if (changed) {
        runInfo.changes.push({ t: time, ...now });
    }
}

// ask Python for a little at a time so the controls still work
async function toggle() {
    const runInfo = currentRun;
    if (pauseRun(runInfo)) {
        refresh();
        return
    }
    const err = problem();
    if (err) {
        runInfo.msg = err;
        refresh();
        return
    }
    const id = ++runRequest;
    runInfo.play = true;
    runInfo.msg = runningMessage(runInfo);
    refresh();
    try {
        if (!runInfo.state) {
            const start = { ...runInfo.p, on: runInfo.on };
            const a = await api('start', { p: { ...runInfo.p, flow: runInfo.on ? runInfo.p.flow: 0 } });
            if (id !== runRequest) {
                return;
            }
            runInfo.setup = start;
            runInfo.state = a.state;
            runInfo.rows = [a.row];
        }
        while (id === runRequest && runInfo.play) {
            const err = problem();
            if (err) {
                pauseRun(runInfo, err);
                refresh();
                break
            }
            // start the next request where the last set of readings ended
            const time = runInfo.rows.at(-1).t;
            const now = { flow: runInfo.p.flow, cooling: runInfo.p.cooling, on: runInfo.on };
            const result = await api('step', {
                p: { ...runInfo.p, flow: now.on ? now.flow: 0 },
                state: runInfo.state,
                seconds: Math.min(runInfo.p.duration - time, runInfo.speed * .1),
                target: runInfo.mission ? runInfo.mission[2]: 0,
                free_play: !runInfo.mission
            });
            if (id !== runRequest) {
                return;
            }
            recordSettings(runInfo, time, now);
            runInfo.state = result.state;
            for (const row of result.rows) {
                // python starts each batch at zero, but the graph needs total time
                row.t += time;
                runInfo.rows.push(row)
            }
            const end = runInfo.rows.at(-1), missionInfo = runInfo.mission;
            if (result.warning || end.t >= runInfo.p.duration - 1e-7 || (missionInfo && end.p >= missionInfo[2] - 1e-7)) {
                runInfo.done = true;
                runInfo.play = false;
                runInfo.warning = result.warning || '';
                let peak = - Infinity;
                for (const point of runInfo.rows) {
                    peak = Math.max(peak, point.T);
                }
                const reasons = [];
                let summary;
                if (missionInfo) {
                    // check pressure, time, temperature and the work limit if there is one
                    if (end.p < missionInfo[2] - 1e-7) {
                        reasons.push('Pressure fell ' + (missionInfo[2] - end.p).toFixed(1) + ' kPa short at the deadline.');
                    }
                    for (const reason of limitMessages(missionInfo, peak, end.work)) {
                        reasons.push(reason);
                    }
                    runInfo.success = reasons.length === 0;
                    runInfo.resultDetail = reasons.join(' ');
                    if (runInfo.success) {
                        runInfo.outcome = 'Mission passed';
                        summary = 'Mission complete.';
                    } else {
                        runInfo.outcome = 'Mission missed';
                        summary = runInfo.outcome + '. ' + runInfo.resultDetail + ' ' + retry[missionIndex];
                    }
                } else {
                    runInfo.success = false;
                    runInfo.resultDetail = runInfo.warning;
                    runInfo.outcome = 'Free play complete';
                    if (runInfo.warning) {
                        runInfo.outcome = 'Stopped outside model range';
                    }
                    summary = runInfo.outcome + '.';
                }
                runInfo.msg = summary + ' Fill time ' + end.t.toFixed(1) + ' s · peak ' + peak.toFixed(1) +
                    ' K · shaft energy ' + end.work.toFixed(2) + ' kJ.';
            }
            refresh();
            if (runInfo.play) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }
    } catch (e) {
        if (runRequest === id) {
            pauseRun(runInfo, e.message);
            refresh()
        }
    }
}

// save the settings with the run so they show up in compare
function saveRun() {
    const runInfo = currentRun, label = (runInfo.mission ? runInfo.mission[0]: 'Free play') + ' #' + (savedRuns.length +
        1);
    const last = runInfo.rows.at(-1);
    const energy = {
        volume: runInfo.p.volume,
        efficiency: runInfo.p.efficiency,
        netheat: last.netheat,
        enthalpy: last.enthalpy,
        stored: last.stored
    };
    // only save what the comparison needs
    const savedRows = [];
    for (const row of runInfo.rows) {
        savedRows.push({
            t: row.t,
            p: row.p,
            T: row.T,
            m: row.m,
            power: row.power,
            work: row.work
        });
    }
    savedRuns.push({
        label,
        energy,
        rules: 2,
        mission: runInfo.mission?.[0],
        success: runInfo.success,
        setup: runInfo.setup,
        changes: runInfo.changes,
        outcome: runInfo.outcome,
        resultDetail: runInfo.resultDetail,
        rows: savedRows
    });
    runInfo.saved = true;
    runInfo.msg += ' Saved as ' + label + '.';
    try {
        localStorage.setItem('airtank-runs-v1', JSON.stringify(savedRuns))
    } catch {
        runInfo.msg += ' Browser storage is full. This run is available for this session.'
    }
    // start the comparison with the last two saved runs
    if (savedRuns.length >= 2) {
        selection = [savedRuns.length - 2, savedRuns.length - 1];
    }
    refresh();
}

function runOutcome(runInfo) {
    return runInfo.outcome || (runInfo.mission ? (runInfo.success ? 'Mission passed': 'Mission missed'): 'Free play complete');
}

function runSetup(runInfo, color) {
    const missionInfo = labSettings.missions.find(missionInfo => missionInfo[0] === runInfo.mission);
    let goal;
    if (missionInfo) {
        goal = '<p>' + missionGoal(missionInfo) + '</p>';
    } else {
        goal = '';
    }
    const first = runInfo.setup;
    let settings;
    if (first) {
        settings = '<dl>' + Object.entries(settingLabels).map(([key, label]) => '<dt>' + label + '</dt><dd>' +
            (first[key] ?? '—') + '</dd>').join('') +
            '<dt>Compressor at Start</dt><dd>' + (first.on ? 'On': 'Off') + '</dd></dl>';
    } else {
        settings = '<p>This older run did not record its starting settings.</p>';
    }
    let changes;
    if (runInfo.changes?.length) {
        changes = '<h4>Controls used during the run</h4><p>Changes take effect at the times shown. Airflow into the tank is zero while the compressor is off.</p>' +
            '<div class="tablewrap"><table><thead><tr><th>From (s)</th><th>Set airflow (kg/s)</th><th>Cooling UA (W/K)</th><th>Compressor</th></tr></thead><tbody>' +
            runInfo.changes.map(c => '<tr><td>' + value(c.t, 2) + '</td><td>' + String(c.flow) + '</td><td>' +
            String(c.cooling) + '</td><td>' + (c.on ? 'On': 'Off') + '</td></tr>').join('') + '</tbody></table></div>';
    } else {
        changes = '';
    }
    return '<details class="runsetup"><summary>' + color + ' run · Setup and changes</summary><h3>' +
        runInfo.label + '</h3>' +
        '<p><strong>' + runOutcome(runInfo) + '</strong>' + (runInfo.resultDetail ? ' · ' + runInfo.resultDetail: '') +
        '</p>' + goal + settings + changes + '</details>';
}

// check that both runs have a value before subtracting
function comparisonTable(pair) {
    // older runs have the graphs but might be missing energy totals
    const columns = [];
    for (const runInfo of pair) {
        const end = runInfo.rows.at(-1);
        let peak = - Infinity;
        let peakPower = - Infinity;
        for (const row of runInfo.rows) {
            peak = Math.max(peak, row.T);
            peakPower = Math.max(peakPower, row.power);
        }
        columns.push({
            ...runInfo.energy,
            time: end.t,
            p: end.p,
            T: end.T,
            m: end.m,
            work: end.work,
            peak: peak,
            power: peakPower / 1000
        });
    }
    const fields = [
        ['time', 'Run time (s)', 2],
        ['p', 'Final pressure (kPa abs)', 2],
        ['T', 'Final temperature (K)', 2],
        ['peak', 'Peak temperature (K)', 2],
        ['m', 'Final mass (kg)', 4],
        ['volume', 'Receiver volume (m³)', 3],
        ['efficiency', 'Compressor isentropic efficiency', 3],
        ['power', 'Peak shaft power (kW)', 3],
        ['work', 'Shaft work supplied (kJ)', 2],
        ['enthalpy', 'Incoming enthalpy (kJ)', 2],
        ['netheat', 'Net heat into receiver (kJ)', 2],
        ['stored', 'Change in stored energy (kJ)', 2]
    ];
    let rows = '';
    for (const [key, label, digits] of fields) {
        const blue = columns[0][key];
        const amber = columns[1][key];
        let difference = null;
        if (Number.isFinite(blue) && Number.isFinite(amber)) {
            difference = amber - blue;
        }
        rows += '<tr><th scope="row">' + label + '</th>';
        for (const number of[blue, amber, difference]) {
            rows += '<td>' + value(number, digits) + '</td>';
        }
        rows += '</tr>';
    }
    let outcome = '<tr><th scope="row">Run outcome</th>';
    for (const runInfo of pair) {
        outcome += '<td>' + runOutcome(runInfo) + '</td>';
    }
    outcome += '<td>—</td></tr>';
    return '<div class="tablewrap"><table><thead><tr><th>Quantity</th><th>Blue</th><th>Amber</th><th>Amber − Blue</th></tr></thead><tbody>' +
        outcome + rows + '</tbody></table></div>' +
        (pair.some(runInfo => !runInfo.energy) ? '<p>Older runs show a dash for quantities they did not record.</p>': '');
}

function compare() {
    mainView.innerHTML = title('Compare runs') + '<section class="panel" id="comparison"></section>';
    const box = find('#comparison');
    if (savedRuns.length < 2) {
        box.innerHTML = '<h2>Save two runs</h2><p>Use Save run after a Free play or Mission attempt ends. You have ' +
            savedRuns.length + ' saved.</p>';
        return
    }
    function picker(selectedRun, position) {
        let menu = '<select aria-label="Run ' + (position + 1) + '" data-picker="' + position + '">';
        for (let i = 0; i < savedRuns.length; i++) {
            menu += '<option value="' + i + '" ';
            if (i === selectedRun) {
                menu += 'selected';
            }
            menu += '>' + savedRuns[i].label + '</option>';
        }
        return menu + '</select>';
    }

    // keep the first run blue and the second one orange
    const pair = [savedRuns[selection[0]], savedRuns[selection[1]]];
    const series = [
        { rows: pair[0].rows, color: '#64baff' },
        { rows: pair[1].rows, color: '#ffba75' }
    ];

    let charts = '';
    for (const [key, label, unit] of metrics) {
        charts += graph(label, unit, series, 'Time (s)', 't', key);
    }
    box.innerHTML = '<div class="actions">Blue ' + picker(selection[0], 0) + ' Amber ' + picker(selection[1], 1) +
        '</div><div class="charts">' + charts +
        '</div>' + comparisonTable(pair) +
        '<div class="runsetups">' + runSetup(pair[0], 'Blue') + runSetup(pair[1], 'Amber') + '</div>';
    box.querySelectorAll('select').forEach(element => element.onchange = () => {
        const itemIndex = + element.dataset.picker, other = 1 - itemIndex;
        if (+ element.value === selection[other]) {
            selection[other] = selection[itemIndex];
        }
        selection[itemIndex] = + element.value;
        compare()
    });
    // keep the best run for each mission. first one wins a tie
    const winners = new Map();
    for (const runInfo of savedRuns) {
        if (!runInfo.success || runInfo.rules !== 2) {
            continue;
        }
        const previous = winners.get(runInfo.mission);
        if (!previous || runInfo.rows.at(-1).work < previous.rows.at(-1).work) {
            winners.set(runInfo.mission, runInfo);
        }
    }
    if (winners.size > 0) {
        const results = [];
        for (const runInfo of winners.values()) {
            results.push(runInfo.label + ' (' + runInfo.rows.at(-1).work.toFixed(2) + ' kJ)');
        }
        const section = document.createElement('div');
        section.className = 'note';
        section.textContent = 'Lowest energy by mission · ' + results.join(' · ');
        box.append(section);
    }
}
const questions = {
    flow:['What does a faster fill cost in temperature?', 'At higher flow, the wall has less time to carry heat away. The hotter air reaches the target sooner and at a lower stored mass.'],
    volume:['What happens if the crew fits a larger receiver?', 'At the same starting conditions, a larger receiver needs more air to reach the target. With airflow and wall heat conductance fixed, fill time and shaft work scale with volume in this model. Peak temperature is essentially unchanged.'],
    initial:['How much does a head start help?', 'A precharged receiver already contains more air. The compressor has less filling left to do. The work shown covers this fill only and excludes the earlier precharge.'],
    efficiency:['Does a more efficient compressor also fill faster?', 'A more efficient compressor needs less shaft work per kilogram and delivers cooler air. At the same target pressure, that cooler tank must hold more air, so the fill takes slightly longer.'],
    cooling:['What do you gain and give up by cooling the tank?', 'UA measures how easily heat passes through the tank wall. Increasing it removes more heat during the fill. The receiver stays cooler, but it needs more air to reach 400 kPa. The compressor runs longer. Shaft work excludes fan electricity.']
};

// show one study at a time and keep the others ready
async function studies() {
    mainView.innerHTML = title('Investigations') + '<section class="panel"><h2>Five investigations at the same target pressure</h2><p>Each investigation changes one setting across three fills. All other settings use the Free play defaults. Every fill ends at 400 kPa absolute, even if it takes longer than a mission deadline.</p><div class="actions">' +
        button('sweep', 'Run 15 fills', true) + '</div><div id="results"></div></section>';
    function results() {
        if (!studyResults) {
            return;
        }
        const keys = [];
        const rows = [];
        for (const result of studyResults) {
            if (!keys.includes(result.key)) {
                keys.push(result.key);
            }
            if (result.key === studyName) {
                rows.push(result);
            }
        }
        const first = rows[0];
        const last = rows.at(-1);
        const summary = 'From the lowest to highest setting, fill time changes from ' + first.time.toFixed(1) +
            ' to ' + last.time.toFixed(1) + ' s and peak temperature from ' + first.peak.toFixed(1) +
            ' to ' + last.peak.toFixed(1) + ' K.';

        let options = '';
        for (const settingName of keys) {
            let selected = '';
            if (settingName === studyName) {
                selected = 'selected';
            }
            options += '<option value="' + settingName + '" ' + selected + '>' + settingLabels[settingName] +
                '</option>';
        }

        let charts = '';
        const chartNames = [['time', 'Fill time', 's'], ['peak', 'Peak temperature', 'K'], ['work', 'Shaft energy', 'kJ']];
        for (const [key, label, unit] of chartNames) {
            charts += graph(label, unit, [{ rows, color: '#6dc2ff' }], settingLabels[studyName], 'value', key);
        }

        let tableRows = '';
        for (const result of rows) {
            let setting = String(result.value);
            if (result.value === labSettings.defaults[studyName]) {
                setting += ' (baseline)';
            }
            tableRows += '<tr><td>' + setting + '</td><td>' + result.time.toFixed(2) + '</td><td>' +
                result.peak.toFixed(2) + '</td><td>' + result.mass.toFixed(4) + '</td><td>' +
                result.work.toFixed(2) + '</td></tr>';
        }
        find('#results').innerHTML = '<select aria-label="Study parameter" id="studykey">' + options +
            '</select><h3>' + questions[studyName][0] + '</h3><p>' + summary + ' ' + questions[studyName][1] +
            '</p><div class="charts">' + charts + '</div><div class="tablewrap"><table><tr><th>' +
            settingLabels[studyName] + '</th><th>Fill time (s)</th><th>Peak temperature (K)</th><th>Final mass (kg)</th><th>Shaft work (kJ)</th></tr>' +
            tableRows + '</table></div>';
        find('#studykey').onchange = e => {
            studyName = e.target.value;
            results()
        };
    }
    results();
    find('#sweep').onclick = async () => {
        try {
            find('#sweep').disabled = true;
            studyResults = await api('studies');
            if (currentTab === 4) {
                results();
                find('#sweep').disabled = false
            }
        } catch (e) {
            notice(e.message);
            if (currentTab === 4) {
                find('#sweep').disabled = false
            }
        }
    };
}

// put each result next to the value it should match
function validation() {
    mainView.innerHTML = title('Validation') + '<section class="panel"><h2>Does the model conserve mass and energy?</h2><p>Start with a 30-second fill at the default settings. The tests also include an ideal insulated fill and a separate hose discharge. Each check compares a calculated value with a reference and states how close they must be.</p><div class="actions">' +
        button('check', 'Run checks', true) + '</div><div id="checks"></div></section>';
    function display() {
        if (!checks) {
            return;
        }
        let passed = 0;
        let rows = '';
        for (const check of checks) {
            let statusClass = 'warn';
            let status = 'Review';
            if (check.error < check.tolerance) {
                passed++;
                statusClass = 'pass';
                status = 'Pass';
            }

            // check whether the error is a fraction or has units
            let difference;
            let limit;
            if (check.relative) {
                difference = (100 * check.error).toExponential(2) + '%';
                limit = (100 * check.tolerance).toPrecision(2) + '%';
            } else {
                difference = check.error.toExponential(2) + ' ' + check.unit;
                limit = check.tolerance.toExponential(1) + ' ' + check.unit;
            }
            rows += '<tr><td><strong>' + check.name + '</strong><p>' + check.reason + '</p></td><td>' +
                check.model.toPrecision(8) + ' ' + check.unit + '</td><td>' +
                check.reference.toPrecision(8) + ' ' + check.unit + '</td><td>' +
                difference + '</td><td>' + limit + '</td><td class="' + statusClass + '">' +
                status + '</td></tr>';
        }
        find('#checks').innerHTML = '<h3>' + passed + ' of ' + checks.length + ' checks within tolerance</h3><p>Errors use the full calculation precision. A pass shows agreement with the stated balance, formula or numerical reference for this case. Predicting a real compressor would also require measured data.</p><div class="tablewrap"><table><tr><th>Check and reasoning</th><th>Simulation</th><th>Reference</th><th>Difference</th><th>Allowed difference</th><th>Result</th></tr>' +
            rows + '</table></div>';
    }
    display();
    find('#check').onclick = async () => {
        try {
            checks = await api('validation');
            if (currentTab === 5) {
                display()
            }
        } catch (e) {
            notice(e.message)
        }
    };
}

async function boot() {
    try {
        labSettings = await api('setup');
        // wait for the settings before adding the tabs
        const nav = find('nav');
        let tabButtons = '';
        for (const tabName of tabs) {
            tabButtons += '<button>' + tabName + '</button>';
        }
        nav.innerHTML = tabButtons;
        for (let tabIndex = 0; tabIndex < nav.children.length; tabIndex++) {
            nav.children[tabIndex].onclick = function () {
                openTab(tabIndex);
            };
        }
        openTab(0)
    } catch (e) {
        notice(e.message)
    }
}
boot();
