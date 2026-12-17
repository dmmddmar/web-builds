;(() => {
  const f = Puff
  const ui = FarmView
  const panel = Panels
  const { el, set, center, rect, money, toast, bounce, hintFor } = ui
  const { icon, crop } = Art
  const storeKey = "puffroot-express-1"
  let state
  let stored
  let now = Date.now()
  let lastSave = now
  let asleep = false
  let selection = null
  let adLeft = 0
  let holding = 0
  let holdPointer = null
  let suppressDraw = 0
  let drag = null
  let paintTime = 0
  const swipes = new Map()
  try { stored = f.read(localStorage.getItem(storeKey)) } catch {}
  state = stored || f.start()
  if (!stored && window.matchMedia("(prefers-reduced-motion: reduce)").matches) state.motion = false
  const sfx = (type,data)=>ui.action(state,type,data)
  function save() {
    state.saved = now
    lastSave = now
    try {
      localStorage.setItem(storeKey,JSON.stringify(state))
      panel.storage(true)
    } catch { panel.storage(false) }
  }
  function show() {
    ui.update(state)
    panel.refresh(state)
    if (!swipes.size) Tutorial.render(state,panel.name)
  }
  function commit() {
    show()
    save()
  }
  function feedback(text, target) {
    Sounds.play("deny")
    toast(text)
    if (target) ui.animate(target,[{transform:"translateX(0)"},{transform:"translateX(-.36rem)"},{transform:"translateX(.4rem)"},{transform:"translateX(-.25rem)"},{transform:"translateX(0)"}],220)
  }
  function deselect() {
    if (selection===null) return
    selection = null
    ui.select(state,null)
  }
  function cancelField() {
    swipes.clear()
    el("coach").classList.remove("touching")
  }
  function open(id, data) {
    cancelField()
    dropGhost()
    stopHold()
    deselect()
    panel.open(state,id,data)
    if (panel.name==="tools" && !state.tutorial.tools) {
      state.tutorial.tools = true
      save()
    }
    Tutorial.render(state,panel.name)
  }
  function dismiss() {
    adLeft = 0
    panel.close()
    Tutorial.render(state,panel.name)
  }
  function restore() {
    const elapsed = Math.max(0,(now-state.saved)/1000)
    const result = f.away(state,elapsed)
    commit()
    if (result) {
      open("away",result)
      Sounds.play("pay")
    }
  }
  function tick() {
    if (asleep) return
    const time = Date.now()
    const delta = Math.max(time-now,0)
    now = time
    if (delta > 15000) {
      if (panel.name==="ad") dismiss()
      const gained = f.away(state,delta/1000)
      save()
      if (gained) open("away",gained)
      return
    }
    f.advance(state,delta/1000,sfx)
    if (panel.name==="ad" && adLeft>0) {
      adLeft = Math.max(0,adLeft-delta)
      panel.adTime(adLeft)
      if (adLeft===0) {
        const job = panel.arg
        dismiss()
        if (f.hire(state,job)) {
          Sounds.play("fresh")
          toast(icon(job+"1G")+f.bots[job].name+" · 5:00 on duty")
          commit()
        }
      }
    }
    if (now-lastSave >= 1300) save()
  }
  function frame(t) {
    if (!asleep && t-paintTime >= 45) {
      paintTime = t
      tick()
      show()
    }
    requestAnimationFrame(frame)
  }
  function sleep() {
    if (asleep) return
    tick()
    cancelField()
    dropGhost()
    stopHold()
    if (panel.name==="ad") dismiss()
    save()
    asleep = true
  }
  function wake() {
    if (!asleep || document.hidden) return
    asleep = false
    now = Date.now()
    try {
      const latest = f.read(localStorage.getItem(storeKey))
      if (latest && latest.saved>state.saved) {
        dismiss()
        ui.clean()
        selection = null
        state = latest
        Sounds.toggle(state.sound)
      }
    } catch {}
    restore()
  }
  function interact(i,gesture) {
    const result = f.touch(state,i,sfx)
    Tutorial.record(state,result,gesture)
    if (result==="full") hintFor(state,"The next car is full!",1.6)
    if (result==="pick" && !state.count.trips && state.crate.n>0) bounce(el("load"),1.07)
    return result
  }
  function swipeTo(event,gesture) {
    const x = event.clientX
    const y = event.clientY
    const px = gesture.x ?? x
    const py = gesture.y ?? y
    const dx = x-px
    const dy = y-py
    const hits = []
    gesture.beds.forEach(({left,right,top,bottom},i)=>{
      if (gesture.keys.has(i)) return
      if (!dx && (px<left || px>right)) return
      if (!dy && (py<top || py>bottom)) return
      const enterX = dx ? ((dx>0?left:right)-px)/dx : 0
      const leaveX = dx ? ((dx>0?right:left)-px)/dx : 1
      const enterY = dy ? ((dy>0?top:bottom)-py)/dy : 0
      const leaveY = dy ? ((dy>0?bottom:top)-py)/dy : 1
      const entry = Math.max(0,enterX,enterY)
      if (entry<=Math.min(1,leaveX,leaveY)) hits.push({i,entry})
    })
    gesture.x = x
    gesture.y = y
    if (!hits.length) return
    tick()
    hits.sort((a,b)=>a.entry-b.entry)
    for (const {i} of hits) {
      gesture.keys.add(i)
      interact(i,gesture)
    }
    show()
  }
  function wireField() {
    const field = el("field")
    field.addEventListener("pointerdown",e=>{
      if (e.button!==0 || panel.name) return
      e.preventDefault()
      deselect()
      field.setPointerCapture(e.pointerId)
      const gesture = {beds:Array.from(field.children,bed=>rect(bed)),keys:new Set()}
      el("coach").classList.add("touching")
      swipes.set(e.pointerId,gesture)
      swipeTo(e,gesture)
    })
    field.addEventListener("pointermove",e=>{
      const gesture = swipes.get(e.pointerId)
      if (!gesture) return
      const events = e.getCoalescedEvents?.()
      if (events?.length) for (const pt of events) swipeTo(pt,gesture)
      swipeTo(e,gesture)
    })
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) field.addEventListener(type,e=>{
      const gesture = swipes.get(e.pointerId)
      if (!gesture) return
      if (type==="pointerup") swipeTo(e,gesture)
      swipes.delete(e.pointerId)
      if (!swipes.size) el("coach").classList.remove("touching")
      commit()
    })
    field.addEventListener("click",e=>{
      const node = e.target.closest("[data-tile]")
      if (!node || e.detail!==0 || panel.name) return
      tick()
      interact(Number(node.dataset.tile))
      commit()
    })
  }
  function draw(fromHold = false) {
    tick()
    if (panel.name) return false
    const id = f.draw(state)
    if (id===-1) {
      if (!fromHold) feedback(icon("flower")+"Need 2 petals. Fill the car!","draw")
      return false
    }
    deselect()
    commit()
    ui.drawEffect(id)
    if (f.canMerge(state)) hintFor(state,"Pair ready! Tap Merge All",2.4)
    else hintFor(state,crop(id)+f.crops[id].name+" · Lv."+(id+1),1.35)
    return true
  }
  function stopHold() {
    clearTimeout(holding)
    holdPointer = null
  }
  function wireHold() {
    const drawButton = el("draw")
    drawButton.addEventListener("pointerdown",e=>{
      if (e.button!==0 || holdPointer!==null || panel.name) return
      holdPointer = e.pointerId
      suppressDraw = 0
      drawButton.setPointerCapture(e.pointerId)
      const repeat = ()=>{
        if (holdPointer!==e.pointerId) return
        suppressDraw = Infinity
        if (draw() && state.flowers>=f.flowerCost) holding = setTimeout(repeat,255)
      }
      holding = setTimeout(repeat,430)
    })
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) drawButton.addEventListener(type,e=>{
      if (e.pointerId!==holdPointer) return
      if (suppressDraw) suppressDraw = Date.now()+380
      stopHold()
    })
    drawButton.addEventListener("pointermove",e=>{
      if (holdPointer!==e.pointerId) return
      const r = rect(drawButton)
      if (e.clientX<r.left-10 || e.clientX>r.right+10 || e.clientY<r.top-10 || e.clientY>r.bottom+10) {
        suppressDraw = Infinity
        stopHold()
      }
    })
  }
  function merge(id=null) {
    const cards = [...el("cards").querySelectorAll(".pair")].filter(n=>id===null || +n.dataset.seed===id)
    const positions = cards.map(card=>({pos:center(card),id:+card.dataset.seed}))
    const result = f.merge(state,id)
    if (!result.n) {
      feedback("Draw two matching seeds first","merge")
      return
    }
    if (panel.name) dismiss()
    deselect()
    commit()
    ui.merged(state,result,positions)
  }
  function seedTap(slot,id) {
    if (selection!==null && selection!==slot && ui.seedList(state)[selection]?.id===id) {
      merge(id)
      return
    }
    selection = selection===slot ? null : slot
    ui.select(state,selection)
    if (selection!==null) {
      const label = id===f.crops.length-1 ? "Top crop!" : state.seeds[id]>=2 ? "Tap its twin to merge" : "Find a second "+f.crops[id].name
      hintFor(state,crop(id)+label,2)
      Sounds.play("tap")
    }
  }
  function dropGhost() {
    if (!drag) return
    el("ghost")?.remove()
    el("cards").querySelectorAll(".dragging,.target").forEach(card=>card.classList.remove("dragging","target"))
    drag = null
  }
  function wireCards() {
    const list = el("cards")
    list.addEventListener("pointerdown",e=>{
      const card = e.target.closest("[data-slot]")
      if (!card || drag || e.button!==0 || panel.name) return
      e.preventDefault()
      drag = {pid:e.pointerId,x:e.clientX,y:e.clientY,card,id:+card.dataset.seed,slot:+card.dataset.slot}
      list.setPointerCapture(e.pointerId)
    })
    list.addEventListener("pointermove",e=>{
      if (!drag || drag.pid!==e.pointerId) return
      if (!drag.ghost && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7) return
      if (!drag.ghost) {
        drag.ghost = document.createElement("span")
        drag.ghost.id = "ghost"
        drag.ghost.innerHTML = crop(drag.id)
        el("game").append(drag.ghost)
        drag.card.classList.add("dragging")
      }
      const g = rect("game")
      drag.ghost.style.left = (e.clientX-g.left)+"px"
      drag.ghost.style.top = (e.clientY-g.top)+"px"
      const over = document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-slot]")
      list.querySelector(".target")?.classList.remove("target")
      if (over && over!==drag.card && +over.dataset.seed===drag.id) over.classList.add("target")
    })
    list.addEventListener("pointerup",e=>{
      if (!drag || drag.pid!==e.pointerId) return
      const over = document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-slot]")
      const {card,ghost,id,slot} = drag
      dropGhost()
      if (over && over!==card && +over.dataset.seed===id) merge(id)
      else if (!ghost && over===card) seedTap(slot,id)
      else if (over && over!==card) feedback("Match two seeds of the same kind")
    })
    for (const type of ["pointercancel","lostpointercapture"]) list.addEventListener(type,e=>{
      if (drag?.pid===e.pointerId) dropGhost()
    })
    list.addEventListener("click",e=>{
      const card = e.target.closest("[data-slot]")
      if (card && e.detail===0) seedTap(+card.dataset.slot,+card.dataset.seed)
    })
  }
  function claim() {
    const task = f.current(state)
    if (!task) return open("book")
    if (task.done) {
      const value = f.claim(state)
      Sounds.play("claim")
      ui.income(value,0,"claim")
      ui.scatter(center("claim"),["spark","#fff07f","coin"],9,48,13)
      bounce(el("mission"),1.05)
      commit()
      return
    }
    const tips = {
      plant:"Tap an empty bed to plant",
      water:"Tap a sprout to speed it up",
      pick:"Tap ripe crops until picked",
      load:"Fill the car for a delivery",
      gold:"Pick shiny gold crops by hand",
      draw:"Tap Draw below the field",
      merge:"Draw seeds and tap Merge All"
    }
    if (tips[task.action]) {
      hintFor(state,tips[task.action],3.2)
      bounce(el("advice"),1.08)
      if (["draw","merge"].includes(task.action)) bounce(el(task.action))
    } else open(task.action)
  }
  function purchase(k) {
    if (!f.unlocked(state,k)) return feedback("Send "+f.bots[k].gate+" trains to unlock")
    const cost = f.cost(state,k)
    if (cost===undefined) return
    if (!f.buy(state,k)) return feedback(icon("coin")+money(cost-state.coins)+" more coins needed")
    Sounds.play("buy")
    const lv = state.level[k]
    if (f.bots[k] && lv===1 || k==="plot") {
      dismiss()
      commit()
      if (k==="plot") {
        const w = f.size(state)
        toast(icon("plot")+"Field expanded · "+w+" × "+w)
        Array.from(el("field").children).forEach((node,i)=>{
          if (i%w===w-1 || i>=w*(w-1)) bounce(node)
        })
      } else {
        const job = el("job-"+k)
        ui.scatter(center(job),["spark","#fff895","petal"],12,61,17)
        toast(icon(k+"1")+ f.bots[k].name+" · "+f.bots[k].job)
        bounce(job)
      }
    } else {
      commit()
      const node = el("content").querySelector('[data-row="'+k+'"] .artBox')
      bounce(node)
    }
  }
  function collect(id) {
    const amount = f.book(state,id)
    if (!amount) return
    Sounds.play("claim")
    commit()
    toast(icon("coin")+"+"+money(amount)+" · "+f.crops[id].name)
    bounce(el("balance"))
    bounce(el("content").querySelector('[data-crop="'+id+'"] .portrait'))
  }
  function toggle(key) {
    state[key] = !state[key]
    if (key==="sound") {
      Sounds.toggle(state.sound)
      Sounds.wake()
      Sounds.play("claim")
    }
    commit()
  }
  function operate(e) {
    const b = e.target.closest("button")
    if (!b || b.dataset.tile!==undefined || b.dataset.slot!==undefined) return
    if (panel.name && !b.closest("#panel")) return
    tick()
    const cmd = b.dataset.action
    if (b.id==="station") {
      if (f.send(state,sfx)) return commit()
      if (state.train) return
      if (el("coach").dataset.step==="load") {
        state.tutorial.load = true
        Sounds.play("tap")
        bounce(el("carInfo"))
        const capacity = f.capacity(state)
        toast(icon("wagon")+state.crate.n+" / "+capacity+" · Pick "+(capacity-state.crate.n)+" more")
        return commit()
      }
    }
    if (b.dataset.open) {
      Sounds.play("tap")
      open(b.dataset.open)
      return
    }
    if (b.dataset.buy) return purchase(b.dataset.buy)
    if (b.dataset.toggle) return toggle(b.dataset.toggle)
    if (cmd==="mission") return claim()
    if (cmd==="draw") {
      if (Date.now()>=suppressDraw || b!==el("draw") || e.detail===0) draw()
      return
    }
    if (cmd==="merge" || cmd==="single") return merge(cmd==="single"?+b.dataset.id:null)
    if (cmd==="collect") return collect(+b.dataset.id)
    if (cmd==="erase" && panel.name==="reset") {
      dismiss()
      ui.clean()
      state = f.start()
      Sounds.toggle(state.sound)
      commit()
      return
    }
    Sounds.play("tap")
    if (cmd==="close") return dismiss()
    if (cmd==="ad") {
      adLeft = 3000
      return open("ad",b.dataset.job)
    }
    if (cmd) open(cmd)
  }
  ui.mount()
  Sounds.toggle(state.sound)
  document.addEventListener("pointerdown",Sounds.wake,{capture:true,passive:true})
  document.addEventListener("keydown",e=>{
    Sounds.wake()
    if (e.key==="Escape") {
      if (panel.name) dismiss()
      else deselect()
    }
  })
  document.addEventListener("contextmenu",e=>e.preventDefault())
  el("game").addEventListener("click",operate)
  el("shade").addEventListener("click",e=>{ if (e.target===el("shade")) dismiss() })
  window.addEventListener("blur",()=>{cancelField();stopHold();dropGhost();if(!asleep) save()})
  window.addEventListener("pagehide",sleep)
  window.addEventListener("pageshow",wake)
  document.addEventListener("visibilitychange",()=>document.hidden?sleep():wake())
  wireField()
  wireHold()
  wireCards()
  restore()
  el("boot").hidden = true
  requestAnimationFrame(frame)
  if (location.protocol!=="file:") {
    const manifest = document.createElement("link")
    manifest.rel = "manifest"
    manifest.href = "./manifest.webmanifest"
    document.head.append(manifest)
  }
  if (location.protocol!=="file:" && window.isSecureContext && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(()=>toast("Offline cache unavailable"))
  }
})()
