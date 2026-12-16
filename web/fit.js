/* Mission-specific cutaway workbench. Each kit lists its actual four
   components from left to right on an exploded service schematic. */
globalThis.Fitting = (() => {
  const kits = {};
  function kit(id, title, parts, lead, port, task, why) {
    kits[id] = { title, parts: parts.map((x) => x.split("|")), lead, port, task, why };
  }
  kit(
    1,
    "Hangar lift",
    ["barrel|Air cylinder", "piston|Piston", "rod|Lift rod", "stop|Door bracket"],
    "Pressure tap",
    0,
    "Connect the pressure tap to the chamber that holds the trapped air.",
    "The gas pressure acts on the piston face. The rod carries that force to the door.",
  );
  kit(
    2,
    "Runway actuator",
    ["stop|Lower stops", "piston|Piston", "coil|Load spring", "cap|Upper stops"],
    "Contact switch",
    2,
    "Wire the contact switch to the element that first compresses halfway through the stroke.",
    "The spring starts compressing at 1.5 m³. Pressure then rises with volume until the upper stops engage.",
  );
  kit(
    3,
    "Steam lift",
    ["boiler|Steam cylinder", "stop|Lift stops", "piston|Piston", "coil|Load spring"],
    "Heat supply",
    0,
    "Connect the heat supply to the part holding the liquid and vapor.",
    "Heating raises pressure at fixed volume first. Work starts when the piston lifts off its stops.",
  );
  kit(
    4,
    "Condenser skid",
    ["valve|Steam inlet", "tubes|Cooling tubes", "drain|Condensate trap", "pump|River pump"],
    "Speed control",
    3,
    "Connect the river flow control to the component that drives cooling water.",
    "Higher river flow spreads the same heat load over more water and limits its temperature rise.",
  );
  kit(
    5,
    "Steam blending manifold",
    ["valve|Steam valve", "feed|Liquid feed", "fan|Mixer fan", "tank|Mixing chamber"],
    "Motor cable",
    2,
    "Route electrical power to the rotating part that adds work to the mixture.",
    "The fan supplies work to the fluid. Both inlet streams carry enthalpy into the chamber.",
  );
  kit(
    6,
    "Rankine power loop",
    ["pump|Feedwater pump", "boiler|Boiler", "turbine|Steam turbine", "tubes|Condenser"],
    "Generator shaft",
    2,
    "Couple the generator to the device that produces shaft work in the loop.",
    "The turbine supplies work. Subtract pump input for net power. The condenser returns liquid to the pump.",
  );
  kit(
    7,
    "Door pressure reserve",
    ["feed|Supply line", "valve|Fill valve", "tank|Air receiver", "gauge|Pressure gauge"],
    "Isolation relay",
    1,
    "Connect the shutoff relay to the component that stops mass from entering during cooling.",
    "Once the valve shuts, the trapped air cools at fixed mass and volume. Pressure falls with temperature.",
  );
  kit(
    8,
    "Insulated oxygen supply",
    ["valve|Supply valve", "tank|Oxygen tank", "lag|Insulation", "probe|Temperature probe"],
    "Sensor lead",
    3,
    "Connect the cutoff monitor to the sensor that reads the stored gas temperature.",
    "The insulated fill admits enthalpy with the gas. The probe reads the final tank state.",
  );
  kit(
    9,
    "Wind tunnel reservoir",
    ["feed|Air inlet", "tank|Rigid tank", "heater|Resistor", "probe|Thermal probe"],
    "Power cable",
    2,
    "Wire the supply to the element that adds electrical work without adding mass.",
    "The resistor raises stored energy. Switch it off and close the inlet before cooling.",
  );
  kit(
    10,
    "Jet compressor train",
    ["scoop|Intake", "diffuser|Diffuser", "compressor|Compressor", "motor|Drive motor"],
    "Motor shaft",
    2,
    "Couple the motor to the component that requires shaft work to raise air pressure.",
    "The diffuser slows the flow without shaft work. The compressor needs work from the motor.",
  );
  kit(
    11,
    "Anti-ice intake",
    ["scoop|Ram inlet", "heater|Inlet heater", "diffuser|Diffuser", "probe|Exit probe"],
    "Anti-ice bus",
    1,
    "Route power to the element that transfers heat into the ram air.",
    "Both the heat input and the decrease in kinetic energy increase the air enthalpy.",
  );
  kit(
    12,
    "Auxiliary jet",
    ["tank|Gas supply", "valve|Feed valve", "probe|Inlet probe", "nozzle|Nozzle"],
    "Velocity pickup",
    3,
    "Mount the velocity pickup on the device that converts enthalpy into exit speed.",
    "The nozzle converts the gas enthalpy drop into kinetic energy without shaft work.",
  );
  kit(
    13,
    "Race engine",
    ["injector|Pressure injector", "piston|Piston crown", "rod|Connecting rod", "crank|Crankshaft"],
    "Output coupling",
    3,
    "Connect the transmission to the rotating output shaft, after the connecting rod.",
    "Expansion pushes the piston. The rod turns the crankshaft, delivering work to the transmission.",
  );
  kit(
    14,
    "Jetfoil water drive",
    ["scoop|Water intake", "pump|Water pump", "motor|Pump drive", "nozzle|Jet nozzle"],
    "Drive shaft",
    1,
    "Connect the drive shaft to the device that adds mechanical energy to the water.",
    "The pump adds shaft work. The nozzle turns the available flow energy into jet speed.",
  );
  kit(
    15,
    "Lunar hopper",
    ["lag|Insulated tank", "valve|Metering valve", "nozzle|Gas nozzle", "gimbal|Gimbal"],
    "Flow servo",
    1,
    "Connect the flow servo to the part that meters the gas leaving the tank.",
    "The valve controls the mass sent to the nozzle. The nozzle accelerates the discharged gas.",
  );

  const colors = {
    m: ["#304657", "#91acbb", "#e1eaf1", "#8196a1", "#23394b", "#4a667a"],
    s: ["#203444", "#496882", "#1f3543", "#101e28", "#294556"],
    b: ["#07527b", "#21aadb", "#65def1", "#126699", "#0c3f63"],
    a: ["#85300e", "#ea712a", "#ffcb78", "#c9531e", "#70290c"],
    g: ["#124941", "#18aa99", "#83e3c1", "#15766a", "#0f4848"],
  };
  let uid = 0;
  function illustration(kind) {
    const id = "fx" + ++uid,
      p = (k) => (colors[k] ? "url(#" + id + k + ")" : k);
    const defs = Object.entries(colors)
      .map(
        ([key, cs]) =>
          '<linearGradient id="' +
          id +
          key +
          '" x1="0" y1="0" x2="0" y2="1">' +
          cs.map((c, j) => '<stop stop-color="' + c + '" offset="' + j / (cs.length - 1) + '"/>').join("") +
          "</linearGradient>",
      )
      .join("");
    const edge = "#192e3b",
      high = "#deedf3";
    const box = (x, y, w, h, c = "m", r = 2) =>
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      r +
      '" fill="' +
      p(c) +
      '" stroke="' +
      edge +
      '" stroke-width="1.1"/>';
    const dot = (x, y, r, c = "m") =>
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="' +
      r +
      '" fill="' +
      p(c) +
      '" stroke="' +
      edge +
      '" stroke-width="1"/>';
    const path = (d, c = "m", stroke = edge, w = 1.2) =>
      '<path d="' +
      d +
      '" stroke="' +
      stroke +
      '" stroke-linejoin="round" stroke-linecap="round" stroke-width="' +
      w +
      '" fill="' +
      p(c) +
      '"/>';
    const repeat = (n, fn) => Array.from({ length: n }, (_, j) => fn(j)).join("");
    const flange = (x, y = 50, h = 48) =>
      box(x, y - h / 2, 9, h) + dot(x + 4.5, y - h / 2 + 5, 2, "s") + dot(x + 4.5, y + h / 2 - 5, 2, "s");
    const tube = (c = "m") => box(8, 39, 152, 22, c) + flange(17, 50, 39) + flange(142, 50, 39);
    const hand = (x, y, n) => '<g transform="translate(' + x + " " + y + ") rotate(" + n + ')">';
    const wheel = (x, y, r) =>
      dot(x, y, r + 5) +
      dot(x, y, r, "s") +
      repeat(
        10,
        (j) =>
          hand(x, y, j * 36) +
          path("M-2 -4 Q-8 -17 0 -" + (r - 1) + " L9 -" + (r - 3) + " Q2 -15 3 -3Z") +
          "</g>",
      ) +
      dot(x, y, 8, "a") +
      dot(x, y, 4);
    let a = "";
    switch (kind) {
      case "barrel":
      case "boiler":
        a =
          box(20, 21, 115, 58, kind === "boiler" ? "a" : "b", 9) +
          flange(25, 50, 71) +
          box(114, 16, 22, 68, "m", 5) +
          path("M48 32H119V68H48Z", "s") +
          box(49, 34, 70, 6, "m") +
          box(49, 60, 70, 6, "m") +
          dot(130, 50, 34) +
          dot(130, 50, 27, "s") +
          dot(130, 50, 19, "#0b1b23") +
          repeat(8, (j) => hand(130, 50, 45 * j) + dot(0, 30, 2, "s") + "</g>");
        break;
      case "piston":
        a =
          box(42, 17, 86, 66, "m", 8) +
          box(36, 14, 18, 72, "m", 4) +
          repeat(3, (j) => box(57 + j * 6, 17, 4, 66, "s", 0)) +
          box(76, 23, 45, 7, "a") +
          dot(99, 51, 18) +
          dot(99, 51, 13, "s") +
          dot(99, 51, 8, "a") +
          dot(99, 51, 5, "s") +
          box(77, 71, 43, 7, "s");
        break;
      case "rod":
        a =
          path("M30 30L131 39V61L30 70Z") +
          box(54, 44, 63, 12, "s", 5) +
          dot(40, 50, 30) +
          dot(40, 50, 21, "a") +
          dot(40, 50, 16, "s") +
          dot(130, 50, 20) +
          dot(130, 50, 13, "a") +
          dot(130, 50, 9, "s");
        break;
      case "coil":
        a =
          repeat(7, (j) => path("M" + (33 + j * 14) + " 25l12 50", "none", "#2e4c60", 7)) +
          repeat(
            8,
            (j) =>
              path("M" + (24 + j * 14) + " 75q-6 -5 8 -50", "none", "#264150", 11) +
              path("M" + (24 + j * 14) + " 75q-6 -5 8 -50", "none", "m", 8),
          ) +
          flange(12, 50, 70) +
          flange(146, 50, 70);
        break;
      case "stop":
      case "cap":
        a =
          box(22, 28, 124, 47, "s", 5) +
          box(28, 37, 112, 29, "m") +
          box(23, 24, 13, 55, "m") +
          box(132, 24, 13, 55, "m") +
          repeat(
            2,
            (j) => box(50 + 48 * j, 16, 20, 68, kind === "cap" ? "b" : "a") + dot(60 + 48 * j, 51, 6, "s"),
          );
        break;
      case "tubes":
      case "lag":
        a =
          box(17, 18, 134, 64, "m", 27) +
          box(34, 25, 100, 50, "s") +
          repeat(7, (j) =>
            kind === "lag"
              ? box(38 + 13 * j, 21, 11, 58, "b", 5)
              : box(33, 26 + j * 7, 102, 6, j % 2 ? "a" : "b", 2),
          ) +
          flange(24, 50, 62) +
          flange(135, 50, 62);
        break;
      case "valve":
        a =
          tube() +
          box(80, 18, 9, 27) +
          box(55, 12, 59, 10, "a", 5) +
          box(67, 28, 35, 11, "s") +
          dot(84, 51, 22) +
          dot(84, 51, 16, "s") +
          path("M73 41L95 61V41L73 61Z", "a");
        break;
      case "drain":
      case "tank":
        a =
          tube() +
          box(21, 19, 126, 62, kind === "tank" ? "b" : "g", 30) +
          flange(46, 50, 64) +
          flange(113, 50, 64) +
          box(63, 26, 42, 5, "#c5e9f3") +
          (kind === "drain" ? box(72, 76, 24, 14) + box(65, 88, 38, 7, "s") : "");
        break;
      case "pump":
      case "fan":
        a =
          kind === "pump"
            ? box(88, 17, 60, 20, "b") + flange(141, 27, 36) + box(71, 42, 40, 44, "s") + wheel(78, 50, 31)
            : box(45, 12, 78, 76, "s", 12) +
              wheel(84, 50, 32) +
              repeat(4, (j) => hand(84, 50, j * 90) + dot(32, 32, 3) + "</g>");
        break;
      case "motor":
        a =
          tube() +
          box(33, 20, 93, 60, "b", 10) +
          box(44, 16, 32, 10, "s") +
          repeat(6, (j) => box(41, 30 + j * 7, 76, 4, "m", 1)) +
          flange(28, 50, 60) +
          flange(120, 50, 60) +
          box(43, 79, 67, 6);
        break;
      case "turbine":
      case "compressor":
        a =
          box(11, 44, 146, 12) +
          box(28, 33, 110, 34, "s") +
          repeat(7, (j) => {
            let h = kind === "turbine" ? 32 + j * 7 : 74 - j * 7;
            return (
              box(31 + 16 * j, 50 - h / 2, 12, h, j % 2 ? "a" : "m", 4) +
              path("M" + (34 + 16 * j) + " " + (56 - h / 2) + " l6 7", "none", high, 1.4)
            );
          });
        break;
      case "diffuser":
      case "nozzle":
      case "scoop":
        a =
          (kind === "diffuser" ? '<g transform="translate(168 0) scale(-1 1)">' : "<g>") +
          path("M21 18C80 18 95 37 137 37V63C95 63 80 82 21 82Z", "m") +
          path("M34 24Q80 28 96 38L61 36Z", "s") +
          flange(19, 50, 72) +
          flange(126, 50, 36) +
          box(139, 34, 12, 32, "s") +
          box(42, 20, 10, 60, kind === "scoop" ? "b" : "a") +
          "</g>";
        break;
      case "probe":
      case "gauge":
        a =
          box(88, 45, 68, 10) +
          box(103, 38, 22, 24, "a") +
          flange(101, 50, 33) +
          dot(62, 50, 36) +
          dot(62, 50, 30, "s") +
          repeat(
            13,
            (j) =>
              hand(62, 50, j * 22 - 132) + path("M0 -22V-26", "none", j > 9 ? "#ff9f69" : high, 2) + "</g>",
          ) +
          path("M61 51L76 36", "none", "#ffb364", 3) +
          dot(62, 50, 5) +
          box(51, 64, 22, 5, "#80ddd0");
        break;
      case "heater":
        a =
          box(13, 33, 30, 9) +
          box(13, 58, 30, 9) +
          flange(36, 50, 64) +
          path(
            "M45 32H133Q149 32 149 42Q149 50 136 50H66Q54 50 54 59Q54 68 66 68H149",
            "none",
            "#743717",
            10,
          ) +
          path("M45 32H133Q149 32 149 42Q149 50 136 50H66Q54 50 54 59Q54 68 66 68H149", "none", "a", 6) +
          box(145, 64, 12, 8);
        break;
      case "crank":
        a =
          tube("m") +
          repeat(
            3,
            (j) =>
              hand(49 + j * 35, 50, 180 * (j % 2)) +
              box(-12, -32, 23, 63, "s", 9) +
              box(-13, -32, 26, 18, "m", 6) +
              dot(0, -23, 5, "a") +
              dot(0, 15, 8) +
              "</g>",
          );
        break;
      case "injector":
        a =
          box(12, 40, 34, 20, "s") +
          box(36, 34, 60, 32, "a") +
          box(46, 15, 22, 20, "s") +
          flange(41, 50, 40) +
          flange(90, 50, 44) +
          box(98, 38, 30, 24) +
          path("M127 39L145 45V55L127 61Z") +
          box(145, 46, 10, 8, "s");
        break;
      case "gimbal":
        a =
          dot(84, 50, 38, "m") +
          dot(84, 50, 31, "s") +
          dot(84, 50, 23, "a") +
          dot(84, 50, 14, "s") +
          box(30, 43, 29, 14) +
          box(108, 43, 30, 14) +
          flange(29, 50, 38) +
          flange(131, 50, 38) +
          dot(84, 20, 5) +
          dot(84, 80, 5);
        break;
      case "feed":
        a = tube("b") + box(33, 34, 103, 32) + repeat(8, (j) => box(44 + 10 * j, 36, 4, 28, "s"));
        break;
    }
    return '<svg viewBox="0 0 168 100" aria-hidden="true"><defs>' + defs + "</defs>" + a + "</svg>";
  }
  // Keep a specific job and a thermodynamic observation at each service position.
  // This is an exploded assembly, so the guide line is not a flow path.
  const links = {
    1: [
      "W = P(V₂ − V₁)",
      [
        ["Contains the air", "The trapped mass sets the pressure at the starting volume."],
        ["Moves the boundary", "Expansion against a constant load gives work equal to PΔV."],
        ["Transmits force", "The rod carries the force from the piston to the door."],
        ["Anchors the door", "The load sets the pressure needed during the stroke."],
      ],
    ],
    2: [
      "W = ∫ P dV",
      [
        ["Holds the initial load", "Below lift pressure the piston stays fixed and work is zero."],
        ["Changes the volume", "The area under the P–V path gives the work of expansion."],
        ["Adds rising resistance", "After contact, pressure increases linearly with volume."],
        ["Sets maximum travel", "At the limit, heating raises pressure without boundary work."],
      ],
    ],
    3: [
      "x = m<sub>g</sub> / m",
      [
        ["Contains both phases", "Use vapor and liquid volumes to find the total volume."],
        ["Locks the first stage", "Heating initially raises pressure at fixed specific volume."],
        ["Raises the platform", "Work begins once steam pressure lifts the piston."],
        ["Adds a linear load", "For this stroke use average pressure times volume change."],
      ],
    ],
    4: [
      "Q̇ = ṁ<sub>water</sub> cₚ ΔT",
      [
        ["Meters wet steam", "Each kilogram releases xhfg as it becomes saturated liquid."],
        ["Transfers heat", "Water gains the energy released by the condensing steam."],
        ["Collects liquid", "The steam exits as saturated liquid at condenser pressure."],
        ["Drives cooling flow", "Increase water flow for a smaller temperature rise."],
      ],
    ],
    5: [
      "ṁ₁h₁ + ṁ₂h₂ + Ẇᵢₙ = ṁ₃h₃",
      [
        ["Admits hot vapor", "Use inlet temperature and pressure to find steam enthalpy."],
        ["Supplies liquid", "More saturated liquid lowers outlet quality at fixed pressure."],
        ["Adds shaft work", "The motor supplies 10 kW to the incoming streams."],
        ["Combines the streams", "Mass flow out equals the sum of both inlet flows."],
      ],
    ],
    6: [
      "Ẇ<sub>net</sub> = Ẇ<sub>turbine</sub> − Ẇ<sub>pump</sub>",
      [
        ["Pressurizes liquid", "Estimate pump work per kg using liquid volume times ΔP."],
        ["Adds heat", "At fixed pressure a hotter inlet helps keep the exhaust dry."],
        ["Delivers shaft work", "In the ideal turbine entropy stays constant as pressure falls."],
        ["Rejects heat", "Exhaust becomes saturated liquid before returning to the pump."],
      ],
    ],
    7: [
      "P₃ / P₂ = T₃ / T₂ &nbsp; (sealed)",
      [
        ["Feeds compressed air", "The inlet adds both mass and enthalpy."],
        ["Stops mass transfer", "Close the inlet before the fixed-mass cooling stage."],
        ["Stores the charge", "The tank walls stay fixed. Filling produces no boundary work."],
        ["Reads the pressure", "Once sealed, pressure is proportional to absolute temperature."],
      ],
    ],
    8: [
      "ΔU = mᵢ hᵢ",
      [
        ["Controls oxygen flow", "The incoming oxygen carries energy at its supply enthalpy."],
        ["Stores oxygen", "Internal energy increases as the rigid vessel fills."],
        ["Blocks heat transfer", "An insulated fill has Q = 0 even if the gas warms up."],
        ["Reads temperature", "Use final temperature in the ideal gas law to find final mass."],
      ],
    ],
    9: [
      "ΔU = Q + Eᵢₙ + ∫ hᵢ dmᵢ",
      [
        ["Admits warmer air", "The inlet temperature varies, so integrate enthalpy over mass."],
        ["Stores energy", "Volume is constant. The mass in the vessel changes."],
        ["Supplies electrical work", "This input raises internal energy independently of mass flow."],
        ["Monitors cooldown", "After isolation, the energy change is m cᵥ ΔT."],
      ],
    ],
    10: [
      "ṁ cₚ ΔT = 0.95 Ẇ<sub>electric</sub> − Q̇<sub>loss</sub>",
      [
        ["Captures air", "Density, inlet area and speed determine the incoming mass flow."],
        ["Slows the air", "A drop in kinetic energy increases static enthalpy."],
        ["Raises air pressure", "The gas gains shaft work while losing 40 kW as heat."],
        ["Supplies shaft work", "Only 95% of the electrical input reaches the shaft."],
      ],
    ],
    11: [
      "h₂ − h₁ = q + (V₁² − V₂²) / 2000",
      [
        ["Sets mass flow", "Use the inlet density, speed and area in continuity."],
        ["Adds heat", "Divide heater power by mass flow to get heat per kilogram."],
        ["Slows the flow", "Less kinetic energy and added heat raise static temperature."],
        ["Reads outlet state", "Continuity and energy must predict the same exit temperature."],
      ],
    ],
    12: [
      "V₂² / 2000 ≈ h₁ − h₂",
      [
        ["Stores the gas", "The known inlet state gives the gas constant R = Pv/T."],
        ["Meters gas flow", "At the target speed the port area sets discharge mass flow."],
        ["Reads inlet state", "A larger temperature drop makes more kinetic energy available."],
        ["Accelerates the gas", "An insulated nozzle trades enthalpy for kinetic energy."],
      ],
    ],
    13: [
      "W = (P₂V₂ − P₁V₁) / (1 − n)",
      [
        ["Sets initial pressure", "Higher starting pressure increases work over the same stroke."],
        ["Sets clearance", "The crown sets the gas volume at the start of expansion."],
        ["Transmits piston force", "Gas pushes the piston. The rod carries the force to the crank."],
        ["Delivers rotary power", "Power per cylinder equals work per stroke times stroke rate."],
      ],
    ],
    14: [
      "Ẇᵢₙ = ṁ (g Δz + V₃² / 2)",
      [
        ["Collects water", "The reservoir surface speed is negligible during the lift test."],
        ["Raises water pressure", "Shaft work must supply the elevation gain and jet energy."],
        ["Supplies shaft work", "The pump drive speed determines its available shaft power."],
        ["Forms the jet", "At a given mass flow, a smaller port increases exit velocity."],
      ],
    ],
    15: [
      "F = ṁ V₂ + (P₂ − Pₐ) A₂",
      [
        ["Stores the gas", "The starting temperature determines the available enthalpy."],
        ["Meters gas flow", "A higher mass rate raises thrust and uses the reserve faster."],
        ["Accelerates the gas", "The gas enthalpy drop determines the nozzle exit speed."],
        ["Supports the nozzle", "The propulsion model uses the vertical thrust for braking."],
      ],
    ],
  };
  for (const [id, [equation, roles]] of Object.entries(links)) Object.assign(kits[id], { equation, roles });
  // A brief viewing cue belongs in the existing instruction line. The
  // four descriptions remain on the tray for anyone reading at their pace.
  const watch = [
    "",
    "Look for the same air spreading out as the piston moves.",
    "Watch when the piston first touches the spring.",
    "Look for vapor rising from the liquid water.",
    "Trace the two streams. Only heat crosses the tube walls.",
    "Follow both streams into the mixing chamber.",
    "Trace the return line from condenser to pump.",
    "Watch the pressure after the inlet closes.",
    "Look for the temperature rise as oxygen enters.",
    "Follow the air and the electrical input separately.",
    "Watch the air slow down in the widening passage.",
    "Follow the air from the heater into the diffuser.",
    "Look for the faster gas leaving the nozzle.",
    "Follow the red gas pushing the piston toward the crank.",
    "Trace the water above the drive shaft to the nozzle.",
    "Follow the gas from the tank through the nozzle.",
  ];
  function mount(el, C, onInstalled) {
    const K = kits[C.id],
      parts = K.parts,
      order = [
        [2, 0, 3, 1],
        [1, 3, 0, 2],
        [3, 2, 0, 1],
      ][C.id % 3];
    const root = document.createElement("section");
    root.className = "mf-work";
    root.setAttribute("aria-label", K.title + " assembly");
    el.replaceChildren(root);
    root.innerHTML = `<div class="mf-hub">
      <div class="mf-top"><div><h2>${K.title}</h2></div>
      <div class="mf-progress"><span></span><div><i></i></div></div><button data-fit-clue>Hint</button><button data-fit-reset>Reset</button></div>
      <div class="mf-prompt"><div class="mf-hint" role="status" aria-live="polite" aria-atomic="true"></div>
      <span class="mf-keys" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> Move &nbsp; <kbd>Enter</kbd> Select</span></div>
      <div class="mf-deck">
      <div class="mf-flow" aria-hidden="true"><canvas></canvas>
      ${parts.map((_, i) => `<div data-fit-map="${i}"></div>`).join("")}</div>
      <div class="mf-plate">
      <div class="mf-bays">${parts
        .map(
          ([k, n], j) => `<div class="mf-bay">
        <button data-fit-slot="${j}" aria-label="Position ${j+1}"><div></div>
        <strong></strong><span></span></button>
        <button data-fit-port="${j}" hidden aria-label="Connect to ${n}" title="Connect to ${n}"><i></i></button></div>`,
        )
        .join("")}</div>
      <svg class="mf-circuit" aria-hidden="true"><path/><path/></svg>
      <button class="mf-wire" hidden aria-label="Drag ${K.lead} to its socket or select the socket"><i></i>${K.lead}</button></div></div>
      <div class="mf-bank">${order
        .map(
          (j) => `<button data-fit-part="${j}" draggable="true" aria-pressed="false">
        ${illustration(parts[j][0])}<span>${parts[j][1]}</span><em>${K.roles[j][1]}</em></button>`,
        )
        .join("")}</div>
      <div class="mf-commission" hidden><div><small></small><p></p></div><button data-fit-install disabled>Tune assembly →</button></div>
    </div>`;
    const $ = (q) => root.querySelector(q),
      all = (q) => [...root.querySelectorAll(q)];
    const item = (j) => $('[data-fit-part="' + j + '"]'),
      bay = (j) => $('[data-fit-slot="' + j + '"]'),
      port = (j) => $('[data-fit-port="' + j + '"]');
    const lead = $(".mf-wire"),
      svg = $(".mf-circuit"),
      trace = svg.querySelectorAll("path");
    const sound = (cue) => globalThis.Radio?.ping?.(cue);
    const fitted = new Set();
    const cutaway = AssemblyFlow.attach($(".mf-flow canvas"), C.id);
    const targetAt = (e) => {
      const hover = e.target.closest("[data-fit-map]");
      return hover ? bay(+hover.dataset.fitMap) : e.target.closest("[data-fit-slot]");
    };
    const misses = [0, 0, 0, 0, 0];
    let selected = null,
      target = null,
      coupled = false,
      sent = false,
      wiring = null;
    function hint(line, bad = false) {
      const h = $(".mf-hint");
      h.textContent = line;
      h.classList.toggle("bad", bad);
    }
    // Keep the drawing interactive either way around. A player can start
    // from a known component or a job that needs doing.
    function select(which, fromTray) {
      if (fromTray && target !== null) return match(which, target, true);
      if (!fromTray && selected !== null) return match(selected, which, false);
      if (fromTray) selected = selected === which ? null : which;
      else target = target === which ? null : which;
      refresh();
      if (target !== null || selected !== null) sound("click");
    }
    function line(end) {
      const frame = svg.getBoundingClientRect();
      const center = (el) => {
        const r = el.getBoundingClientRect();
        return [r.left + r.width / 2 - frame.left, r.top + r.height / 2 - frame.top];
      };
      const [x, y] = center(lead),
        [tx, ty] = end ? [end.clientX - frame.left, end.clientY - frame.top] : center(port(K.port));
      const d = end ? `M${x},${y}Q${tx},${y} ${tx},${ty}` : `M${x},${y} H${tx} V${ty}`;
      trace.forEach((p) => p.setAttribute("d", d));
    }
    function refresh() {
      const full = fitted.size === 4;
      cutaway.show(fitted, coupled, target);
      root.classList.toggle("wired", coupled);
      root.classList.toggle("populated", full);
      $(".mf-progress span").textContent = coupled
        ? "Connected"
        : full
          ? "4 / 4 fitted · Connect"
          : fitted.size + " / 4 fitted";
      $(".mf-progress i").style.width = (fitted.size + Number(coupled)) * 20 + "%";
      $(".mf-bank").hidden = full;
      lead.hidden = !full;
      lead.disabled = coupled;
      $(".mf-commission").hidden = !full;
      $(".mf-commission small").innerHTML = coupled ? K.equation : "";
      $(".mf-commission small").hidden = !coupled;
      $(".mf-commission p").textContent = coupled ? K.why : K.task;
      $("[data-fit-install]").disabled = !coupled || sent;
      for (let j = 0; j < 4; j++) {
        const taken = fitted.has(j);
        item(j).disabled = taken;
        item(j).draggable = !taken;
        item(j).setAttribute("aria-pressed", selected === j ? "true" : "false");
        const slot=bay(j);
        if(slot.classList.contains("occupied")!==taken||!slot.dataset.ready){
          slot.dataset.ready="1";
          slot.firstElementChild.innerHTML=taken?illustration(parts[j][0]):`<i class="mf-socket" aria-hidden="true">0${j+1}</i>`;
          slot.querySelector("strong").textContent=taken?parts[j][1]:"";
          slot.querySelector("span").textContent=taken?K.roles[j][0]:"";
        }
        slot.classList.toggle("occupied", taken);
        bay(j).classList.remove("hover", "guide");
        item(j).classList.remove("guide");
        port(j).classList.remove("guide");
        if (full) bay(j).removeAttribute("aria-pressed");
        else bay(j).setAttribute("aria-pressed", String(target === j));
        // The tile and its socket do the same job. Keep only one tab stop.
        bay(j).tabIndex = full ? -1 : 0;
        bay(j).disabled = (taken && !full) || coupled;
        bay(j).setAttribute(
          "aria-label",
          full
            ? "Connect to " + parts[j][1]
            : taken ? parts[j][1] + " fitted" : "Empty mount " + (j+1),
        );
        port(j).hidden = !full;
        port(j).disabled = coupled;
        port(j).classList.toggle("live", coupled && j === K.port);
      }
      if (coupled) {
        line();
        hint(K.lead + " connected to the " + parts[K.port][1].toLowerCase() + ".");
      } else if (full)
        hint("Drag the " + K.lead.toLowerCase() + " to a socket or select the part it connects to.");
      else if (selected !== null) hint(parts[selected][1] + " selected. " + K.roles[selected][1]);
      else if (target !== null)
        hint("Mount 0"+(target+1)+" selected. Choose a part from the tray.");
      else hint("Drag a part to its mount or select both. The cutaway updates as you build.");
    }
    const observer = new ResizeObserver(() => {
      if (coupled && !sent) line();
    });
    observer.observe(svg);
    function reject(b) {
      sound("miss");
      if (b.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        b.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-4px)" },
            { transform: "translateX(4px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 200 },
        );
    }
    function attach(j) {
      if (sent || coupled || fitted.size !== 4) return;
      if (j !== K.port) {
        reject(port(j));
        if (++misses[4] >= 2) {
          port(K.port).classList.add("guide");
          hint("Try the " + parts[K.port][1].toLowerCase() + ". " + K.roles[K.port][1], true);
        } else
          hint(
            parts[j][1] + " won’t connect. Look for the part that " + K.roles[K.port][0].toLowerCase() + ".",
            true,
          );
        return;
      }
      coupled = true;
      refresh();
      sound("perfect");
      $("[data-fit-install]").focus({ preventScroll: true });
    }
    function place(j) {
      if (sent) return;
      if (fitted.size === 4) return attach(j);
      if (fitted.has(j)) return;
      select(j, false);
    }
    function match(part, j, fromTray) {
      if (fitted.has(j) || fitted.has(part)) return;
      if (part !== j) {
        reject(fromTray ? item(part) : bay(j));
        const active = fromTray ? j : part;
        if (++misses[active] >= 2) {
          (fromTray ? item(j) : bay(part)).classList.add("guide");
          return hint("Try the marked " + (fromTray ? "part" : "mount") + ". " + K.roles[active][1], true);
        }
        return hint(
          "This mount needs a part that " +
            K.roles[j][0].toLowerCase() +
            ". Try a different " +
            (fromTray ? "part." : "mount."),
          true,
        );
      }
      const hadFocus = root.matches(":focus-within");
      fitted.add(j);
      selected = target = null;
      refresh();
      sound(fitted.size === 4 ? "sync" : "ready");
      if (fitted.size === 4) port(0).focus({ preventScroll: true });
      else {
        hint(
          parts[j][1] +
            " fitted. " +
            (fitted.size === 3
              ? "Fit the last part to unlock the sockets."
              : fitted.size === 2
                ? watch[C.id]
                : "Choose the next part or mount."),
        );
        if (hadFocus) item(order.find((k) => !fitted.has(k))).focus({ preventScroll: true });
      }
    }
    function startOver() {
      if (sent) return;
      fitted.clear();
      selected = target = null;
      misses.fill(0);
      coupled = false;
      refresh();
    }
    let skipTap = false;
    function click(e) {
      if (skipTap && e.detail > 0) {
        skipTap = false;
        return;
      }
      const b = e.target.closest("button") || targetAt(e);
      if (!b || sent || b.disabled || el.parentElement?.querySelector(".opCover")) return;
      const d = b.dataset;
      if(d.fitClue!==undefined){
        const j=target??selected??parts.findIndex((_,n)=>!fitted.has(n));
        if(coupled)return hint(K.why);
        if(j<0)return hint(K.task);
        return hint("Position 0"+(j+1)+" · "+K.roles[j][0]+". "+K.roles[j][1]);
      }
      if (d.fitPart !== undefined) {
        const j = +d.fitPart;
        select(j, true);
        if (e.detail === 0 && selected !== null)
          bay(parts.findIndex((_, i) => !fitted.has(i))).focus({ preventScroll: true });
      } else if (d.fitSlot !== undefined) {
        place(+d.fitSlot);
        if (e.detail === 0 && target !== null)
          item(order.find((i) => !fitted.has(i))).focus({ preventScroll: true });
      } else if (d.fitPort !== undefined) attach(+d.fitPort);
      else if (d.fitReset !== undefined) startOver();
      else if (b === lead) {
        port(0).focus({ preventScroll: true });
      } else if (d.fitInstall !== undefined && coupled) {
        sent = true;
        b.disabled = true;
        onInstalled();
      }
    }
    root.addEventListener("click", click);
    root.addEventListener("keydown", (e) => {
      if (sent || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el.parentElement?.querySelector(".opCover")) return;
      const here = e.target;
      const row = here.matches("[data-fit-part]")
        ? "[data-fit-part]"
        : here.matches("[data-fit-port]")
          ? "[data-fit-port]"
          : here.matches("[data-fit-slot]")
            ? "[data-fit-slot]"
            : null;
      if (!row) return;
      if (e.key === "Backspace") {
        e.preventDefault();
        const origin = selected === null ? (target === null ? null : bay(target)) : item(selected);
        selected = target = null;
        refresh();
        origin?.focus();
        return;
      }
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      const choices = all(row + ":enabled");
      const offset = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
      const k =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? choices.length - 1
            : (choices.indexOf(here) + offset + choices.length) % choices.length;
      choices[k]?.focus();
    });
    // On touch screens the first tap after a captured drag may not emit a
    // compatibility mouse click. Commit only for a tap released on the button.
    const install = $("[data-fit-install]");
    install.addEventListener(
      "touchend",
      (e) => {
        if (install.disabled || e.touches.length || e.changedTouches.length !== 1) return;
        const p = e.changedTouches[0];
        if (!install.contains(document.elementFromPoint(p.clientX, p.clientY))) return;
        e.preventDefault();
        install.click();
      },
      { passive: false },
    );
    root.addEventListener("dragstart", (e) => {
      const n = e.target.closest("[data-fit-part]");
      if (touch || !n || n.disabled) {
        e.preventDefault();
        return;
      }
      target = null;
      selected = +n.dataset.fitPart;
      refresh();
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", "component-" + selected);
    });
    root.addEventListener("dragover", (e) => {
      if (selected === null) return;
      const b = targetAt(e);
      if (!b || b.disabled) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      b.classList.add("hover");
    });
    root.addEventListener("dragleave", (e) => targetAt(e)?.classList.remove("hover"));
    root.addEventListener("dragend", () => all(".hover").forEach((n) => n.classList.remove("hover")));
    root.addEventListener("drop", (e) => {
      e.preventDefault();
      const b = targetAt(e);
      if (!b || selected === null || b.disabled) return;
      b.classList.remove("hover");
      place(+b.dataset.fitSlot);
    });
    function candidate(e) {
      const b = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest("[data-fit-port],[data-fit-slot],[data-fit-map]");
      return b && root.contains(b) ? +(b.dataset.fitPort ?? b.dataset.fitSlot ?? b.dataset.fitMap) : null;
    }
    // Let native HTML drag-and-drop handle a mouse. Touch and pen input
    // use pointer capture so dropping a part does not scroll the plate away.
    let touch = null;
    root.addEventListener("pointerdown", (e) => {
      skipTap = false;
      if (e.pointerType === "mouse" || !e.isPrimary || sent || touch) return;
      const button = e.target.closest("[data-fit-part]");
      if (!button || button.disabled) return;
      const part = +button.dataset.fitPart;
      touch = { part, id: e.pointerId, startX: e.clientX, startY: e.clientY };
      button.setPointerCapture(e.pointerId);
    });
    root.addEventListener("pointermove", (e) => {
      if (!touch || e.pointerId !== touch.id) return;
      if (!touch.ghost) {
        if (Math.hypot(e.clientX - touch.startX, e.clientY - touch.startY) < 8) return;
        target = null;
        selected = touch.part;
        refresh();
        touch.ghost = document.createElement("div");
        touch.ghost.setAttribute("aria-hidden", "true");
        touch.ghost.className = "mf-ghost";
        touch.ghost.innerHTML = illustration(parts[touch.part][0]);
        root.append(touch.ghost);
      }
      const r = root.getBoundingClientRect(),
        j = candidate(e);
      touch.ghost.style.left = e.clientX - r.left + root.scrollLeft + "px";
      touch.ghost.style.top = e.clientY - r.top + root.scrollTop + "px";
      for (let k = 0; k < 4; k++) bay(k).classList.toggle("hover", k === j);
    });
    function release(e) {
      if (!touch || e.pointerId !== touch.id) return;
      const dropped = !!touch.ghost;
      touch.ghost?.remove();
      touch = null;
      if (dropped) {
        skipTap = true;
        all(".hover").forEach((b) => b.classList.remove("hover"));
        const j = candidate(e);
        if (e.type === "pointerup" && j !== null) place(j);
      }
    }
    root.addEventListener("pointerup", release);
    root.addEventListener("lostpointercapture", release);
    root.addEventListener("pointercancel", release);
    lead.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || coupled || wiring !== null) return;
      lead.setPointerCapture(e.pointerId);
      wiring = e.pointerId;
      root.classList.add("linking");
      line(e);
    });
    lead.addEventListener("pointermove", (e) => {
      if (e.pointerId !== wiring) return;
      line(e);
      const target = candidate(e);
      for (let j = 0; j < 4; j++) port(j).classList.toggle("aim", j === target);
    });
    function unlink() {
      wiring = null;
      root.classList.remove("linking");
      all(".aim").forEach((n) => n.classList.remove("aim"));
    }
    lead.addEventListener("pointerup", (e) => {
      if (e.pointerId !== wiring) return;
      const j = candidate(e);
      unlink();
      if (j !== null) attach(j);
    });
    lead.addEventListener("lostpointercapture", unlink);
    refresh();
    item(order[0]).focus({ preventScroll: true });
    return () => {
      sent = true;
      cutaway.destroy();
      observer.disconnect();
      root.removeEventListener("click", click);
      root.remove();
    };
  }
  return { kits, mount };
})();
