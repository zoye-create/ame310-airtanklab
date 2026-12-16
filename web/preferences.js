/* Shared setup and control reference. Mounted vehicle renderers retain their quality until relaunch. */
globalThis.Preferences = (() => {
  const audio = [
    ["engine", "Engine & pump"],
    ["air", "Wind & water"],
    ["music", "Music"],
    ["effects", "Interface"],
    ["alerts", "Warnings"],
  ];
  const mixes = {
    Balanced: [38, 42, 15, 52, 70],
    Quiet: [14, 10, 0, 20, 55],
    "Alerts only": [0, 0, 0, 0, 70],
  };
  const levels = [
    [
      "high",
      "High",
      "Full 3D detail",
      "M3 9l13-6 13 6-13 6-13-6Zm0 0v14l13 6 13-6V9M16 15v14M9.5 12v14M22.5 12v14M3 16l13 6 13-6M9.5 6l13 6M22.5 6l-13 6",
    ],
    ["eco", "Eco", "Reduced 3D resolution", "M3 9l13-6 13 6-13 6-13-6Zm0 0v14l13 6 13-6V9M16 15v14"],
    ["lite", "Lite", "2D for slower devices", "M4 5h24v22H4ZM9 10h14M9 15h7M9 20h10"],
  ];
  const shortcuts = [
    [
      "Car",
      "X shows the piston. Lift off to cool. After the line, V changes the view and E opens results.",
      [
        ["W", "Accelerate"],
        ["S", "Brake"],
        ["A D", "Steer"],
      ],
    ],
    [
      "Jet",
      "Aim the small sight into the ring. Release on green.",
      [
        ["W S", "Climb / dive"],
        ["A D", "Bank"],
        ["Shift", "Boost"],
        ["1 2", "Chase / cockpit"],
      ],
    ],
    [
      "Jetboat",
      "Once moving, steer through the lit gates.",
      [
        ["W", "Launch"],
        ["A D", "Steer"],
      ],
    ],
    [
      "Lander",
      "Line up with the pad. Coast until the brake cue.",
      [
        ["A D", "Side thrust"],
        ["W", "Brake descent"],
      ],
    ],
  ];
  const hints = [
    ["↑ ↓", "Choose a system"],
    ["← →", "Change mission"],
    ["Enter", "Play mission"],
    ["M", "Find a mission"],
    ["C", "Notes while tuning"],
    ["P", "Pause"],
    ["H", "Controls"],
    ["R", "Retry after a run"],
    ["U", "Adjust after a run"],
    ["Esc", "Back or pause"],
  ];
  const svg = (p, w = 24) =>
    `<svg viewBox="0 0 ${w} ${w}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="${p}"/></svg>`;
  const hotkeys = (keys) =>
    keys
      .map(
        ([keys, text]) =>
          `<span><span>${keys
            .split(" ")
            .map((k) => `<kbd>${k}</kbd>`)
            .join("")}</span>${text}</span>`,
      )
      .join("");
  function open({ opt, dialog, close, save, apply, tab = "settings" }) {
    const opener = document.activeElement;
    const prefKeys = [...audio.map(([key]) => key), "quality", "muted"];
    const snapshot = () => Object.fromEntries(prefKeys.map(k => [k, opt[k]]));
    const opened = snapshot();
    const buttons = (items, key) =>
      items.map((t) => `<button type="button" data-pf-${key}="${t}">${t}</button>`).join("");
    dialog(
      "System settings",
      `<div class="pfTabs" role="group" aria-label="Menu">${buttons(["Settings", "Controls"], "tab")}</div>
      <div class="pfBody" data-pf-page="Settings">
        <section class="pfVisual">
          <h2>Graphics</h2>
          <div class="pfModes" role="group" aria-label="Graphics quality">${levels.map(([k, n, h, p]) => `<button type="button" data-pf-level="${k}">${svg(p, 32)}<span><b>${n}</b>${h}</span><i></i></button>`).join("")}</div>
          <p id="pfVideoHint"></p>
        </section>
        <section class="pfMix">
          
          <div class="pfHead"><h2>Sound</h2><button type="button" data-pf-mute></button></div>
          <div class="pfPresets" role="group" aria-label="Sound presets">${buttons(Object.keys(mixes), "preset")}</div>
          <div class="pfLevels">${audio.map(([k, label]) => `<label><span>${label}</span><input type="range" min="0" max="100" step="1" aria-label="${label}" data-pf-mix="${k}"><output for="pf-${k}"></output></label>`).join("")}</div>
          <div class="pfListen"><button type="button" data-pf-preview>${svg("M6 4l13 8-13 8Z")} Test warning</button><span role="status" id="pfSoundHint"></span></div>
        </section>
      </div>
      <div class="pfKeys" data-pf-page="Controls">
        <div class="pfCardGrid">${shortcuts.map(([name, text, keys]) => `<section><h3>${name}</h3><p>${text}</p><div class="pfList">${hotkeys(keys)}</div></section>`).join("")}</div>
        <div class="pfGeneral"><div class="pfList">${hotkeys(hints)}</div>
        <p>Press 1–6 at Home to jump to a system. Arrow keys also steer vehicles.</p></div>
      </div>
      <footer class="pfFoot"><button type="button" data-pf-reset>Restore defaults</button><button type="button" data-pf-undo hidden>Undo changes</button><span role="status"></span><button type="button" data-pf-done>Done</button></footer>`,
      "pfDialog",
    );
    const root = document.querySelector("#sheet .pfDialog"),
      one = (q) => root.querySelector(q),
      all = (q) => root.querySelectorAll(q);
    root.setAttribute("aria-modal", "true");
    const currentVehicle = [".vf.sr", ".fo-flight", ".vf.jf14", ".vf.lunarMission"].findIndex((sel) =>
      document.querySelector(sel),
    );
    if (currentVehicle >= 0) {
      const card = all(".pfCardGrid section")[currentVehicle];
      card.classList.add("pfCurrent");
      card.querySelector("h3").insertAdjacentHTML("beforeend", "<small>Active</small>");
    }
    const head = one(".row");
    head.querySelector(".overline")?.remove();
    head.insertBefore(one(".pfTabs"), head.lastElementChild);
    function exit() {
      close();
      const origin = opener && opener !== document.body && opener.isConnected ? opener :
        document.querySelector(`#mast [data-act="${tab === "controls" ? "help" : "settings"}"]`);
      origin?.focus({preventScroll:true});
    }
    const mark = (button, t) => button.setAttribute("aria-pressed", String(t));
    let active = tab === "controls" ? "Controls" : "Settings";
    function render() {
      all("[data-pf-page]").forEach((el) => (el.hidden = el.dataset.pfPage !== active));
      all("[data-pf-tab]").forEach((el) => mark(el, el.dataset.pfTab === active));
      one("[data-pf-reset]").hidden = active === "Controls";
      one("[data-pf-undo]").hidden = active === "Controls" || !prefKeys.some(k => opt[k] !== opened[k]);
      one(".pfFoot span").hidden = active === "Controls";
      all("[data-pf-level]").forEach((el) => mark(el, el.dataset.pfLevel === opt.quality));
      const fallback = globalThis.Optics?.failed && opt.quality !== "lite";
      one("#pfVideoHint").textContent =
        fallback ? "3D is unavailable. The jet will use Lite." :
                   "Applies to the car and jet on the next launch.";
      all("[data-pf-preset]").forEach((el) =>
        mark(
          el,
          mixes[el.dataset.pfPreset].every((v, i) => v === (opt[audio[i][0]] ?? 70)),
        ),
      );
      const toggle = one("[data-pf-mute]");
      toggle.innerHTML =
        svg("M3 9h4l5-4v14l-5-4H3Z" + (opt.muted ? "M16 9l6 6M22 9l-6 6" : "M16 8q4 4 0 8M19 5q6 7 0 14")) +
        (opt.muted ? "Unmute" : "Mute");
      mark(toggle, opt.muted);
      all("[data-pf-mix]").forEach((el) => {
        const k = el.dataset.pfMix;
        el.id = "pf-" + k;
        el.value = opt[k] ?? 70;
        el.setAttribute("aria-valuetext", el.value + " percent");
        el.style.setProperty("--pfFill", el.value + "%");
        el.nextElementSibling.value = el.value + "%";
      });
      const info = one("#pfSoundHint");
      info.textContent = opt.muted
        ? "All audio muted"
        : opt.alerts === 0
          ? "Warning tones off"
          : !window.AudioContext
            ? "Audio unavailable"
            : "";
      one("[data-pf-preview]").disabled = !!info.textContent;
      one(".pfLevels").classList.toggle("pfMuted", !!opt.muted);
    }
    function commit() {
      apply();
      one(".pfFoot span").textContent =
        save("opt", opt) === false ? "Saved for this tab only" : "Settings saved";
      render();
    }
    function preset(name) {
      audio.forEach(([k], i) => (opt[k] = mixes[name][i]));
    }
    root.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const d = b.dataset;
      if (d.pfTab) {
        active = d.pfTab;
        root.scrollTop = 0;
        render();
        return;
      }
      if ("pfUndo" in d) {
        Object.assign(opt, opened);
        commit();
        one("[data-pf-reset]").focus({preventScroll:true});
        return;
      }
      if ("pfDone" in d) {
        exit();
        return;
      }
      if ("pfPreview" in d) {
        if (b.getAttribute("aria-disabled") === "true") return;
        Radio.open(opt);
        if (!Radio.available) {
          one("#pfSoundHint").textContent = "Audio unavailable";
          return;
        }
        Radio.ping("warn");
        one("#pfSoundHint").textContent = "Warning tone";
        b.setAttribute("aria-disabled", "true");
        setTimeout(() => {
          b.removeAttribute("aria-disabled");
          if (root.isConnected) render();
        }, 580);
        return;
      }
      if (d.pfLevel) opt.quality = d.pfLevel;
      else if (d.pfPreset) preset(d.pfPreset);
      else if ("pfMute" in d) opt.muted = !opt.muted;
      else if ("pfReset" in d) {
        preset("Balanced");
        opt.quality = "high";
        opt.muted = false;
      } else return;
      commit();
    });
    root.addEventListener("input", (e) => {
      const key = e.target.dataset.pfMix;
      if (key) {
        opt[key] = Number(e.target.value);
        commit();
      }
    });
    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || (!e.repeat && e.key.toLowerCase() === "h" && active === "Controls")) {
        e.stopPropagation();
        e.preventDefault();
        exit();
        return;
      }
      if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
        const group = e.target.closest('[role="group"]');
        if (group) {
          const vertical = group.classList.contains("pfModes") && matchMedia("(min-width: 691px)").matches;
          const keys = vertical ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
          const controls = [...group.querySelectorAll("button")];
          if (keys.includes(e.key) || e.key === "Home" || e.key === "End") {
            e.preventDefault();
            e.stopPropagation();
            const next = e.key === "Home" ? 0 : e.key === "End" ? controls.length - 1 :
              (controls.indexOf(e.target) + (e.key === keys[0] ? -1 : 1) + controls.length) % controls.length;
            controls[next].focus();
            // Arrowing through presets previews focus without overwriting a custom mix.
            if (group.classList.contains("pfTabs")) controls[next].click();
            return;
          }
        }
      }
      if (e.key === "Tab") {
        const controls = [...all("button:not(:disabled),input")].filter((el) => el.getClientRects().length);
        const index = controls.indexOf(document.activeElement),
          last = controls.length - 1;
        if (index === (e.shiftKey ? 0 : last)) {
          controls[e.shiftKey ? last : 0].focus();
          e.preventDefault();
        }
      }
      if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopPropagation();
    });
    render();
    one('[data-pf-tab][aria-pressed="true"]').focus({preventScroll:true});
  }
  return { open };
})();
