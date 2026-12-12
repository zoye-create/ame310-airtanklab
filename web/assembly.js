// line up the openings at y = 45 in each cutaway
const benchStyles = `<defs>
 <linearGradient id="machined" x2="0" y2="1"><stop stop-color="#4e6473"/><stop offset=".18" stop-color="#ccd9dc"/><stop offset=".36" stop-color="#778c96"/><stop offset=".54" stop-color="#d9e4e4"/><stop offset=".76" stop-color="#798e99"/><stop offset="1" stop-color="#31404a"/></linearGradient>
 <linearGradient id="bronze" x2="0" y2="1"><stop stop-color="#735034"/><stop offset=".23" stop-color="#e3c296"/><stop offset=".52" stop-color="#98683e"/><stop offset=".76" stop-color="#c39a65"/><stop offset="1" stop-color="#60432f"/></linearGradient>
 <pattern id="sectionmetal" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#627c89"/><path d="M-1 1l2-2M0 4l4-4m-1 5 2-2" stroke="#b2c7ce" stroke-width=".85"/></pattern>
 </defs>`;
const portUse = ['Suction → discharge', 'Seat → spring', 'Inlet → storage', 'Closed during fill', 'Service outlet'];
const detailLabel = ['Piston and crank', 'Spring-loaded poppet', 'Gauge · 0–250 kPa abs', 'Closed ball bore', 'Quick coupling'];
const labelPoints = [[153, 91], [349, 105], [499, 70], [734, 99], [938, 118]];

function union(x) {
    return '<g transform="translate(' + x + ' 0)"><path d="M-5 37l3-3h6l2 4v15l-3 3h-6l-2-4z" fill="url(#machined)" stroke="#495d66"/><path d="M-2 36v18m5-18v18" stroke="#aebec5" stroke-width="1"/></g>';
}

function benchPart(itemIndex) {
    const metal = 'url(#machined)', cut = 'url(#sectionmetal)';
    if (itemIndex === 0) {
        // draw one compressor fin at a time
        let fins = '';
        for (let fin = 0; fin < 6; fin++) {
            fins += '<path d="M44 ' + (13 + fin * 4) + 'h34" stroke="#9dabb1" stroke-width="2"/>';
        }
        return `<path d="M4 78h112v7H4z" fill="${metal}"/><rect x="9" y="45" width="30" height="27" rx="6" fill="${metal}"/><path d="M13 48v20m5-22v24m5-24v24m5-24v24" stroke="#415964" stroke-width="2"/>
   <path d="M0 45h7V10h46m15 0h35v35h17" stroke="#283c47" stroke-width="7" fill="none"/><path d="M0 45h7V10h46m15 0h35v35h17" stroke="#b1c4c9" stroke-width="3.5" fill="none"/>
   <rect x="46" y="6" width="30" height="41" rx="3" fill="${cut}" stroke="#b1c3ca"/>${fins}<path d="M52 12h18v33H52z" fill="#142c3b"/>
   <path d="M40 46l14-8h16l15 8 6 22-10 8H44l-9-11z" fill="${cut}" stroke="#a3b1b9"/><circle cx="61" cy="60" r="15" fill="#1d333f"/>
   <g class="piston"><path d="M53 22h16v8H53z" fill="${metal}"/><path d="M53 24h16" stroke="#24353d"/></g><path class="conrod" d="M61 30L66 60" stroke="#c3ccd0" stroke-width="4"/><circle cx="61" cy="60" r="3" fill="#929fa4"/>
   <path d="M10 74v5m22-5v5m48-5v5" stroke="#6b8793" stroke-width="5"/>${union(112)}`;
    }
    if (itemIndex === 1) {
        return `<path d="M0 38h23l12-9h48l13 9h24v15H96l-13 9H35l-12-9H0Z" fill="url(#bronze)" stroke="#b69a74"/><path d="M12 42h19l8-6h43l9 6h18v7H91l-9 7H39l-8-7H12z" fill="#132b38"/><path d="M38 36l8 6m-8 13 8-7" stroke="#d7bd91" stroke-width="3"/><g class="poppet"><path d="M46 39q8-2 9 6t-9 7z" fill="${metal}"/><path d="M54 45h23" stroke="#a9bcc1" stroke-width="3"/></g><path d="M58 46l3-7 4 13 4-13 4 13 4-13 4 7" fill="none" stroke="#e3cfb2" stroke-width="1.7"/>${union(9)}${union(111)}`;
    }
    if (itemIndex === 2) {
        return `<path d="M20 68l-5 10h18l4-9m49 0 4 9h17l-6-11" fill="${metal}"/><path d="M-7 41h15v9H-7m120-9h15v9h-15" fill="${metal}"/><rect x="0" y="17" width="120" height="56" rx="26" fill="url(#vessel)" stroke="#c1d1d5"/>
 <path d="M18 22q-10 23 0 46m84-46q10 23 0 46" stroke="#576e7a" fill="none"/><rect x="19" y="27" width="82" height="37" rx="15" fill="${cut}"/><rect x="23" y="30" width="74" height="31" rx="13" fill="#0f2939"/>
 <path d="M44 18V9m23 9V7" stroke="#a6b6bd" stroke-width="4"/><circle cx="44" cy="3" r="13" fill="${metal}"/><circle cx="44" cy="3" r="10" fill="#e8ece5"/><path d="M37 7l-1 1m1-9-2-1m9-5v2m7 4 2-1m-2 9 2 1" stroke="#354e5a"/><path class="needle" d="M44 3l-7 5" stroke="#bd463a" stroke-width="1.8"/><circle cx="44" cy="3" r="1.6" fill="#344a55"/><path d="M65 7v-7h5v7" fill="#929ca4"/>`;
    }
    if (itemIndex === 3) {
        return `<path d="M0 38h23l17-9h40l17 9h23v15H97l-17 9H40l-17-9H0z" fill="url(#bronze)" stroke="#c7a979"/><path d="M13 42h90v8H13z" fill="#183240"/><circle cx="60" cy="45" r="14" fill="${metal}" stroke="#ccb58e" stroke-width="3"/><ellipse class="ballbore" cx="60" cy="45" rx="4" ry="12" fill="#263c47"/><path d="M60 29V13" stroke="#cfbb98" stroke-width="5"/><rect class="valvehandle" x="50" y="6" width="21" height="8" rx="3" fill="#4985b2" stroke="#96b7c9"/>${union(10)}${union(111)}`;
    }
    const coil = 'M15 45h7q9 0 12 9c13 33-14 34-12 10s17-36 23-12 0 37-8 29 3-47 14-43 17 42 6 44-12-25-4-38 14-6 19 10 10 20 16 8l8-16';
    return `<path class="hosepath" d="${coil}" fill="none" stroke="#122432" stroke-width="8"/><path d="${coil}" fill="none" stroke="#33789a" stroke-width="5"/><path d="${coil}" fill="none" stroke="#80afba" stroke-width="1.2"/><path d="M0 40h19v10H0m92-7 17-9 4 8-17 9z" fill="${metal}"/>${union(8)}`;
}

