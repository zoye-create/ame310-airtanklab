"""Run python tests/thermo.py at project root (Node 18+ needed for JS parity)."""

import itertools
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import physics as p
import compile_model
import experiments


class ModelTests(unittest.TestCase):
    def test_generated_kernel(self):
        self.assertEqual(
            (ROOT / "web" / "thermo.js").read_text(), compile_model.build()
        )

    def test_balances_and_analytical_limits(self):
        for row in experiments.validate():
            with self.subTest(case=row["name"]):
                self.assertTrue(row["pass"], row)

    def test_operating_corners(self):
        # Independently exercise the dry-air envelope at extreme temperatures,
        # altitudes, pressure ratios and both end stops of the spool schedule.
        worst = 0
        for tin, r, alt, n, v in itertools.product(
            (250, 330), (5, 15), (0, 5000, 14500), (0, 0.2, 0.5, 1), (0, 100, 260)
        ):
            c = dict(p.base, tin=tin, ratio=r, jetEta=0.72, turbineEta=0.80, inlet=70)
            atm = p.atmosphere(c, alt)
            d = p.engine(c, True, n, atm["atm"], atm["ambient"], v, 7.3, True)
            self.assertGreater(d["stages"][4]["P"], atm["atm"], (tin, r, alt, n, v))
            self.assertGreater(d["fuelRate"], 0)
            self.assertLessEqual(d["efficiency"], 1)
            self.assertLess(abs(d["jetErr"]), 1e-8)
            worst = max(worst, abs(d["jetErr"]))
            for i in (1, 2, 4, 5):
                self.assertGreaterEqual(
                    d["stages"][i]["s"] + 1e-10, d["stages"][i - 1]["s"]
                )
        print("192 engine points. Maximum instantaneous energy residual", worst, "kW")

    def test_control_changes_and_recovery(self):
        for volume, initial, ua in itertools.product((0.04, 0.3), (70, 800), (0, 40)):
            c = dict(
                p.base,
                temp=250,
                room=330,
                volume=volume,
                flow=0.012,
                ua=ua,
                initial=initial,
            )
            y = p.initial(c)
            for i in range(3000):
                u = dict(
                    p.controls,
                    charge=i < 1200 or i > 2400,
                    sensor=i > 1000,
                    vent=i > 1450,
                )
                prev = dict(y)
                d = p.advance(y, c, u, 0, 0, True, 0.05)
                self.assertEqual(p.restore(d), y)
                self.assertGreater(d["M"], 0)
                self.assertGreater(d["T"], 0)
                self.assertLessEqual(d["P"], 850.01)
                self.assertLessEqual(d["T"], 460.01)
                self.assertGreaterEqual(d["S"] + 1e-9, prev["S"])
                self.assertLess(abs(d["dm"]), 1e-10)
                self.assertLess(abs(d["err"]), 1e-6)
                self.assertLessEqual(d["kw"], 6.000001)
        print("8 receiver stress histories. 24,000 steps checked.")

    def test_browser(self):
        subprocess.run(["node", "tests/thermo.js"], check=True, cwd=ROOT)


if __name__ == "__main__":
    unittest.main(verbosity=2)
