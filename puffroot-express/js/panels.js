const Panels = (() => {
  const f = Puff
  const { icon, crop, bot, rep, svg, at } = Art
  const { el, set, money, compact, clock } = FarmView
  const headers = {
    tools: ["upgrade","Upgrades"], bots: ["drill1","Machines"], helpers: ["bee5G","Golden helpers"],
    book: ["book","Crop Book"], settings: ["cog","Settings"], guide: ["clipboard","Field guide"],
    reset: ["crop0","New farm?"], away: ["wagon","Welcome back!"], seeds: ["packet","Seed box"],
    station: ["wagon","Pip’s railway"], ad: ["film","Reward preview"], petals:["flower","Petals"]
  }
  const button = (text,action,style="",extra="") => `<button class="press ${style}" data-action="${action}" ${extra}><span>${text}</span></button>`
  const cash = s => `<div class="purse">${icon("coin")}<b id="balance">${money(s.coins)}</b></div>`
  const limit = key => (f.tools[key]||f.bots[key]).prices.length
  const lv = (s,k) => s.level[k] ? "Lv."+s.level[k] : "New"
  const mark = (s,k) => `<span class="lv">${lv(s,k)}</span>`
  const price = (s,k) => {
    const n = f.cost(s,k)
    if (n === undefined) return '<span class="maxed">'+icon("gem")+' Max</span>'
    const priceText = n >= 1e4 ? compact(n) : money(n)
    if (!f.unlocked(s,k)) return `<button class="locked" data-buy="${k}">${icon("lock")}<span>${s.count.trips} / ${f.bots[k].gate}<small>trains</small></span></button>`
    return `<button class="press shopCost ${f.canBuy(s,k)?"":"quiet"}" data-buy="${k}" aria-label="Buy ${(f.tools[k]||f.bots[k]).name} for ${n} coins">${icon("coin")}<span>${priceText}</span></button>`
  }
  function toolText(s,k) {
    const now = s.level[k]
    const after = Math.min(now+1,limit(k))
    const fmt = fn=>fn(now)+(after>now?" → "+fn(after):"")
    if (k==="hand") return "Power "+fmt(n=>2+n)+" · "+(8+3.5*after)+"% crit"
    if (k==="can") return fmt(n=>Number((3.8+n*1.3).toFixed(1))+"s")+" per tap"
    if (k==="plot") return fmt(n=>(n+3)+"×"+(n+3))+" beds"
    if (k==="wagon") return fmt(n=>15+n*5)+" slots · "+(2+after)+" petals"
    return fmt(n=>(100+n*25)+"%")+" per crop"
  }
  function upgrades(s) {
    return '<div class="intro"><span>Improve your farm</span>'+cash(s)+'</div><div class="goods">'
      + f.gear.map(k=>`<article class="row" data-row="${k}">
          <div class="artBox">${icon(k)}</div>
          <div class="details"><h3>${f.tools[k].name} ${mark(s,k)}</h3><p>${toolText(s,k)}</p></div>
          ${price(s,k)}
        </article>`).join("")+'</div>'
  }
  const jobLabels = {drill:"Seed drill", rain:"Sprinkler", bee:"Picking drone"}
  function machines(s) {
    return '<div class="intro"><span>Automatic crew</span>'+cash(s)+'</div><div class="goods">'
      + f.jobs.map(k=>{
        const m = f.bots[k]
        const level = s.level[k]
        const period = m.periods[Math.max(0,level-1)]
        const next = m.periods[level]
        const sec = level && next ? period+"s → "+next+"s" : "Every "+period+"s"
        return `<article class="row tall" data-row="${k}">
          <div class="artBox">${bot(k,level)}<div class="ticks">${rep(5,i=>'<i class="'+(i<level?"on":"")+'"></i>')}</div></div>
          <div class="details"><h3>${m.name} ${mark(s,k)}</h3><p>${m.job}</p><small>${sec}</small></div>
          ${price(s,k)}
        </article>`
      }).join("")+'</div><div class="footnote">'+icon("gem")+'<span>Buzzby waits 5s for gold. Pick it yourself for ×9. The drone earns ×3.</span></div>'
  }
  function helpers(s) {
    return '<div class="intro centered">A golden shift lasts 5 minutes</div><div class="goods">'
      + f.jobs.map(k=>{
        const active = f.helperTime(s,k)
        const job = s.level[k] ? "Doubles "+f.bots[k].name+"’s speed" : f.bots[k].job
        const action = active ? `<span class="countdown" data-clock="${k}">${clock(Math.ceil(active))}</span>`
          : button(icon("film")+" Watch","ad","orange",`data-job="${k}"`)
        return `<article class="row tall"><div class="artBox">${bot(k,s.level[k],true)}</div>
            <div class="details"><h3>${jobLabels[k]}</h3><p>${job}</p><small>${active?"On duty":"5 min"}</small></div>${action}</article>`
      }).join("")+'</div><div class="footnote">'+icon("film")+'<span>Watch a 3-second sample ad. Helpers work offline, too.</span></div>'
  }
  function book(s) {
    return `<div class="intro"><span>${f.rank(s)} / ${f.crops.length} discovered</span>${cash(s)}</div>
      <div class="albums">${f.crops.map(({id,name})=>{
        const found = id<=s.best
        const taken = s.collected[id]
        const action = taken ? '<span class="owned">'+icon("check")+' Claimed</span>' :
          button(icon("coin")+" "+compact(f.bookReward(id)),"collect","orange",`data-id="${id}" aria-label="Claim ${name} reward"`)
        return `<article class="album ${found?"":"unknown"}" data-crop="${id}">
          <div class="portrait">${crop(id)}<i>${id+1}</i></div>
          <div class="entry"><h3>${found ? name:"???"}</h3>
            ${found ? '<small>'+icon("coin")+money(f.price(s,id))+' each</small>'+action : icon("lock")+"<small>Merge Lv." +id+"</small>"}
          </div></article>`
      }).join("")}</div><p class="tip">New crops stay on your farm after merging.</p>`
  }
  function seeds(s) {
    return '<div class="intro"><span>Two of a kind go up one level</span></div><div class="goods">'
      + f.crops.filter(c=>s.seeds[c.id]).map(c=>{
        const n = s.seeds[c.id]
        const can = n>=2 && c.id<f.crops.length-1
        return `<article class="row"><div class="artBox">${crop(c.id)}</div><div class="details"><h3>${c.name} ×${compact(n)}</h3><p>Lv.${c.id+1}</p></div>${can?button("Merge","single","purple",`data-id="${c.id}"`):""}</article>`
      }).join("")+'</div><div class="panelActions">'+button("Merge All","merge","purple")+'</div>'
  }
  const rabbit = () => svg(at(50,53,1.3,Valley.bunny()),"0 0 100 100","pip")
  const flip = (s,k,title) => `<div class="switchLine"><h3>${title}</h3><button data-toggle="${k}" role="switch" aria-label="${title}" aria-checked="${s[k]}" class="switch"><i></i>${s[k]?"On":"Off"}</button></div>`
  function settings(s) {
    return `<div class="brand">${rabbit()}<div><h3>Puffroot Express</h3><p>${s.count.trips} trains · ${money(s.count.picked)} crops</p></div></div>
      <div class="settingsBox">${flip(s,"sound","Sound effects")}${flip(s,"motion","Animations")}</div>
      <div class="panelActions">${button("How to play","guide","blue")}${button("Start over","reset","coral")}</div>
      <div class="tip" id="saveNote">Progress saved on this device · v0.2.2</div>`
  }
  function guide() {
    return '<div class="guideList">'+[
      ["seed","Plant","Tap an empty bed or drag across a row to plant several seeds."],
      ["drop","Water","Tap or drag over sprouts to water them. Blue bars show growth."],
      ["crop0","Pick","Tap ripe crops or drag across them. Repeat until the marks disappear."],
      ["gold0","Catch gold","Gold pays ×9 by hand or ×3 by drone. Critical picks double the price."],
      ["wagon","Deliver","Crops fill the car. Tap the full car to send it now or let Pip leave automatically. Earn coins and petals."],
      ["packet","Grow new crops","Draw seeds with petals. Drag a pair together, tap both or use Merge All. Claim gifts in the Crop Book."],
      ["drill1","Automate","Buy machines after 4, 9 and 16 trips. Helpers take a 5-minute shift."],
      ["coin","While away","Your crew keeps working for up to 2 hours. The farm stand pays for one top crop every 30s."]
    ].map(([pic,title,text])=>`<article>${icon(pic)}<div><h3>${title}</h3><p>${text}</p></div></article>`).join("")+'</div>'
  }
  function station(s) {
    const earned = Math.round(s.crate.sum*(1+s.level.wagon*.08))
    return `<div class="brand">${rabbit()}<div><h3>All aboard!</h3><p>${s.count.trips} trips · ${money(s.count.revenue)} coins</p></div></div>
      <div class="ticket"><div><h3>Next load</h3><b>${s.crate.n} / ${f.capacity(s)}</b></div>
        <div><h3>On board</h3><b>${icon("coin")}${money(earned)}</b></div>
        <div><h3>Petals per trip</h3><b>${icon("flower")}+${f.petals(s)}</b></div>
        <div><h3>Freight bonus</h3><b>+${s.level.wagon*8}%</b></div></div>
      <p class="tip">Tap the full car to send it now. Pip also leaves automatically. Keep picking for the next trip.</p>
      <div class="panelActions">${button("Upgrade car","tools")}</div>`
  }
  function away(s,result) {
    const minutes = Math.floor(result.time/60)
    const time = minutes>0?minutes+" min":Math.floor(result.time)+"s"
    return `<div class="brand">${rabbit()}<div><h3>${time} away</h3><p>${result.trips} trains reached market</p></div></div>
      <div class="ticket"><div><h3>Farm stand</h3><b>${icon("coin")}+${money(result.stand)}</b></div>
      <div><h3>Railway</h3><b>${icon("coin")}+${money(result.coins-result.stand)}</b></div></div>
      <div class="prize">${icon("coin")}+${money(result.coins)} ${icon("flower")}+${money(result.flowers)}</div>
      <p class="tip">Added to your balance. Earnings cover up to 2 hours away.</p>
      <div class="panelActions">${button("Back to the farm","close")}</div>`
  }
  function ad(s,k) {
    return `<div class="movie"><div class="sun"></div>${bot(k,s.level[k],true)}<h3>${jobLabels[k]}</h3><p>5 minutes on your farm</p></div>
      <div class="meter" id="adBar"><i></i><b>3s</b></div>
      <p class="tip">Sample ad · Closing early cancels the reward.</p>`
  }
  function petals(s) {
    return `<div class="brand">${icon("flower")}<div><h3>${money(s.flowers)} petals</h3><p>Each full train pays ${f.petals(s)} petals.</p></div></div>
      <p class="tip">Draw a seed for 2 petals. Merge matching seeds to discover valuable new crops. Hold Draw for more.</p>
      <div class="panelActions">${button("Got it","close","blue")}</div>`
  }
  const reset = () => '<div class="brand">'+crop(0)+'<div><h3>Erase this farm?</h3><p>All crops, machines and coins will be lost on this device.</p></div></div><div class="panelActions">'+button("Keep farm","close","blue")+button("Erase farm","erase","coral")+'</div>'
  const renderers = { tools:upgrades, bots:machines, helpers, book, settings, guide, reset, seeds, station, ad, petals, away }
  let name = ""
  let arg = null
  let prev = ""
  let focused
  let cached = true
  function key(s) {
    const common = Object.values(s.level).join()
    switch (name) {
      case "tools": return common+":"+s.coins
      case "bots": return common+":"+s.coins+":"+s.count.trips
      case "book": return s.collected.join()+s.best+s.coins
      case "seeds": return s.seeds.join()
      case "helpers": return f.jobs.map(k=>f.helperTime(s,k)>0).join()
      case "settings": return ""+s.sound+s.motion+cached
      case "station": return [s.crate.n,s.count.trips,s.crate.sum].join()
      default: return name
    }
  }
  function refresh(s,force=false) {
    if (!name) return
    const next = key(s)
    if (force || next!==prev) {
      const area = el("content")
      const scroll = force ? 0 : area.scrollTop
      area.innerHTML = renderers[name](s,arg)
      area.scrollTop = scroll
      if (name==="settings" && !cached) set(el("saveNote"),"Storage unavailable · This session only")
      prev = next
    }
    if (name==="helpers") {
      el("content").querySelectorAll("[data-clock]").forEach(node=>set(node,clock(Math.ceil(f.helperTime(s,node.dataset.clock)))))
    }
  }
  function open(s,id,data) {
    if (!renderers[id]) return
    if (!name) focused = document.activeElement
    name = id
    arg = data
    const [pic,title] = headers[name]
    el("modalName").innerHTML = icon(pic)+title
    el("panel").dataset.panel = id
    el("shade").hidden = false
    el("toast").hidden = true
    el("close").focus({preventScroll:true})
    for (const id of ["vista","garden","platform","nursery","nav"]) el(id).inert = true
    refresh(s,true)
    FarmView.animate(el("panel"),[{transform:"translateY(3rem) scale(.93)",opacity:0},{transform:"translateY(-.35rem) scale(1.015)",opacity:1,offset:.74},{transform:"none",opacity:1}],220)
  }
  function close() {
    if (!name) return
    el("buyHint").hidden = true
    name = ""
    el("shade").hidden = true
    el("content").replaceChildren()
    for (const id of ["vista","garden","platform","nursery","nav"]) el(id).inert = false
    if (focused && focused.isConnected) focused.focus({preventScroll:true})
  }
  function adTime(remaining) {
    if (name !== "ad") return
    const node = el("adBar")
    node.firstElementChild.style.width = (1-remaining/3000)*100+"%"
    set(node.lastElementChild,Math.ceil(remaining/1000)+"s")
  }
  return { open, close, refresh, adTime, get name() {return name}, get arg() {return arg}, storage(works) {cached=works} }
})()
