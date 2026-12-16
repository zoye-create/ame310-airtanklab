/* Paint belongs to the vehicle, independent of its engine and recorded results. */
globalThis.Finishes=(()=>{
  const styles=[
    ["Polar","#e9eff4","#17242c","#12c9b7"],
    ["Carbon","#353b48","#111522","#c6ff49"],
    ["Cobalt","#1460d0","#091d42","#f5f8ff"],
    ["Iris","#8942bf","#231435","#ffb9f1"],
    ["Solar","#ffd447","#181924","#fff2c4"]
  ].map(([name,body,trim,accent],id)=>({name,body,trim,accent,id}));
  const picks={};
  function get(j){
    if(picks[j]==null)try{picks[j]=+localStorage.getItem("ve2.paint8."+j)}catch{}
    return styles[picks[j]]||styles[0];
  }
  function save(j,n){
    if(j<0||j>3||!styles[n])return;
    picks[j]=n;
    try{localStorage.setItem("ve2.paint8."+j,String(n));}catch{}
  }
  const swatch=p=>`<i style="--coat:${p.body};--stripe:${p.accent};--trim:${p.trim}" aria-hidden="true"></i>`;
  function attach(host,group,refresh){
    host.innerHTML=`<button class="skinOpen" aria-expanded="false" aria-controls="finTray"></button><div id="finTray" role="group" aria-label="Vehicle finish" hidden>
      <div><strong>Finish</strong><output aria-live="polite"></output></div>
      <div>${styles.map(p=>`<button data-skin="${p.id}" title="${p.name}" aria-label="${p.name}">${swatch(p)}</button>`).join("")}</div></div>`;
    const btn=host.querySelector("button"),box=host.lastElementChild,items=[...box.querySelectorAll("button")];
    function sync(){
      const s=get(group());
      btn.title="Vehicle finish · "+s.name;
      btn.setAttribute("aria-label",btn.title);
      btn.innerHTML=swatch(s);
      box.querySelector("output").textContent=s.name;
      items.forEach((b,j)=>{b.setAttribute("aria-pressed",String(j===s.id));b.tabIndex=j===s.id?0:-1});
    }
    function toggle(on){
      box.hidden=!on;btn.setAttribute("aria-expanded",String(on));sync();
      if(on)items[get(group()).id].focus({preventScroll:true});
    }
    btn.onclick=()=>toggle(box.hidden);
    items.forEach((b,i)=>b.onclick=()=>{
      save(group(),i);sync();refresh();Radio.ping("click");b.focus({preventScroll:true});
    });
    host.onkeydown=e=>{
      if(e.key==="Escape"&&!box.hidden){e.stopPropagation();e.preventDefault();toggle(false);btn.focus()}
      if(e.key.startsWith("Arrow")){
        e.preventDefault();e.stopPropagation();
        if(box.hidden)toggle(true);
        else items[(get(group()).id+(/Left|Up/.test(e.key)?4:1))%5].click();
      }
    };
    host.onfocusout=e=>{if(e.relatedTarget&&!host.contains(e.relatedTarget))toggle(false)};
    function away(e){if(!box.hidden&&!host.contains(e.target))toggle(false)}
    document.addEventListener("pointerdown",away);
    return {update(show){host.hidden=!show;toggle(false)},dispose(){document.removeEventListener("pointerdown",away)}};
  }
  return {get,save,attach};
})();
