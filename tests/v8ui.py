"""Shared interactive controls for the offline browser tests."""
def dock(p):
    """Use each enabled button of the real installation flow."""
    for step in range(3):
        p.evaluate("""() => {
            const b=document.querySelector('[data-dock-next]');
            if (b && window.stepFrame)for(let i=0;i<48&&b.disabled;i++)stepFrame();
        }""")
        p.wait_for_selector('[data-dock-next]:enabled',state='attached',timeout=5000)
        p.evaluate("""document.querySelector('[data-dock-next]').click()""")
    assert p.locator('.vDock').count()==0

def engine(p):
    p.evaluate("""() => {
      for(const k of ["hint","solution","baseline"])document.querySelector('[data-op="'+k+'"]').click()
    }""")

def gas(p):
    p.keyboard.down("w")
    p.evaluate("for(let k=0;k<25;k++)stepFrame()")

