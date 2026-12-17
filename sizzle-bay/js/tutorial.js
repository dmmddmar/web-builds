const Tutorial = (() => {
  const B = typeof module === 'undefined' ? Bay : require('./bay.js')
  const actions = ['place', 'flip', 'pack']

  function restore(s) {
    if (s.tutorial) return
    const st = s.stats
    const sent = st.sales > 0 || !!s.trip || st.draws > 0 || st.merges > 0 || s.bots.some(Boolean)
    const pack = sent || st.packed > 0 || s.rack.count > 0
    const flip = sent || st.heated > 0
    const place = sent || st.placed > 0
    s.tutorial = {
      place, flip, pack, sent, counter: pack,
      upgrades: s.levels.some(Boolean) || s.mission >= 3,
      dragged: {},
      shown: { place, flip, pack }
    }
  }

  function action(s, gesture, type) {
    const key = type === 'lift' ? 'pack' : type
    if (!actions.includes(key)) return
    const t = s.tutorial
    gesture.hits[key] = (gesture.hits[key] || 0) + 1
    if (gesture.hits[key] >= 2) t.dragged[key] = true
    if (gesture.demo === key && (t[key] || type === 'pack')) t.shown[key] = true
    if (type !== 'lift') t[key] = true
  }

  function run(s, phase, lifted = false) {
    const n = B.stat(s, 2)
    const matches = c => c.phase === phase && (phase !== 2 || !!c.packed === lifted)
    let best = []
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      for (let i = 0; i < s.cells.length; i++) {
        if (!matches(s.cells[i])) continue
        const line = []
        let x = i % n, y = Math.floor(i / n)
        while (x >= 0 && x < n && y < n && matches(s.cells[y * n + x])) {
          line.push(y * n + x)
          x += dx
          y += dy
        }
        if (line.length > best.length) best = line
        if (best.length === n) return best
      }
      if (best.length >= 2) return best
    }
    return best
  }

  function field(s) {
    const t = s.tutorial
    const wants = key => !t.dragged[key] && !t.shown[key]
    const open = run(s, 0)
    const hot = run(s, 1)
    const lifted = run(s, 2, true)
    const ready = lifted.length ? lifted : run(s, 2)
    const paths = { place: open, flip: hot, pack: ready }
    const tap = (step, cell, text) => ({ step, cells: [cell], text })
    function drag(key) {
      const text = {
        place: 'Drag to fill empty cells',
        flip: 'Drag to flip & cook faster',
        pack: lifted.length ? 'Drag again to pack' : 'Drag twice to pack food'
      }
      return { step: 'drag-' + key, cells: paths[key], drag: key, text: text[key] }
    }
    if (!t.place && open.length) return tap('place', s.cells.findIndex(c => !c.phase), 'Tap + to add food')
    if (!t.flip && wants('place') && open.length > 1) return drag('place')
    if (!t.flip && hot.length) return hot.length > 1 ? drag('flip') : tap('flip', hot[0], 'Tap to flip & cook faster')
    if (!t.pack && !s.stats.lifted && wants('flip') && hot.length > 1) return drag('flip')
    if (!t.pack || !t.flip && !open.length && !hot.length) {
      if (ready.length > 1) return drag('pack')
      if (ready.length) return tap(lifted.length ? 'pack-again' : 'pack', ready[0], lifted.length ? 'Tap again to pack' : 'Tap twice to pack food')
      if (hot.length > 1) return drag('flip')
      if (hot.length) return tap('flip', hot[0], 'Tap to finish cooking')
    }
    if ((!t.flip || !t.pack) && open.length) return tap('place', open[0], 'Tap + to add food')
    if (s.rack.count || t.counter) {
      for (const key of ['pack', 'flip', 'place']) {
        if (wants(key) && paths[key].length > 1) return drag(key)
      }
    }
    if (!t.counter && s.rack.count) return { step: 'counter', target: '#rack', text: 'Fill it, then tap to send' }
    return null
  }

  function goal(s, dialog) {
    const t = s.tutorial
    const st = s.stats
    const ownsBot = s.bots.some(Boolean)
    const canBuy = !ownsBot && B.canBuy(s, 0, true)
    if (dialog) {
      if (dialog === 'machines' && canBuy) {
        return { step: 'buy', target: '[data-act="bot"][data-id="0"]', text: 'Buy the Dropper to fill empty burners' }
      }
      return null
    }
    if (s.trip?.waiting && !t.sent) return { step: 'send', target: '#rack', text: 'Tap the full counter to send' }
    if (!t.sent && s.rack.count >= B.stat(s, 3) && !s.rack.queued) return { step: 'send', target: '#rack', text: 'Tap to send on return' }
    if (!st.sales && !s.trip && !t.sent && !ownsBot) return field(s)
    if (!st.draws && s.tickets >= B.TICKET_COST) return { step: 'draw', target: '#draw', text: 'Tap Draw for a recipe' }
    if (!st.merges && B.pairs(s)) return { step: 'merge', target: '#merge', text: 'Tap Merge All to combine' }
    if (canBuy) return { step: 'machines', target: '#nav [data-open="machines"]', text: 'Tap Machines for a bot' }
    if (ownsBot && !t.upgrades) return { step: 'upgrades', target: '#nav [data-open="upgrades"]', text: 'Tap Upgrades to level up' }
    return null
  }

  return { restore, action, goal }
})()

if (typeof module !== 'undefined') module.exports = Tutorial
