const Sizzle = (() => {
  let ctx, out, noiseBuffer, lastTick = 0, lastHaptic = 0
  let audioOn = true, vibrateOn = true
  const notes = {
    ui: [[620, 480, .055, .045]],
    place: [[240, 450, .075, .068], [470, 560, .045, .023, .04]],
    flip: [[370, 650, .06, .037]],
    lift: [[550, 690, .07, .065]],
    pack: [[650, 860, .08, .055], [920, 1170, .08, .047, .035]],
    ready: [[830, 820, .12, .026]],
    gold: [[880, 980, .12, .055], [1318, 1318, .14, .045, .06], [1760, 1760, .23, .045, .13]],
    buy: [[523, 523, .14, .074], [659, 659, .13, .074, .075], [784, 784, .19, .074, .15]],
    merge: [[392, 659, .14, .052], [659, 784, .15, .055, .065], [880, 1047, .23, .07, .15], [1319, 1319, .25, .055, .26]],
    draw: [[390, 950, .15, .07], [1080, 1100, .12, .04, .115]],
    paid: [[784, 784, .13, .07], [988, 988, .13, .08, .08], [1175, 1175, .15, .08, .16], [1568, 1568, .28, .076, .255]],
    depart: [[340, 363, .11, .047, 0, 'triangle'], [450, 470, .15, .055, .12, 'triangle'], [112, 220, .46, .044, .24, 'triangle']],
    error: [[234, 176, .11, .038, 0, 'triangle']]
  }

  function enable() {
    if (!audioOn) return
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return
        ctx = new Audio()
        out = ctx.createGain()
        out.gain.value = 0.66
        out.connect(ctx.destination)
        noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.18), ctx.sampleRate)
        const channel = noiseBuffer.getChannelData(0)
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch {}
  }

  function envelope(source, t, span, gain) {
    const vol = ctx.createGain()
    vol.gain.setValueAtTime(.0001, t)
    vol.gain.exponentialRampToValueAtTime(gain, t + .008)
    vol.gain.exponentialRampToValueAtTime(.0001, t + span)
    source.connect(vol)
    vol.connect(out)
  }

  function play(id, pitch = 1) {
    if (!audioOn || !ctx || ctx.state !== 'running' || document.hidden) return
    const now = ctx.currentTime
    if (['place', 'lift', 'flip', 'ready', 'pack'].includes(id)) {
      if (now - lastTick < .032) return
      lastTick = now
    }
    for (const [from, to, span, volume, delay = 0, type = 'sine'] of notes[id]) {
      const t = now + delay
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(from * pitch, t)
      osc.frequency.exponentialRampToValueAtTime(to * pitch, t + span)
      envelope(osc, t, span + .04, volume)
      osc.start(t)
      osc.stop(t + span + .05)
    }
    if (id === 'place' || id === 'flip' || id === 'draw') {
      const source = ctx.createBufferSource()
      const filter = ctx.createBiquadFilter()
      filter.type = 'highpass'
      filter.frequency.value = 3300
      source.buffer = noiseBuffer
      source.connect(filter)
      envelope(filter, now, .16, .035)
      source.start(now)
    }
  }

  function pulse(duration) {
    if (!vibrateOn || !navigator.vibrate || !navigator.userActivation?.hasBeenActive) return
    if (performance.now() - lastHaptic < 75) return
    lastHaptic = performance.now()
    navigator.vibrate(duration)
  }

  function settings(sound, rumble) {
    audioOn = sound
    vibrateOn = rumble
    if (out) out.gain.value = sound ? .66 : 0
  }

  return { enable, settings, play, pulse }
})()
