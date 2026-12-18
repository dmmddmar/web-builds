const FarmView = (() => {
  const f = Puff
  const { icon, crop, bot, rep } = Art
  const el = id => document.getElementById(id)
  const money = n => Math.round(n).toLocaleString("en-US")
  const compact = n => {
    if (n < 1000) return String(n)
    const power = Math.min(5,Math.floor(Math.log10(n)/3))
    return Number((n / (1000**power)).toFixed(1)) + ["","K","M","B","T","Q"][power]
  }
  const clock = n => Math.floor(n/60) + ":" + String(Math.floor(n%60)).padStart(2,"0")
  const keyOf = (node,key) => {
    if (node._lastKey === key) return false
    node._lastKey = key
    return true
  }
  const set = (node,text) => { if (node.textContent !== String(text)) node.textContent = text }
  const badge = (id,text,extra="") => {
    const node = el(id)
    if (!keyOf(node,text)) return
    node.querySelector(".navBadge")?.remove()
    if (text) node.insertAdjacentHTML("beforeend",`<i class="navBadge ${extra}">${text}</i>`)
  }
  const rect = item => (typeof item === "string" ? el(item) : item).getBoundingClientRect()
  const center = item => {
    const r = rect(item)
    const base = rect("game")
    return [r.left + r.width/2 - base.left, r.top + r.height/2 - base.top]
  }
  const pixel = () => el("game").clientWidth / 400
  const choose = (node, html, key) => {
    if (keyOf(node, key ?? html)) node.innerHTML = html
  }
  let motion = true
  let chosen = null
  let hint = ""
  let until = 0
  let toastId
  let paidId
  let findId
  let currentTrip
  function fitStation() {
    const available = parseFloat(el("game").style.getPropertyValue("--available"))
    const side = parseFloat(el("patch").style.getPropertyValue("--side"))
    el("platform").classList.toggle("compact",available-side<2.2)
  }
  function fit() {
    const { width, height } = rect("safe")
    const wide = width/height > .61
    const framed = wide && width > 610 && height > 560
    const h = framed ? Math.min(height - 26,1140) : height
    const w = Math.min(width, h * (wide ? .485 : .61), 520)
    const u = w/400
    const room = Math.min(980,h/u)
    const mix = Math.max(0,Math.min(1,(room-680)/172))
    const extra = Math.max(0,room-862)
    document.documentElement.style.fontSize = u*10 + "px"
    const g = el("game")
    g.style.height = room / 10 + "rem"
    const rows = {vista:106+mix*23,platform:79+mix*19,tray:120+mix*23+extra*.06,nav:59+mix*14+extra*.04}
    for (const [k,v] of Object.entries(rows)) g.style.setProperty("--"+k,v/10+"rem")
    const garden = room - Object.values(rows).reduce((a,b)=>a+b)
    g.style.setProperty("--available",(garden - (room<778?60:76))/10+"rem")
    g.style.setProperty("--hud",.89+mix*.11)
    g.classList.toggle("framed",framed)
    g.classList.toggle("low",room < 778)
    fitStation()
    if (wide && !el("backdrop").firstChild) el("backdrop").innerHTML=Valley.meadow()
    el("backdrop").hidden = !wide
  }
  function mount() {
    document.body.insertAdjacentHTML("afterbegin",Art.sprites())
    el("rails").innerHTML = Valley.rails()
    el("train").innerHTML = Valley.train()
    el("lawn").innerHTML = Valley.meadow()
    document.querySelectorAll("[data-icon]").forEach(node=>node.innerHTML=icon(node.dataset.icon))
    fit()
    window.addEventListener("resize",fit)
    window.visualViewport?.addEventListener("resize",fit)
  }
  function meter(node, n, max) {
    if (!keyOf(node,n+"/"+max)) return
    node.querySelector("i").style.width = 100*n/max+"%"
    set(node.querySelector("b"),n+" / "+max)
  }
  function mission(s) {
    const m = f.current(s)
    const node = el("mission")
    if (!keyOf(node,s.mission+"-"+m?.n)) return
    node.classList.toggle("ready",!!m?.done)
    set(el("questId"),"Mission " + Math.min(s.mission+1,f.missions.length) + "/" + f.missions.length)
    set(el("questText"),m?.text || "Valley champion")
    el("questText").classList.toggle("long",m?.text.length>17)
    meter(node.querySelector(".meter"),m?.n ?? 1, m?.goal ?? 1)
    el("claim").innerHTML = !m ? icon("gem") : m.done ? "Claim!" : icon("coin")+"+"+compact(m.reward)
  }
  function wagon(s) {
    const trip = s.train
    const left = trip ? trip.end - s.t : 0
    const waiting = f.waiting(s)
    const moving = trip && !waiting ? trip : null
    const duration = trip ? trip.end-trip.depart : 0
    const loaded = waiting || moving && motion && left>=duration*.47
    const car = loaded ? trip : s.crate
    const cap = loaded ? trip.n : f.capacity(s)
    const quote = loaded ? trip.pay : Math.round(car.sum*(1+s.level.wagon*.08))
    const engine = el("engine")
    if (keyOf(el("station"),waiting?"send":moving?"travel":"details")) {
      el("platform").classList.toggle("waiting",waiting)
      el("readyCar").hidden = !waiting
      el("station").setAttribute("aria-label",waiting?"Send the full freight car now":moving?"Train in transit":"Train details")
    }
    if (currentTrip !== moving) {
      currentTrip = moving
      engine.classList.remove("go")
      if (moving) {
        engine.style.animationDuration = duration+"s"
        engine.style.animationDelay = (left-duration)+"s"
        void engine.offsetWidth
        engine.classList.add("go")
      }
    }
    if (keyOf(el("freight"),s.level.wagon)) el("freight").innerHTML = Valley.car(s.level.wagon)
    if (keyOf(el("heap"),car.top.join())) el("heap").innerHTML = Valley.load(car.top)
    meter(el("load"),car.n,cap)
    const amount = el("quote").querySelector("b")
    set(amount,compact(quote))
    if (keyOf(amount,quote>=1000)) amount.style.fontSize = quote >= 1000 ? ".79em" : "1em"
    el("journey").hidden = !(moving && left < duration*.74 && left > duration*.26 && motion)
    if (!el("journey").hidden && keyOf(el("journey"),car.n+"-"+cap+"-"+s.crate.n)) {
      el("journey").innerHTML = icon("wagon")+"Next load &nbsp;"+s.crate.n+" / "+f.capacity(s)
    }
  }
  function tile(s,p,i) {
    const node = el("field").children[i]
    const tx = p ? f.progress(s,p) : 0
    const ready = p && p.ripe <= s.t
    const stage = ready ? 3 : Math.min(2,Math.floor(tx*3))
    const timer = ready && p.gold && (s.level.bee > 0 || f.helperTime(s,"bee") > 0)
    const key = p ? [p.id,stage,p.gold,p.health,f.damage(s),timer].join("/") : "empty"
    if (keyOf(node,key)) {
      const was = node.classList.contains("growing")
      node.className = "tile "+(!p?"empty":ready?"ripe":"growing")+(p?.gold?" gold":"")
      let html = ""
      let label = "Plant a seed"
      if (!p) {
        html = '<span class="emptySign"></span>'
      } else {
        const name = f.crops[p.id].name
        label = (ready?"Pick ":"Water ")+(p.gold?"gold ":"")+name
        html = '<span class="bounty">' + Art.rooted(p.id,p.gold,stage) + '</span>'
        if (p.gold) html += icon("spark","glint") + icon("spark","glint second")
        if (ready) {
          const left = Math.ceil(p.health / f.damage(s))
          const count = Math.ceil(f.toughness(p.id) / f.damage(s))
          html += '<span class="pips">'+rep(count,k=>'<i class="'+(k<left?"":"used")+'"></i>')+'</span>'
          if (timer) html += '<span class="goldTimer"><b></b></span>'
          label += ", "+left+" taps left"
        } else {
          html += icon("drop","waterMark") + '<span class="stage"><i></i></span>'
        }
      }
      node.setAttribute("aria-label",label+" · "+(i+1))
      node.innerHTML = html
      if (was && ready) bounce(node.querySelector(".bounty"),1.21)
    }
    if (timer) {
      const remaining = Math.max(0, Math.max(p.ripe+f.goldWait,p.hold)-s.t)
      const badge = node.querySelector(".goldTimer")
      const seconds = Math.ceil(remaining)
      if (keyOf(badge,Math.ceil(remaining*10))) {
        set(badge.firstElementChild,seconds ? seconds+"s" : "!")
        badge.classList.toggle("last",seconds<=2)
        badge.style.setProperty("--time",Math.min(1,remaining/f.goldWait)*360+"deg")
      }
    }
    if (p && !ready) {
      const bar = node.querySelector(".stage")
      const fraction = Math.max(.045,Math.floor(tx*100)/100)
      if (keyOf(bar,fraction)) bar.style.setProperty("--grown",fraction)
    }
  }
  function garden(s) {
    const w = f.size(s)
    const field = el("field")
    if (keyOf(field,w)) {
      el("patch").style.setProperty("--side",(23.6+3*(w-3))+"rem")
      fitStation()
      field.dataset.w = w
      field.style.setProperty("--w",w)
      field.innerHTML = rep(w*w,i=>`<button class="tile" data-tile="${i}" style="--phase:-${(i*.27)%1.6}s"></button>`)
    }
    s.field.forEach((p,i)=>tile(s,p,i))
    const workers = el("workers")
    const levels = f.jobs.map(k=>[s.level[k],f.helperTime(s,k)>0].join(":")).join()
    if (keyOf(workers,levels)) {
      workers.innerHTML = f.jobs.map(k=>{
        const gold = f.helperTime(s,k)>0
        if (!gold && !s.level[k]) return ""
        return `<button id="job-${k}" class="worker ${k} ${gold?"active":""}" data-open="${gold?"helpers":"bots"}" aria-label="${f.bots[k].name}">${bot(k,s.level[k],gold)}<b></b></button>`
      }).join("")
    }
    let timer = ""
    for (const k of f.jobs) {
      const time = Math.ceil(f.helperTime(s,k))
      if (time) timer = !timer || time < timer ? time : timer
      const worker = el("job-"+k)
      if (worker) set(worker.querySelector("b"),time ? clock(time) : "Lv."+s.level[k])
    }
    badge("helpers",timer?clock(timer):"","timer")
  }
  function advice(s) {
    const m = f.current(s)
    let text
    if (hint && s.t < until) text = hint
    else if (f.waiting(s)) text = icon("wagon")+"Full car! Leaving soon"
    else if (s.train && !s.count.trips) text = icon("flower")+"Deliveries earn coins and petals"
    else if (s.field.some(p=>p?.gold && p.ripe<=s.t)) text = icon("gem")+"Hand-pick gold for ×9"
    else if (!s.count.trips) text = icon("wagon")+"Fill the car to sell · "+(f.capacity(s)-s.crate.n)+" left"
    else if (!s.level.drill && s.count.merges && !f.unlocked(s,"drill")) text = icon("drill1")+"Planter unlocks after "+f.bots.drill.gate+" trips"
    else if (!s.level.drill && f.unlocked(s,"drill") && !f.canBuy(s,"drill")) text = icon("drill1")+"Save "+icon("coin")+f.cost(s,"drill")+" for a planter"
    else if (m?.action === "book" && !m.done) text = icon("book")+"Claim a book reward"
    else text = crop(s.best)+f.crops[s.best].name+icon("coin")+money(f.price(s,s.best))
    choose(el("advice"),text)
  }
  function hintFor(s,text,time = 2.4) {
    hint = text
    until = s.t + time
    advice(s)
  }
  function seedList(s) {
    const list = []
    const order = s.seeds.map((n,id)=>({id,n})).filter(e=>e.n)
    order.sort((a,b)=>Number(b.n>=2 && b.id<9)-Number(a.n>=2 && a.id<9) || a.id-b.id)
    for (const {id,n} of order) {
      if (n >= 2 && id < f.crops.length-1) list.push({id,n:1},{id,n:n-1})
      else list.push({id,n})
    }
    return list
  }
  function slots(s) {
    const belt = el("cards")
    const status = s.seeds.join(".")+"-"+chosen
    if (!keyOf(belt,status)) return
    const list = seedList(s)
    const max = 6
    let visible = list.slice(0,max)
    if (list.length > max) visible = list.slice(0,max-1).concat([{ overflow:list.length-max+1 }])
    const cards = visible.map(({id,n,overflow},i)=>{
      if (overflow) return `<button class="card more" data-open="seeds">+${overflow}</button>`
      const selected = chosen === i
      const pair = s.seeds[id]>=2 && id<f.crops.length-1
      return `<button class="card ${pair?"pair":""} ${selected?"chosen":""}" data-seed="${id}" data-slot="${i}" aria-label="${f.crops[id].name} seed, level ${id+1}, ${n} in stack">${crop(id)}<b>Lv.${id+1}</b>${n>1?"<em>×"+compact(n)+"</em>":""}</button>`
    }).join("")
    belt.innerHTML = cards + rep(max-visible.length,()=>`<button class="card blank" data-action="draw" aria-label="Draw a seed">${icon("plus")}</button>`)
  }
  function select(s,index) {
    chosen = index
    slots(s)
  }
  function update(s) {
    motion = s.motion
    const g = el("game")
    g.classList.toggle("still",!motion)
    for (const [id,amount] of [["coins",s.coins],["flowers",s.flowers]]) {
      const b = el(id).querySelector("b")
      if (!keyOf(b,amount)) continue
      const value = amount >= 1e6 ? compact(amount) : money(amount)
      set(b,value)
      b.style.fontSize = value.length>=7 ? ".86em" : "1em"
    }
    mission(s)
    garden(s)
    wagon(s)
    advice(s)
    slots(s)
    const good = f.canMerge(s)
    const draw = s.flowers>=f.flowerCost
    el("merge").classList.toggle("glow",good)
    el("draw").classList.toggle("glow",!good && draw)
    badge("tools",f.gear.some(k=>f.canBuy(s,k))?"!":"")
    badge("bots",f.jobs.some(k=>f.canBuy(s,k))?"!":"")
    const rewards = s.collected.filter((claimed,id)=>!claimed && id<=s.best).length
    badge("book",rewards || "")
  }
  function animate(node, frames, duration, easing = "ease-out", delay = 0, after) {
    if (!node || !node.animate || !motion) {
      after?.()
      return
    }
    const a = node.animate(frames,{ duration, easing, delay, fill:"backwards" })
    if (after) a.onfinish = a.oncancel = after
    return a
  }
  function bounce(node,scale = 1.15) {
    return animate(node,[
      {transform:"scale(.85,.76)"},{transform:"scale("+scale+","+(scale+.04)+")",offset:.42},{transform:"scale(.97,1.04)",offset:.74},{transform:"scale(1)"}
    ],290)
  }
  function toast(message) {
    clearTimeout(toastId)
    const t = el("toast")
    t.innerHTML = message
    t.hidden = false
    toastId = setTimeout(()=>t.hidden=true,1950)
  }
  function effect(x,y,size,html,cls) {
    const node = document.createElement("span")
    node.className = "fx "+cls
    const scale = pixel()
    node.style.cssText = "width:"+size*scale+"px;height:"+size*scale+"px;left:"+x+"px;top:"+y+"px"
    node.innerHTML = html
    el("effects").append(node)
    return node
  }
  function travel(html,from,to,dimension = 36,time = 455,lift = 50,delay = 0) {
    if (!motion) return
    const [x,y] = Array.isArray(from) ? from : center(from)
    const [tx,ty] = Array.isArray(to) ? to : center(to)
    const node = effect(x,y,dimension,html,"floating")
    const frames = Array.from({length:11},(_,i)=>{
      const t = i*.1
      const dx = (tx-x)*t
      const dy = (ty-y)*t-Math.sin(t*Math.PI)*lift*pixel()
      const k = 1-.55*t*t+Math.sin(t*Math.PI)*.21
      return { transform:`translate(-50%,-50%) translate(${dx}px,${dy}px) scale(${k}) rotate(${Math.sin(t*Math.PI*1.5)*18}deg)`,opacity:t>.97?.45:1 }
    })
    animate(node,frames,time,"ease-in",delay,()=>node.remove())
  }
  function scatter([x,y],colors,n,dist=39,size=10,delay=0) {
    if (!motion || el("effects").childElementCount>78) return
    const scale = pixel()
    for (let i=0;i<n;i++) {
      const t = (i+Math.random()*.9)/n * 6.28
      const d = scale * dist * (.54+Math.random()*.57)
      const dx = Math.cos(t)*d
      const dy = Math.sin(t)*d
      const tag = colors[i%colors.length]
      const plain = tag[0] === "#"
      const bit = effect(x,y,size*(.55+Math.random()*.75),plain?"":icon(tag),plain?"puff":"")
      if (plain) bit.style.backgroundColor = tag
      animate(bit,[
        {opacity:.95,transform:"translate(-50%,-50%) scale(.36)"},
        {opacity:1,transform:`translate(${dx*.75}px,${dy*.8-9*scale}px) rotate(60deg)`,offset:.56},
        {opacity:0,transform:`translate(${dx}px,${dy+10*scale}px) scale(.31) rotate(145deg)`}
      ],360+Math.random()*180,"ease-out",delay,()=>bit.remove())
    }
  }
  function float([x,y],html,cls="",delay=0) {
    const scale = pixel()
    const midX = Math.max(48*scale,Math.min(el("game").clientWidth-48*scale,x))
    const node = effect(midX,y,0,html,"number "+cls)
    if (!motion) {
      node.style.top = (y-24*scale)+"px"
      setTimeout(()=>node.remove(),460)
      return
    }
    animate(node,[
      {transform:"translateY(-.1rem) scale(.65)",opacity:0},
      {transform:"translateY(-2rem) scale(1.11)",opacity:1,offset:.21},
      {transform:"translateY(-3.1rem) scale(1)",opacity:1,offset:.65},
      {transform:"translateY(-5.3rem) scale(.86)",opacity:0}
    ],790,"ease-out",delay,()=>node.remove())
  }
  function pulse(pos) {
    if (!motion) return
    const node = effect(...pos,50,"","wave")
    animate(node,[{transform:"translate(-50%,-50%) scale(.53)",opacity:.95},{transform:"translate(-50%,-50%) scale(1.75)",opacity:0}],325,"ease-out",0,()=>node.remove())
  }
  function income(value,flowers=0,from="carInfo") {
    const note = el("payment")
    note.innerHTML = icon("coin")+"<b>+"+money(value)+"</b>"+(flowers ? icon("flower")+"<b>+"+money(flowers)+"</b>" : "")
    clearTimeout(paidId)
    note.hidden = true
    void note.offsetWidth
    note.hidden = false
    paidId = setTimeout(()=>note.hidden=true,1655)
    const source = center(from)
    for (let i=0;i<6;i++) {
      travel(icon("coin"),[source[0]+(Math.random()-.5)*62*pixel(),source[1]],"coins",28,460,26,i*50)
      if (i<flowers && i<4) travel(icon("flower"),source,"flowers",29,540,36,70+i*56)
    }
    bounce(el("coins"))
    if (flowers) bounce(el("flowers"))
  }
  function action(s,type,d) {
    if (type === "pay") {
      Sounds.play("pay")
      income(d.pay,d.flowers)
      return
    }
    if (type === "launch") {
      Sounds.play("launch")
      return
    }
    const node = el("field").children[d.i]
    if (!node) return
    const pos = center(node)
    const job = el("job-"+d.machine)
    const size = 3/f.size(s)
    const delay = job && d.machine !== "bee" ? 205 : 0
    if (job) {
      bounce(job.querySelector(".icon"))
      if (d.machine !== "bee") travel(icon(d.machine==="drill"?"seed":"drop"),job,pos,26,250,27)
      else if (motion) {
        const [startX,startY] = center(job)
        const cable = effect(startX,startY,1,"","tractor")
        cable.style.width = Math.hypot(pos[1]-startY,pos[0]-startX)+"px"
        cable.style.transform = "rotate("+Math.atan2(pos[1]-startY,pos[0]-startX)+"rad)"
        animate(cable,[{opacity:.04},{opacity:.83,offset:.36},{opacity:0}],245,"ease-out",0,()=>cable.remove())
      }
    } else {
      Sounds.play(d.crit ? "crit" : d.gold && type==="pick" ? "gold" : type)
      pulse(pos)
    }
    switch (type) {
      case "plant":
        scatter(pos,["#9a4c26","#f6af57","seed","#f3d171"],job?3:7,36*size,9*size,delay)
        break
      case "water":
        scatter(pos,["#a7f9ff","drop","#36eaff","drop","#edffff"],job?4:9,41*size,14*size,delay)
        if (!job) float(pos,(d.crit ? "Crit! " : "")+"−"+Number(d.amount.toFixed(1))+"s","cold")
        break
      case "tug":
        scatter(pos,["#fff4a8","spark","#c5ef44"],6,45*size,13*size)
        if (d.crit) float(pos,"Crit!","rare")
        break
      case "pick":
        scatter(pos,d.gold?["spark","#fff383","coin","spark"]:["#b6f556","#f9f680","spark","#fb9b61"],d.gold?14:7,45*size,13*size)
        const dropOff = s.train ? center("station") : "carInfo"
        travel(crop(d.id,d.gold),pos,dropOff,60*size,466,54)
        float(pos,(d.crit?"Crit! ":"")+(d.gold?"×"+d.rate+" ":"")+icon("coin")+"+"+compact(d.value),job?"machine":d.gold||d.crit?"rare":"",35)
        break
    }
    animate(node,[{transform:"scale(.92)"},{transform:"scale(1.036)",offset:.54},{transform:"scale(1)"}],200,"ease-out",delay)
  }
  function drawEffect(id) {
    const card = el("cards").querySelector('[data-seed="'+id+'"]') || el("cards").lastChild
    travel(icon("packet"),"draw",card,51,255,41)
    scatter(center(card),["spark","#ffdc4a","petal"],8,45,13,170)
    bounce(card)
    Sounds.play("draw")
  }
  function merged(s,result,positions) {
    const card = el("cards").querySelector('[data-seed="'+result.final+'"]') || el("cards").firstChild
    if (card) {
      const target = center(card)
      positions.slice(0,8).forEach(({id,pos},i)=>travel(crop(id),pos,target,48,325,62+(i%2)*26))
      scatter(target,["spark","#fefb92","petal"],15,69,18,195)
      bounce(card)
    }
    Sounds.play(result.fresh?"fresh":"merge")
    if (result.fresh) {
      hintFor(s,crop(result.final) + f.crops[result.final].name+" unlocked!",2.15)
      clearTimeout(findId)
      const node = el("discovery")
      node.hidden = true
      node.innerHTML = "New crop!" + crop(result.final) + '<span class="name">'+f.crops[result.final].name+icon("coin")+money(f.price(s,result.final))+"</span>"
      void node.offsetWidth
      node.hidden = false
      findId = setTimeout(()=>node.hidden=true,2140)
      scatter(center(node),["flower","spark","coin","petal","#b9ff64"],26,140,21,130)
    } else {
      hintFor(s,crop(result.final) + (result.n>1 ? result.n+" merges!" : f.crops[result.final].name+" seed"),1.85)
    }
  }
  function clean() {
    clearTimeout(findId)
    clearTimeout(paidId)
    clearTimeout(toastId)
    for (const id of ["payment","toast","discovery"]) el(id).hidden = true
    el("effects").replaceChildren()
    chosen = null
    hint = ""
    until = 0
  }
  return { el, set, rect, center, pixel, fit, mount, update, select, seedList, hintFor, money, compact, clock, animate,
    bounce, toast, travel, scatter, float, pulse, income, action, drawEffect, merged, clean }
})()
