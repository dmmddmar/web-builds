const Sounds = (() => {
  let ctx
  let bus
  let on = true
  const allowed = {}
  function toggle(value) {
    on = value
    if (bus) {
      bus.gain.cancelScheduledValues(ctx.currentTime)
      bus.gain.setTargetAtTime(on ? .38 : 0, ctx.currentTime, .006)
    }
  }
  function wake() {
    if (!on) return
    const Engine = window.AudioContext || window.webkitAudioContext
    if (!Engine) return
    if (!ctx) {
      try {
        ctx = new Engine()
        bus = ctx.createGain()
        bus.gain.value = .38
        bus.connect(ctx.destination)
      } catch {
        ctx = null
        return
      }
    }
    if (ctx.state === "suspended" || ctx.state === "interrupted") ctx.resume().catch(()=>{})
  }
  function note(freq, end, delay, duration, volume, type = "sine") {
    const t = ctx.currentTime + delay
    const voice = ctx.createOscillator()
    const envelope = ctx.createGain()
    voice.type = type
    voice.frequency.setValueAtTime(freq,t)
    voice.frequency.exponentialRampToValueAtTime(end,t + duration * .75)
    envelope.gain.setValueAtTime(.0001,t)
    envelope.gain.exponentialRampToValueAtTime(volume,t + .009)
    envelope.gain.exponentialRampToValueAtTime(.0001,t + duration)
    voice.connect(envelope)
    envelope.connect(bus)
    voice.start(t)
    voice.stop(t + duration + .01)
  }
  function chime(notes, gap, volume = .22) {
    notes.forEach((f,i)=>{
      note(f*.96,f,i*gap,.27,volume)
      note(f*2,f*2,i*gap,.19,volume*.2,"triangle")
    })
  }
  function play(action, value = 0) {
    if (!on || !ctx || ctx.state !== "running" || document.hidden) return
    if (ctx.currentTime < (allowed[action] || 0)) return
    allowed[action] = ctx.currentTime + .033
    const k = [1,1.12,1.26,1.5,1.68,2][value % 6] || 1
    switch (action) {
      case "plant":
        note(245,99,0,.097,.3,"triangle")
        note(425*k,240*k,.014,.1,.15)
        break
      case "water":
        note(440*k,870*k,0,.108,.16)
        note(760*k,1120*k,.038,.11,.08)
        break
      case "tug":
        note(245,350*k,0,.096,.2,"triangle")
        break
      case "pick":
        note(340*k,630*k,0,.149,.22)
        note(600*k,780*k,.033,.12,.1,"triangle")
        break
      case "gold": chime([784,988,1175,1568],.05); break
      case "crit": chime([1175,1568],.045,.16); break
      case "launch":
        for (const f of [440,554]) {
          note(.92*f,f,0,.27,.15,"triangle")
          note(.93*f,1.03*f,.19,.52,.18,"triangle")
        }
        break
      case "pay": chime([784,1047,1319,1568,2093],.056); break
      case "draw": chime([494,740],.045); break
      case "merge": chime([523,659,784,1047,1319],.073); break
      case "fresh": chime([392,523,659,784,1047,1319,1568],.082); break
      case "claim": chime([659,988,1319],.055); break
      case "buy": chime([440,660,880,1320],.066); break
      case "deny": note(190,120,0,.17,.18,"triangle"); break
      default: note(580,380,0,.092,.17)
    }
  }
  return { toggle, wake, play }
})()
