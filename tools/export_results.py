"""Export final states and validation checks with units. Run python tools/export_results.py."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from experiments import evidence, write_csv
from physics import atmosphere


# Use the solver's residuals directly. Subtraction of rounded CSV values loses precision.
FIELDS = {
    "time": "elapsed_s",
    "P": "tank_pressure_abs_kPa",
    "T": "tank_temperature_K",
    "peakT": "peak_tank_temperature_K",
    "M": "tank_mass_kg",
    "U": "tank_internal_energy_kJ",
    "H": "inlet_enthalpy_total_kJ",
    "Out": "outlet_enthalpy_total_kJ",
    "Q": "wall_heat_into_tank_kJ",
    "W": "compressor_shaft_work_in_kJ",
    "E": "bus_energy_in_kJ",
    "S": "auxiliary_entropy_generated_J_per_K",
    "mi": "final_inlet_flow_kg_per_s",
    "mo": "final_outlet_flow_kg_per_s",
    "hot": "final_compressor_outlet_K",
    "kw": "final_compressor_shaft_power_kW",
    "el": "final_bus_power_kW",
    "chargeTime": "charging_s",
    "payload": "instrument_temperature_K",
    "sampleTime": "sampling_s",
    "thrust": "final_thrust_N",
    "efficiency": "final_thrust_power_to_fuel_power_fraction",
    "fuelRate": "final_fuel_flow_kg_per_s",
    "fuelUsed": "fuel_used_kg",
    "dm": "tank_mass_residual_kg",
    "err": "tank_energy_residual_J",
    "status": "final_status",
}


def cases(studies):
    for study in studies:
        for i, run in enumerate(study["runs"], 1):
            c, u = run["c"], run["u"]
            air = atmosphere(c, run["alt"])
            yield {
                "case_id": f"{study['key']}_{i}",
                "study": study["title"],
                "setting": run["value"],
                "setting_unit": study["unit"].replace("m³", "m^3"),
                "mode": "Ground test" if run["bench"] else "Cruise",
                "altitude_m": run["alt"],
                "speed_m_per_s": run["speed"],
                "inlet_pressure_abs_kPa": air["atm"],
                "inlet_temperature_K": air["ambient"],
                "initial_tank_pressure_abs_kPa": c["initial"],
                "initial_tank_temperature_K": c["temp"],
                "tank_volume_m3": c["volume"],
                "rated_flow_kg_per_s": c["flow"],
                "compressor_isentropic_efficiency_fraction": c["eta"],
                "wall_conductance_W_per_K": c["ua"],
                "instrument_cooling_effectiveness_fraction": c["cooling"],
                "throttle_fraction": u["throttle"],
                "fan_fraction": u["fan"],
                **{column: run["summary"][key] for key, column in FIELDS.items()},
            }


def main():
    data = evidence()
    runs = list(cases(data["studies"]))
    checks = [
        dict(check=t["name"], unit=t["unit"], actual=t["actual"], expected=t["expected"],
             absolute_error=t["error"], tolerance=t["tolerance"],
             result="PASS" if t["pass"] else "FAIL", method=t["description"])
        for t in data["tests"]
    ]
    (ROOT / "results").mkdir(exist_ok=True)
    write_csv("reference_cases.csv", runs)
    write_csv("validation_checks.csv", checks)
    failed = sum(row["result"] == "FAIL" for row in checks)
    print(f"Exported {len(runs)} cases and {len(checks)} checks. {failed} failed.")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
