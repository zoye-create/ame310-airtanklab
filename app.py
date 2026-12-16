"""Streamlit host. The browser runs a compiled copy of the Python equations."""

from pathlib import Path
import streamlit as st
import streamlit.components.v1 as components
import experiments

st.set_page_config(
    page_title="VECTOR",
    page_icon="⚙",
    layout="wide",
    initial_sidebar_state="collapsed",
)
st.markdown(
    """<style>
header,footer,[data-testid="stToolbar"],[data-testid="stMainMenu"]{display:none!important}
.stApp {background:#090a0b}
.block-container{padding:0!important;max-width:none}
[data-testid=stVerticalBlock]{gap:0}
iframe[title*="vector_sim"]{display:block;height:100dvh!important;border:0}
</style>""",
    unsafe_allow_html=True,
)


@st.cache_data(show_spinner=False)
def calculate():
    # Python checks the engineering model once per cache lifetime.
    # The interactive component steps on the client, independently of Streamlit.
    return experiments.validate()


game = components.declare_component(
    "vector_sim", path=str(Path(__file__).parent / "web")
)
game(evidence={"tests": calculate()}, key="workshop", default=None)
