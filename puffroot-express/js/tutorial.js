const Tutorial = (() => {
  const f = Puff
  const {el,set} = FarmView
  const verb = {plant:"dragPlant",water:"dragWater",pick:"dragPick"}
  let active = ""
  let marked = []
  function record(s,result,gesture) {
    const action = result==="tug" ? "pick" : result
    if (!verb[action]) return
    const t = s.tutorial
    if (result==="pick" && active==="load") t.load = true
    if (result==="water" && active==="waterDrag") t.waterTip = true
    if (result!=="tug") t[action] = true
    if (!gesture) return
    gesture[action] = (gesture[action] || 0)+1
    if (gesture[action]>=2) t[verb[action]] = true
  }
  function line(s,action) {
    const w = f.size(s)
    const matches = s.field.map(p=>action===(!p?"plant":p.ripe>s.t?"water":"pick"))
    let best = []
    const consider = path=>{
      if (path.length>best.length) best=path
    }
    for (const step of [1,w]) {
      for (let r=0;r<w;r++) {
        let run = []
        for (let c=0;c<w;c++) {
          const i = step===1 ? r*w+c : r+c*w
          if (matches[i]) run.push(i)
          else run=[]
          consider(run)
        }
      }
      if (best.length>1) return best
    }
    if (best.length===1 && action==="plant") {
      for (let r=0;r<w;r++) {
        const beds = []
        for (let c=0;c<w;c++) if (matches[r*w+c]) beds.push(r*w+c)
        if (beds.length>1) return beds
      }
    }
    return best
  }
  function fieldLesson(s) {
    const t = s.tutorial
    const beds = line(s,"plant")
    const sprouts = line(s,"water")
    const crops = line(s,"pick")
    const damaged = s.field.findIndex(p=>p && p.ripe<=s.t && p.health<f.toughness(p.id))
    const row = (step,path,text,picture)=>({step,path,text,picture})
    if (!t.plant && beds.length) return row("plant",[beds[0]],"Tap an empty bed to plant","seed")
    if (!t.dragPlant && beds.length>1 && !t.water && !t.pick) return row("plantDrag",beds,"Drag across beds to plant them all","seed")
    if (!t.water && sprouts.length) return row("water",sprouts,sprouts.length>1?"Tap or drag to water sprouts":"Tap a sprout to water it","drop")
    if (!t.dragWater && !t.waterTip && !t.pick && damaged<0 && sprouts.length>1) return row("waterDrag",sprouts,"Drag across sprouts to water them","drop")
    if (!t.pick && crops.length) {
      if (damaged>=0) {
        const path = crops.includes(damaged) ? crops : [damaged]
        return row("pickAgain",path,path.length>1?"Tap or drag again to pick":"Tap again to pick this crop","crop0")
      }
      return row("pick",crops,crops.length>1?"Tap or drag to pick ripe crops":"Tap a ripe crop to pick it","crop0")
    }
    if (t.pick && !t.load && s.crate.n) return {step:"load",target:"#carInfo",text:"Crops fill the car. Tap to check",picture:"wagon"}
    if (!t.dragPick && crops.length>1) return row("pickDrag",crops,"Drag across crops to pick them","crop0")
    if (!t.dragPlant && beds.length>1) return row("plantDrag",beds,"Drag across beds to plant them all","seed")
    if (!t.dragWater && sprouts.length>1) return row("waterDrag",sprouts,"Drag across sprouts to water them","drop")
    if (!t.pick && !crops.length && sprouts.length) return row("ripen",sprouts,"Water again to ripen crops","drop")
    if ((!t.pick || !t.water) && !sprouts.length && !crops.length && beds.length) return row("replant",beds,"Plant more seeds","seed")
    return null
  }
  function next(s,panel) {
    const t = s.tutorial
    const bot = f.jobs.some(k=>s.level[k]>0)
    const buy = !bot && f.canBuy(s,"drill")
    if (panel) {
      if (panel==="bots" && buy) return {step:"buy",target:'[data-buy="drill"]',text:"Buy Dibble to plant seeds for you"}
      return null
    }
    if (f.waiting(s) && !t.sent) return {step:"send",target:"#carInfo",text:"Tap the full car to send it now",picture:"wagon"}
    if (!s.count.draws && s.flowers>=f.flowerCost) return {step:"draw",target:"#draw",text:"Tap Draw to get a seed",picture:"packet"}
    if (!s.count.merges && f.canMerge(s)) return {step:"merge",target:"#merge",text:"Tap Merge All to combine seeds",picture:"merge"}
    if (buy) return {step:"machines",target:"#bots",text:"Tap Machines to hire a planter",picture:"drill1"}
    if (bot && !t.tools && !f.gear.some(k=>s.level[k]>0)) return {step:"upgrades",target:"#tools",text:"Tap Upgrades to improve your farm",picture:"upgrade"}
    if (!s.count.trips && !s.train && !bot) return fieldLesson(s)
    return null
  }
  function clear() {
    for (const node of marked) node.removeAttribute("data-guided")
    marked=[]
    active=""
    const coach=el("coach")
    coach.hidden=true
    delete coach.dataset.step
    el("lesson").hidden=true
    el("buyHint").hidden=true
    el("advice").hidden=false
  }
  function position(coach,first,last) {
    const base=el("game").getBoundingClientRect()
    const a=first.getBoundingClientRect()
    const b=first===last?a:last.getBoundingClientRect()
    const onField=first.hasAttribute("data-tile")
    const across=first!==last && Math.abs(a.left-b.left)>Math.abs(a.top-b.top)
    const down=first!==last && !across
    const action=active==="draw" || active==="merge" || active==="buy"
    const nx=down ? .72 : .5
    const ny=action ? .8 : across ? .72 : onField && active!=="plant" && !down ? .7 : .5
    const x=a.left+a.width*nx-base.left
    const y=a.top+a.height*ny-base.top
    const ex=b.left+b.width*nx-base.left
    const ey=b.top+b.height*ny-base.top
    const dx = ex-x
    const dy = ey-y
    const props = {x:x+"px",y:y+"px",dx:dx+"px",dy:dy+"px",distance:Math.hypot(dx,dy)+"px",angle:Math.atan2(dy,dx)+"rad"}
    for (const [k,v] of Object.entries(props)) {
      if (coach.style.getPropertyValue("--"+k)!==v) coach.style.setProperty("--"+k,v)
    }
  }
  function render(s,panel) {
    const step = next(s,panel)
    const coach = el("coach")
    if (!step) {
      if (active) clear()
      return
    }
    const field = el("field")
    const nodes = step.path ? step.path.map(i=>field.children[i]) : [document.querySelector(step.target)]
    const first = nodes[0]
    const last = nodes[nodes.length-1]
    if (!first || !last) {
      clear()
      return
    }
    const inPanel = step.step==="buy"
    if (active!==step.step || marked.length!==nodes.length || marked.some((node,i)=>node!==nodes[i])) {
      clear()
      void coach.offsetWidth
      active=step.step
      marked=nodes
      coach.dataset.step=active
      coach.classList.toggle("dragging",first!==last)
      coach.classList.toggle("fieldStep",!!step.path)
      coach.classList.toggle("fromBottom",active==="machines" || active==="upgrades" || active==="load" || active==="send")
      el("route").hidden=first===last
      for (const node of nodes) node.dataset.guided=active
      if (inPanel) {
        set(el("buyHint"),step.text)
        el("buyHint").hidden=false
      } else {
        const text = el("lesson")
        text.innerHTML=Art.icon(step.picture)+"<span>"+step.text+"</span>"
        text.hidden=false
        el("advice").hidden=true
      }
      coach.hidden=false
    }
    if (inPanel) {
      const area = el("content").getBoundingClientRect()
      const box = first.getBoundingClientRect()
      coach.hidden=box.top<area.top || box.bottom>area.bottom
    }
    position(coach,first,last)
  }
  return {record,render,clear,next}
})()
