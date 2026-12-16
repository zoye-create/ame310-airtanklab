# VECTOR 8

An interactive thermodynamics lab with 15 short missions. Assemble a machine, set its operating conditions and see how the resulting work, heat transfer or thrust affects the run.

## Run the app

Use Python 3.12 in a fresh environment. From the project root, run

```sh
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

For a single offline file, run `python build_offline.py` and open **VECTOR.html** in a desktop browser. All game assets are local. Use a keyboard and a landscape window. Select **Lite** in Settings for lower graphics demand.

## First run

- In **Night Shift**, build the V12 and try to beat a 40 kW rival without overheating. Check wheel power and cooling on the dyno. Hold W for the countdown and steer with A and D.
- In **Storm Shelter**, calculate the added air mass, then determine how pressure changes when the sealed tank cools. Enter mass in kg to three decimal places.
- In **Air lab**, connect the steady-flow compressor and the transient receiver. Open **Reserve test** and isolate the tank in time to retain 600–610 kPa after 30 seconds of cooling.
- In **Experiments → Mission data**, compare recorded runs and vary one input. Complete River Watch and Black Start to compare their cooling demands. Twelve cross-mission comparisons are available across the campaign.

Saved runs live in browser storage. Export important results as CSV. Predicted readings and recorded outcomes are labeled separately.

## Source and verification

| File | Role |
| --- | --- |
| [app.py](app.py) | Streamlit entry point and Python validation |
| [physics.py](physics.py) | Compressor, receiver, heat transfer and energy balances |
| [experiments.py](experiments.py) | Eight three-case investigations and 25 numerical checks |
| [compile_model.py](compile_model.py) | Generates the browser version of the Python air model |
| [web](web/) | Interactive equipment, mission equations, rendering, audio and saved runs |
| [tests](tests/) | Numerical, gameplay and browser regression tests |

To check numerical parity with Node.js installed, run `python tests/thermo.py`. For the complete release checks, install Node.js, Playwright for Python, Pillow and Chromium, then run

```sh
python -m pip install playwright pillow
python -m playwright install chromium
python tools/check_release.py
```

The receiver model assumes a uniform ideal gas with constant specific heats, a quasi-steady compressor and lumped wall heat transfer. Vehicle handling and damage thresholds are simplified for teaching. The renderer and bundled fonts include their license notices in [web/vendor](web/vendor/).
