"""Rebuild measured sweep histories, validation tables and offline Evidence.
Run python experiments.py from the project. Standard library only.
"""

import csv
import json
import math
from functools import lru_cache
from pathlib import Path
import physics as model

ROOT = Path(__file__).resolve().parent
DT = 1 / 60
COLUMNS = "P T M W Q H U kw hot err dm S thrust fuelRate payload sampleTime chargeTime efficiency peakT mi mo E Out el fuelUsed".split()
STUDIES = [
    (
        "flow",
        "Compressor mass flow",
        "kg/s",
        [0.002, 0.004, 0.006],
        "Change the rated flow over the same two-minute charge.",
        "Higher flow delivers more enthalpy per second. At 6 g/s, pressure regulation reduces the actual flow, so final mass no longer scales with the setting.",
    ),
    (
        "volume",
        "Tank volume",
        "m³",
        [0.06, 0.1, 0.16],
        "Hold initial pressure and temperature fixed. Larger tanks therefore start with more air.",
        "A smaller receiver increases pressure faster. Its higher back pressure raises the specific work until regulation intervenes. Peak and final temperatures can differ markedly.",
    ),
    (
        "initial",
        "Initial tank pressure",
        "kPa",
        [101.325, 200, 300],
        "Precharge the same vessel at the same gas temperature. Work counts only the present test.",
        "Precharge stores more mass before the test and raises the required discharge pressure. The two higher starts approach the regulator band, limiting added mass.",
    ),
    (
        "eta",
        "Compressor efficiency",
        "fraction",
        [0.6, 0.8, 1],
        "Change only the auxiliary isentropic efficiency. A value of one is the reversible adiabatic limit.",
        "Irreversibility increases discharge temperature and shaft work. With equal mass admitted, hotter air gives greater pressure even though more energy was required.",
    ),
    (
        "ua",
        "Tank heat loss",
        "W/K",
        [0, 8, 20],
        "Vary the conductance between the well-mixed tank and a 293.15 K room.",
        "Insulation triggers the thermal limit during this test. Moderate heat loss permits more air to enter. For equal mass, stronger cooling lowers pressure. Negative Q denotes heat rejection.",
    ),
    (
        "tin",
        "Intake temperature",
        "K",
        [265, 293.15, 320],
        "Vary the inlet air temperature independently of tank and room temperature on the test stand.",
        "Hotter intake air requires more work per kilogram at a given pressure ratio. Added inlet enthalpy raises tank temperature, which also changes the pressure ratio.",
    ),
    (
        "alt",
        "Cruise altitude",
        "m",
        [0, 2500, 5000],
        "Run the loaded engine at 120 m/s, 65% throttle and a constant geometric altitude. Charge with the instrument on.",
        "At altitude, reduced intake pressure raises auxiliary work even with cooler air. Lower density reduces corrected engine throughput and thrust, while colder air helps the payload.",
    ),
    (
        "cooling",
        "Payload cooling",
        "fraction",
        [0.15, 0.5, 1],
        "Vary heat exchanger effectiveness at 120 m/s, sea level, 65% throttle and 70% fan. Sampling needs 180 kPa and at most 315 K.",
        "Poor cooling interrupts collection and leaves more air in the tank. After overheating is avoided, additional cooling reduces instrument temperature without increasing the sampling window.",
    ),
]


def simulate(key, value):
    flight = key in ("alt", "cooling")
    c = {**model.base}
    if key != "alt":
        c[key] = value
    alt = value if key == "alt" else 0
    speed = 120 if flight else 0
    u = dict(
        model.controls,
        charge=True,
        engine=flight,
        sensor=flight,
        fan=0.7 if flight else 0,
        throttle=0.65 if flight else 0,
    )
    sys = model.initial(c)
    sys["spool"] = u["throttle"]
    rows = []
    d = model.read(sys, c, u, alt, speed, not flight)
    for second in range(c["duration"] + 1):
        if second:
            for _ in range(60):
                d = model.advance(sys, c, u, alt, speed, not flight, DT)
        rows.append(
            dict(time=second, **{k: float(format(d[k], ".12g")) for k in COLUMNS})
        )
    return dict(
        value=value,
        c=c,
        u=u,
        dt=DT,
        alt=alt,
        speed=speed,
        bench=not flight,
        rows=rows,
        summary={**rows[-1], "status": d["status"]},
    )


