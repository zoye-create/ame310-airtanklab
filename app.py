import math
from pathlib import Path

import streamlit as st
import streamlit.components.v1 as components

import tank


st.set_page_config(page_title="Air Tank Lab", layout="wide")
st.markdown("""
<style>
    .block-container { padding: 3.5rem 0 0; max-width: none; }
    .stApp { background: #090e15; }
</style>
""", unsafe_allow_html=True)

# use the same web folder and tank equations as the desktop version
lab = components.declare_component("air_tank", path=str(Path(__file__).parent / "web"))


def calculate(action, data):
    if action == "setup":
        return {
            "defaults": tank.defaults,
            "limits": tank.limits,
            "missions": tank.missions,
            "free_limits": tank.free_limits,
        }
    if action == "studies":
        return tank.studies()
    if action == "validation":
        return tank.validate()

    settings = tank.settings(data["p"])
    if action == "start":
        state = tank.initial(settings)
        row = tank.readings(settings, state)
        row["t"] = 0
        return {"state": state, "row": row}

    # check the time and tank values before taking another step
    seconds = float(data["seconds"])
    target = float(data["target"])
    state = data["state"]
    if not 0 < seconds <= 12 or not 0 <= target <= 1000 or len(state) != 5:
        raise ValueError("Invalid simulation state.")
    for number in state:
        if not math.isfinite(number):
            raise ValueError("Invalid simulation state.")
    if state[0] <= 0 or state[1] <= 0:
        raise ValueError("Invalid simulation state.")

    if action == "discharge":
        return tank.discharge(settings, state, seconds)
    if action == "step":
        return tank.advance(settings, state, seconds, target, guard=data.get("free_play") is True)
    raise ValueError("Unknown action.")


# streamlit runs this file again each time the page asks for a calculation
request = st.session_state.get("station")
reply = None
if isinstance(request, dict) and "id" in request:
    reply = {"id": request["id"]}
    try:
        reply["result"] = calculate(request["action"], request["data"])
    except (KeyError, TypeError, ValueError, ArithmeticError) as error:
        reply["error"] = str(error)

lab(reply=reply, key="station", default=None)