// put the parts, labels and pipes on the bench
function technicalBench() {
    let equipment = '';
    let callouts = '';
    for (let partIndex = 0; partIndex < parts.length; partIndex++) {
        equipment += stationPart(partIndex);
        // wait until the part is in place to show its label
        if (placed.has(partIndex)) {
            const x = partPositions[partIndex] + 60;
            const [endX, endY] = labelPoints[partIndex];
            let labelClass = '';
            if (partIndex === 3) {
                labelClass = 'valvelabel';
            }
            callouts += '<path d="M' + x + ' 35v9L' + endX + ' ' + endY +
                '" fill="none" stroke="#7494a5" stroke-width="1"/><circle cx="' + endX +
                '" cy="' + endY + '" r="2" fill="#a2c8db"/><text class="' + labelClass +
                '" x="' + x + '" y="29" text-anchor="middle" fill="#c6dce7" font-size="12">' +
                detailLabel[partIndex] + '</text>';
        }
    }

    // draw each pipe in three layers for the shadow and highlight
    const ends = [[25, 95], [215, 285], [405, 455], [575, 675], [795, 838]];
    let pipes = '';
    for (const [start, end] of ends) {
        pipes += '<g><path d="M' + start + ' 112H' + end +
            '" stroke="#263c47" stroke-width="11"/><path d="M' + start + ' 110H' + end +
            '" stroke="#8fa7b2" stroke-width="6"/><path d="M' + start + ' 108H' + end +
            '" stroke="#d8e4e4" stroke-width="1"/></g>';
    }
    return '<svg role="group" aria-label="Sectioned compressor assembly with interactive component ports" viewBox="0 0 1040 218">' +
        drawingStyles + benchStyles + '<rect width="1040" height="218" fill="url(#grid)"/>' + pipes +
        equipment +
        callouts + '<g id="energyflow" fill="#ffca80" font-size="10"></g><g id="particles" pointer-events="none"></g></svg>';
}