def validate():
    tests = []

    def check(name, actual, expected, tol, unit, description):
        err = abs(actual - expected)
        tests.append(
            dict(
                name=name,
                actual=actual,
                expected=expected,
                error=err,
                tolerance=tol,
                unit=unit,
                description=description,
                **{"pass": err <= tol}
            )
        )

    def trial(c=None, u=None, seconds=120, h=DT, flight=False):
        cfg = {**model.base, **(c or {})}
        ctl = {**model.controls, "charge": True, "fan": 0, **(u or {})}
        y = model.initial(cfg)
        for _ in range(round(seconds / h)):
            d = model.advance(y, cfg, ctl, 2500, 130, not flight, h)
        return d

    ref = trial()
    d = trial(u={"sensor": True, "fan": 0.7})
    check(
        "Open tank mass",
        d["M"],
        101.325 * 0.1 / (0.287 * 293.15) + d["Min"] - d["Mout"],
        1e-10,
        "kg",
        "Charge and sample for 120 s. Compare final mass with initial inventory plus integrated net inflow.",
    )
    check(
        "Rigid tank energy",
        d["du"],
        d["H"] - d["Out"] + d["Q"],
        1e-8,
        "kJ",
        "Stored energy changes by wall heat and net enthalpy flow. There is no moving boundary.",
    )
    check(
        "Steady compressor",
        d["W"],
        d["H"] - d["Min"] * 1.005 * 293.15,
        1e-8,
        "kJ",
        "Integrated shaft work equals the rise in inlet stream enthalpy.",
    )
    check(
        "Ideal gas closure",
        d["P"] * 0.1,
        d["M"] * 0.287 * d["T"],
        1e-10,
        "kJ",
        "Compare absolute PV with mRT at the final sample.",
    )
    check(
        "Heat capacities",
        model.cp - model.cv,
        0.287,
        1e-12,
        "kJ/(kg K)",
        "Mayer relation for the dry-air property model.",
    )
    check(
        "Isentropic outlet",
        trial(c={"initial": 405.3, "eta": 1}, u={"charge": False}, seconds=1)["hot"],
        293.15 * 4 ** (0.287 / 1.005),
        1e-8,
        "K",
        "At a 4 to 1 pressure ratio the reversible compressor follows the ideal-gas isentrope.",
    )

    ad = trial(c={"ua": 0, "eta": 1}, seconds=30)
    target = 101.325 * (1 + 0.004 * 30 * 0.287 * 293.15 / (101.325 * 0.1)) ** (
        1.005 / 0.718
    )
    check(
        "Insulated compression",
        ad["P"],
        target,
        1e-4,
        "kPa",
        "Integrate the pressure-dependent isentropic feed analytically for 30 s, before the limits engage.",
    )
    feed = trial(c={"ua": 0, "inlet": 120, "initial": 70, "flow": 0.002}, seconds=12)
    m0 = 70 * 0.1 / (0.287 * 293.15)
    check(
        "Constant inlet enthalpy",
        feed["T"],
        293.15 * (m0 + 0.024 * 1.005 / 0.718) / (m0 + 0.024),
        1e-7,
        "K",
        "The receiver stays below supply pressure. Adiabatic filling converts flow work to internal energy.",
    )
    check(
        "No compression",
        feed["W"],
        0,
        1e-12,
        "kJ",
        "The supply exceeds receiver pressure for all 12 s, so the bypass consumes no shaft work.",
    )
    cool = trial(c={"temp": 390}, u={"charge": False}, seconds=20)
    check(
        "Sealed cooling",
        cool["T"],
        293.15
        + (390 - 293.15)
        * math.exp(-0.008 * 20 / (101.325 * 0.1 / (0.287 * 390) * 0.718)),
        0.0001,
        "K",
        "Compare the closed, constant-volume vessel with Newton cooling at 8 W/K.",
    )
    steady = trial(c={"ua": 0, "temp": 350}, u={"charge": False}, seconds=15)
    check(
        "Isolated equilibrium",
        steady["T"],
        350,
        1e-10,
        "K",
        "No mass transfer and no wall heat leave the temperature unchanged.",
    )
    # Independent entropy inventory: incoming air has zero specific entropy on our datum.
    s = 1000 * (
        ref["M"]
        * (1.005 * math.log(ref["T"] / 293.15) - 0.287 * math.log(ref["P"] / 101.325))
        - ref["Q"] / 293.15
    )
    check(
        "Entropy balance",
        ref["S"],
        s,
        1e-4,
        "J/K",
        "Compare integrated local production with final gas entropy plus reservoir change for the default charge.",
    )
    check(
        "Second law",
        min(0, ref["S"]),
        0,
        1e-8,
        "J/K",
        "Negative part of auxiliary entropy generation. A nonzero deficit indicates a violation.",
    )
    a = trial(h=1 / 20)["P"]
    b = trial(h=1 / 40)["P"]
    c = trial(h=1 / 80)["P"]
    check(
        "Time-step order",
        math.log2(abs((a - b) / (b - c))),
        2,
        0.03,
        "order",
        "Compare 120 s pressures at 50, 25 and 12.5 ms. Smooth midpoint evolution should be second order.",
    )
    check(
        "Time-step stability",
        ref["P"],
        trial(h=1 / 240)["P"],
        0.0001,
        "kPa",
        "Compare the live 60 Hz step with a fourfold refinement of the default test.",
    )
    fast = trial(c={"flow": 0.012, "volume": 0.04, "ua": 40}, h=0.05)
    check(
        "Regulated charge",
        max(0, fast["P"] - 850),
        0,
        0.001,
        "kPa",
        "Overpressure at maximum rated flow and minimum tank size after 120 s at the largest internal step.",
    )
    atm = model.atmosphere(dict(model.base, tin=288.15), 11000)
    check(
        "Standard atmosphere",
        atm["atm"],
        22.632,
        0.012,
        "kPa",
        "At 11 km and standard sea-level inputs, compare with the standard-atmosphere tropopause value. R is rounded.",
    )
    plane = trial(u={"sensor": True, "fan": 0.8, "throttle": 0.7}, flight=True)
    check(
        "Aircraft power balance",
        plane["fuelUsed"] * 43000,
        plane["jetWork"] + plane["exhaust"] + plane["genEnergy"] + plane["rejected"],
        0.0001,
        "kJ",
        "120 s at fixed 2500 m and 130 m/s, starting at idle. Fuel supplies thrust work, plume, generator and burner loss.",
    )
    check(
        "Generator load",
        plane["genEnergy"] * 0.92,
        plane["E"],
        1e-8,
        "kJ",
        "The instrument, fan and compressor draw only converted generator work during powered flight.",
    )
    check(
        "Throttle transient",
        trial(u={"throttle": 1}, seconds=2, flight=True)["spool"],
        1 - math.exp(-1),
        1e-10,
        "fraction",
        "A two-second step to full throttle spans one spool time constant.",
    )
    empty = trial(c={"fuel": 0.005}, seconds=2, flight=True)
    check(
        "Fuel exhaustion",
        empty["thrust"],
        0,
        1e-12,
        "N",
        "No propulsive force can persist after fuel exhaustion.",
    )
    check(
        "Unpowered bus",
        empty["el"],
        0,
        1e-12,
        "kW",
        "The auxiliary compressor must lose electrical power with the engine off in flight.",
    )
    boundary = trial(
        c={"initial": 180.001, "ua": 0}, u={"sensor": True, "charge": False}, seconds=1
    )
    check(
        "Sampling cutoff",
        boundary["sampleTime"],
        DT,
        1e-10,
        "s",
        "At 180.001 kPa a single 60 Hz sample should consume enough air to close the valve.",
    )
    check(
        "Last fueled step",
        empty["energyErr"],
        0,
        1e-8,
        "kJ",
        "A partial step may spend only the energy in the final 5 g of fuel.",
    )
    hot = model.engine(
        dict(model.base, ratio=5, jetEta=0.72, turbineEta=0.8),
        True,
        0,
        70,
        330,
        0,
        7.3,
        True,
    )
    check(
        "Hot idle head",
        max(0, 70 - hot["stages"][4]["P"]),
        0,
        1e-8,
        "kPa",
        "At 330 K, 70 kPa and a 7.3 kW load, the least efficient low-ratio engine must retain positive nozzle head.",
    )
    return tests


@lru_cache(maxsize=1)
def evidence():
    studies = []
    for key, title, unit, values, description, interpretation in STUDIES:
        studies.append(
            dict(
                key=key,
                title=title,
                unit=unit,
                description=description,
                interpretation=interpretation,
                runs=[simulate(key, v) for v in values],
            )
        )
    cases = [
        dict(
            name="Reference charge",
            c=dict(model.base),
            description="120 s at 4 g/s with 8 W/K wall conductance.",
        ),
        dict(
            name="Insulated receiver",
            c=dict(model.base, ua=0, eta=1, duration=30),
            description="Compare 30 s of isentropic compression with the analytical pressure solution.",
        ),
        dict(
            name="Supply bypass",
            c=dict(model.base, ua=0, inlet=120, initial=70, flow=0.002, duration=12),
            description="Watch adiabatic filling from a higher-pressure inlet with zero shaft work.",
        ),
        dict(
            name="Fast charge",
            c=dict(model.base, flow=0.012, volume=0.04, ua=40),
            description="A small receiver reaches the pressure regulator band rapidly.",
        ),
    ]
    return dict(studies=studies, tests=validate(), cases=cases)


def write_csv(name, rows):
    with (ROOT / "results" / name).open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    data = evidence()
    text = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    (ROOT / "web" / "evidence.js").write_text(
        "// Generated from experiments.py\nglobalThis.Evidence=" + text + ";\n",
        encoding="utf-8",
    )
    write_csv("thermo_validation.csv", data["tests"])
    write_csv(
        "thermo_studies.csv",
        [
            dict(study=s["key"], value=r["value"], unit=s["unit"], **r["summary"])
            for s in data["studies"]
            for r in s["runs"]
        ],
    )
    write_csv(
        "thermo_histories.csv",
        [
            dict(study=s["key"], value=r["value"], **d)
            for s in data["studies"]
            for r in s["runs"]
            for d in r["rows"]
        ],
    )
    failed = [t for t in data["tests"] if not t["pass"]]
    print(
        len(data["studies"]),
        "studies,",
        len(data["tests"]),
        "checks,",
        len(failed),
        "failures",
    )
    if failed:
        raise SystemExit(failed)
