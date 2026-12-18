(() => {
  const B = Bay
  const $ = id => document.getElementById(id)
  const game = $('game')
  const icon = Art.icon
  const saveKey = 'sizzle-bay-v1'
  const fixed = n => Number(n.toFixed(1))
  const num = n => n >= 1e9 ? fixed(n / 1e9) + 'B' : n >= 1e6 ? fixed(n / 1e6) + 'M' : n >= 10000 ? fixed(n / 1000) + 'K' : n.toLocaleString('en-US')
  const price = (amount, type = 'coin') => `<span class="price">${icon(type)}<b>${num(amount)}</b></span>`
  const seconds = t => Math.max(0, Math.ceil(t))
  const clock = t => Math.floor(seconds(t) / 60) + ':' + String(seconds(t) % 60).padStart(2, '0')
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
  const cardName = id => B.recipes[id][0]
  const botName = i => B.machines[i][0]
  const botIcon = i => 'bot' + i + '-' + Math.max(1, s.bots[i])
  const setText = (node, text) => { if (node.textContent !== String(text)) node.textContent = text }
  const html = (node, content) => { if (node._html !== content) { node.innerHTML = content; node._html = content } }
  const meter = (node, fraction) => { node.style.width = (fraction * 100) + '%' }
  let scale = 1, height = 844, s, lastClock, lastSave, af, lastProgress = 0
  let selected = null, dialog = '', dialogData, sheetKey = '', trayKey = '', goalKey = '', rackKey = '', docksKey = ''
  let tutKey = '', paymentTimer, toastTimer, ad = null, mergeLock = false
  let blockedStore = false
  let drawHold = null, suppressDrawClick = false
  const points = new Map()
  const guide = $('guide')
  const grill = $('grill')
  const effects = $('effects')
  const overlay = $('overlay')
  const sheet = $('sheet')
  const cells = []
  const cook = []
  const record = () => {
    s.stamp = Date.now()
    lastSave = s.stamp
    try {
      localStorage.setItem(saveKey, JSON.stringify(s))
    } catch { blockedStore = true }
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(saveKey))
      if (raw?.version === 1 && raw.cells.length === B.stat(raw, 2) ** 2 && raw.stock.length === B.recipes.length) return raw
    } catch {}
    return B.fresh()
  }

  function fit() {
    const screen = $('screen')
    const w = screen.clientWidth
    const h = screen.clientHeight
    const framed = w / h > .74 && w > 610
    const margin = framed ? Math.min(20, h * .021) : 0
    scale = Math.min(w / 390, (h - margin * 2) / (framed ? 793 : 660), 1.53)
    height = clamp((h - margin * 2) / scale, 660, 932)
    const sky = Math.round(height * .288 + Math.max(0, 790 - height) * .075)
    const nav = Math.round(clamp(height * .102, 67, 94))
    const panel = Math.round(clamp(height * .174, 118, 163))
    game.style.setProperty('--scale', scale)
    game.style.setProperty('--h', height + 'px')
    game.style.setProperty('--skyH', sky + 'px')
    game.style.setProperty('--navH', nav + 'px')
    game.style.setProperty('--panelH', panel + 'px')
    game.style.setProperty('--dialH', clamp((height - 660) * .084 + 28, 28, 45) + 'px')
    game.classList.toggle('compact', height < 765)
    game.classList.toggle('framed', framed)
    tutKey = ''
  }

  function staticArt() {
    Art.mount()
    document.querySelectorAll('[data-art]').forEach(node => {
      node.outerHTML = icon(node.dataset.art, node.className)
    })
    $('scenery').innerHTML = Art.scenery()
    $('worktop').innerHTML = Art.table()
    setText($('drawCost'), B.TICKET_COST)
  }

  function createGrid() {
    cells.length = 0
    cook.length = 0
    grill.replaceChildren()
    const n = B.stat(s, 2)
    grill.style.setProperty('--n', n)
    game.classList.toggle('dense', n > 3)
    s.cells.forEach((c, i) => {
      const tile = document.createElement('button')
      tile.className = 'cell'
      tile.dataset.cell = i
      tile.style.setProperty('--delay', (-i * 0.39) + 's')
      cells.push(tile)
      grill.appendChild(tile)
    })
    tutKey = ''
  }

  function dishStage(c) {
    if (!c.phase) return ''
    if (c.gold) return 'gold'
    if (c.phase === 2) return 'ready'
    return c.cooked < .35 ? 'raw' : 'grilling'
  }

  function tileView(c, i) {
    const tile = cells[i]
    const key = c.phase ? [c.phase, c.recipe, c.turn, c.gold, c.packed].join('.') : 'empty'
    const stage = dishStage(c)
    if (tile._key === key) {
      if (stage !== tile.dataset.stage) {
        tile.dataset.stage = stage
        tile.querySelector('.dish use').setAttribute('href', '#i-' + Art.foodId(c.recipe, stage))
      }
      return
    }
    tile._key = key
    tile.dataset.stage = stage
    cook[i] = null
    if (!c.phase) {
      tile.className = 'cell'
      tile.innerHTML = '<span class="plus"></span>'
      tile.setAttribute('aria-label', 'Add food')
      return
    }
    const ready = c.phase === 2
    tile.className = 'cell ' + (ready ? 'ready' : 'hot') + (c.gold ? ' gold' : '')
    tile.style.setProperty('--turn', c.turn * .25 + 'deg')
    const gold = c.gold ? icon('crown', 'goldCrown') + icon('sparkle', 'sparkle') : ''
    const badge = ready
      ? '<span class="readyBadge">' + icon('check') + '</span><span class="ticks"><i></i><i class="' + (c.packed ? 'off' : '') + '"></i></span>'
      : '<i class="steam s1"></i><i class="steam s2"></i><span class="cookBar"><i></i></span>'
    tile.innerHTML = '<i class="contact"></i>' + icon(Art.foodId(c.recipe, stage), 'dish') + badge + gold
    if (!ready) cook[i] = tile.querySelector('.cookBar i')
    tile.setAttribute('aria-label', (ready ? 'Pack ' : 'Heat ') + (c.gold ? 'golden ' : '') + cardName(c.recipe) + (ready ? ', ' + (2 - c.packed) + ' taps' : ''))
  }

  function renderMission() {
    const m = B.objective(s)
    const preparing = m?.key === 'fan' && B.locked(s, 1)
    const key = s.mission + '/' + m?.progress + (preparing ? '-' + s.stats.sales : '')
    if (key === goalKey) return
    goalKey = key
    $('mission').classList.toggle('done', !!m?.done)
    setText($('goal'), preparing ? 'Unlock Turbo Fan' : m?.label || 'Bay Master')
    setText($('missionNo'), m ? `Mission ${s.mission + 1}/${B.missions.length}` : 'All missions done')
    const goal = preparing ? B.machines[1][2] : m?.required
    const achieved = preparing ? s.stats.sales : m?.progress
    setText($('progress'), m ? achieved + ' / ' + goal + (preparing ? ' trips' : '') : 'Complete')
    meter($('goalBar'), m ? achieved / goal : 1)
    html($('reward'), m ? m.done ? 'Claim' : icon(m.currency) + '<b>' + num(m.amount) + '</b>' : icon('crown'))
  }

  function renderRack() {
    const waiting = s.trip?.waiting
    const batch = waiting ? s.trip : s.rack
    const cap = waiting ? batch.count : B.stat(s, 3)
    const key = [batch.count, batch.cash, cap, waiting, s.trip?.paid, seconds(s.trip?.time || 0)].join()
    if (key === rackKey) return
    rackKey = key
    const remaining = $('counterLeft')
    if (remaining) {
      if (batch.count >= cap || s.trip && !s.trip.paid) $('toast').innerHTML = ''
      else setText(remaining, cap - batch.count)
    }
    $('rack').setAttribute('aria-label', 'Delivery counter, ' + batch.count + ' of ' + cap)
    $('courier').setAttribute('aria-label', s.trip?.paid ? 'Courier back in ' + seconds(s.trip.time) + 's' : 'Courier')
    $('rack').classList.toggle('filled', batch.count > 0)
    html($('subtotal'), batch.count ? price(batch.cash) : '')
    setText($('count'), batch.count + ' / ' + cap)
    meter($('rackBar'), batch.count / cap)
    const boxCount = Math.ceil(9 * batch.count / cap)
    const boxes = Array.from({ length: 3 }, (_, i) => {
      const amount = Math.ceil(Math.max(0, boxCount - i) / 3)
      return '<span class="stack">' + Array.from({ length: amount }, (_, j) =>
        `<span style="position:absolute;bottom:${j * 12}px;left:0">${icon('lunchbox')}</span>`).join('') + '</span>'
    }).join('')
    html($('boxes'), boxes)
    $('courier').classList.toggle('out', !!s.trip && !waiting)
    html($('returnTime'), s.trip?.paid ? icon('scooter') + '<b>' + seconds(s.trip.time) + 's</b>' : '')
  }

  function renderCards() {
    const key = s.stock.join()
    if (trayKey === key) return
    trayKey = key
    selected = null
    const ids = s.stock.map((qty, id) => ({ id, qty })).filter(x => x.qty)
    const slots = []
    let extra = Math.max(0, 5 - ids.length)
    for (const { id, qty } of ids) {
      const showPair = extra > 0 && qty > 1 && id < s.stock.length - 1
      if (showPair) {
        slots.push({ id, qty: 1 })
        extra--
      }
      slots.push({ id, qty: qty - Number(showPair) })
    }
    const light = slots.length >= 7 ? ' lite' : ''
    const cards = slots.map(({ id, qty }) => {
      const pair = s.stock[id] > 1 && id < s.stock.length - 1
      const amount = qty > 1 ? `<span class="amount">×${num(qty)}</span>` : ''
      return `<button class="card filled${light}${pair ? ' paired' : ''}" data-recipe="${id}" aria-label="${cardName(id)} × ${qty}">${icon('food' + id)}<span class="label">${light ? id + 1 : 'Lv.' + (id + 1)}</span>${amount}</button>`
    })
    while (cards.length < 5) cards.push('<button class="card empty" data-act="empty" aria-label="Empty recipe slot">?</button>')
    $('cards').innerHTML = cards.join('')
    const count = B.pairs(s)
    setText($('mergeBadge'), count || '')
    $('merge').classList.toggle('pulse', count > 0)
  }

  function renderDocks() {
    const key = [s.helper, ...s.bots].join()
    if (key === docksKey) return
    docksKey = key
    $('botDocks').innerHTML = B.machines.map((m, i) => {
      if (!B.active(s, i)) return ''
      const gold = s.helper === i
      const id = gold ? 'bot' + i + '-0' : botIcon(i)
      return `<button data-open="${gold ? 'helpers' : 'machines'}" data-bot="${i}" id="dock${i}" class="dock${gold ? ' gold' : ''}" aria-label="${m[0]}">${icon(id)}<b class="bot-label">${gold ? '5m' : 'Lv.' + s.bots[i]}</b></button>`
    }).join('')
  }

  function renderWallet() {
    setText($('coins'), num(s.coins))
    setText($('tickets'), num(s.tickets))
    setText($('bookBadge'), B.prizes(s) || '')
    setText($('botBadge'), B.machines.some((m, i) => B.canBuy(s, i, true)) ? '!' : '')
    setText($('upgradeBadge'), B.upgrades.some((m, i) => B.canBuy(s, i, false)) ? '!' : '')
    setText($('helperBadge'), s.helper >= 0 ? clock(s.helperTime) : '')
    if (s.helper >= 0) setText($('dock' + s.helper).querySelector('b'), clock(s.helperTime))
    $('draw').classList.toggle('pulse', s.tickets >= B.TICKET_COST && !B.pairs(s))
  }

  function renderGuide(task) {
    const key = task ? [task.step, task.cells, task.text, s.cells.length].join('/') : 'off'
    if (tutKey === key && task?.step !== 'buy') return
    const reset = tutKey !== key
    tutKey = key
    if (!task) {
      guide.hidden = true
      guide.replaceChildren()
      delete guide.dataset.step
      delete guide.dataset.drag
      delete guide.dataset.target
      return
    }
    const targets = task.cells ? task.cells.map(i => cells[i]) : [document.querySelector(task.target)]
    const first = targets[0]
    const base = game.getBoundingClientRect()
    const boxes = targets.map(el => {
      const r = el.getBoundingClientRect()
      return { x: (r.left - base.left) / scale, y: (r.top - base.top) / scale, w: r.width / scale, h: r.height / scale }
    })
    const start = center(first)
    const end = center(targets[targets.length - 1])
    const dx = end.x - start.x, dy = end.y - start.y
    const tab = first.parentNode === $('nav')
    if (tab) {
      start.y = boxes[0].y + boxes[0].h * .2
    } else if (!task.cells) {
      start.x = center(first.querySelector('.icon')).x
      start.y += boxes[0].h * .29
    }
    const lastX = task.drag ? Math.max(start.x, end.x) : start.x
    const lastY = task.drag ? Math.max(start.y, end.y) : start.y
    const bottom = task.cells ? ($('readout').getBoundingClientRect().top - base.top) / scale : height
    const lowRow = task.cells && bottom - lastY < 65
    const width = task.cells ? Math.min(86, boxes[0].w * 1.04) : tab ? Math.min(68, boxes[0].h * .94) : 78
    const spaceX = game.clientWidth - lastX - 4
    const spaceY = bottom - lastY - 3
    const right = lowRow ? 1.13 : .95
    const down = lowRow ? .53 : .725
    const handSize = Math.floor(Math.min(width, (spaceX - (task.drag ? 0 : 12)) / right, spaceY / down))
    if (reset) {
      guide.dataset.step = task.step
      guide.dataset.target = task.target || task.cells.map(i => '[data-cell="' + i + '"]').join(',')
      guide.dataset.drag = task.drag || ''
      const path = task.drag ? '<span id="guidePath"><i></i></span>' : ''
      const note = task.step === 'buy' ? '<b id="guideNote">' + task.text + '</b>' : ''
      guide.innerHTML = boxes.map(() => '<i class="guide-target"></i>').join('') + path +
        '<span id="guideTip">' + icon('hand') + '</span>' + note
      guide.hidden = false
    }
    const style = guide.style
    style.setProperty('--x', start.x + 'px')
    style.setProperty('--y', start.y + 'px')
    style.setProperty('--dx', dx + 'px')
    style.setProperty('--dy', dy + 'px')
    style.setProperty('--length', Math.hypot(dx, dy) + 'px')
    style.setProperty('--angle', Math.atan2(dy, dx) + 'rad')
    style.setProperty('--tilt', lowRow ? '-18deg' : '0deg')
    style.setProperty('--hand-size', handSize + 'px')
    style.setProperty('--reach-x', clamp(spaceX - handSize * right, 0, 22) + 'px')
    style.setProperty('--reach-y', clamp(spaceY - handSize * down, 0, 19) + 'px')
    const marks = guide.querySelectorAll('.guide-target')
    boxes.forEach(({x, y, w, h}, i) => {
      marks[i].style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px'
    })
    if (task.step === 'buy') $('guideNote').style.top = Math.max(8, (sheet.getBoundingClientRect().top - base.top) / scale - 48) + 'px'
  }

  function deliveryStatus() {
    if (!s.trip) return ''
    if (s.trip.waiting) return 'Picking up your batch…'
    if (s.rack.count >= B.stat(s, 3)) return s.rack.queued ? 'Next batch queued' : 'Waiting for the courier'
    return s.trip.paid ? '' : 'Delivering your batch…'
  }

  function renderHint() {
    if (points.size) {
      guide.hidden = true
      tutKey = ''
      return
    }
    const task = Tutorial.goal(s, dialog)
    const st = s.stats
    const delivery = deliveryStatus()
    let hint
    if (task && !dialog) {
      hint = task.text
    } else if (delivery) {
      hint = delivery
    } else if (!st.sales && s.rack.count) {
      hint = 'Fill the counter for delivery'
    } else if (!st.draws && st.sales && s.tickets < B.TICKET_COST) {
      hint = icon('ticket') + 'Deliver again for tickets'
    } else if (s.tickets >= 15 && !drawHold) {
      hint = icon('ticket') + 'Hold Draw for more cards!'
    } else if (s.cells.some(c => c.gold && c.phase === 2)) {
      hint = icon('crown') + 'Pack gold by hand for ×6!'
    } else if (st.merges && !s.bots.some(Boolean)) {
      hint = B.locked(s, 0) ? 'Dropper · ' + st.sales + ' / ' + B.machines[0][2] + ' trips' : 'Dropper · ' + icon('coin') + ' ' + num(s.coins) + ' / ' + num(B.cost(s, 0, true))
    } else {
      hint = icon('food' + s.best) + cardName(s.best) + ' · ' + icon('coin') + ' ' + num(B.price(s, s.best))
    }
    $('readout').classList.toggle('guiding', !!task && !dialog)
    html($('hint'), hint)
    renderGuide(task)
  }

  function render() {
    if (cells.length !== s.cells.length) createGrid()
    s.cells.forEach(tileView)
    cook.forEach((el, i) => { if (el) el.style.transform = 'scaleX(' + s.cells[i].cooked.toFixed(3) + ')' })
    renderMission()
    renderRack()
    renderDocks()
    renderWallet()
    renderCards()
    if (dialog) drawSheet()
    renderHint()
  }

  function motion(el, frames, duration, delay = 0, ease = 'ease-out') {
    if (!el || !s.motion || !el.animate) return
    return el.animate(frames, { duration, delay, easing: ease, fill: 'backwards' })
  }

  function transient(el, frames, duration, delay = 0, ease = 'ease-out') {
    if (!s.motion) {
      el.style.transform = frames[0].transform
      setTimeout(() => el.remove(), Math.min(1150, duration))
      return
    }
    const a = motion(el, frames, duration, delay, ease)
    if (a) {
      a.onfinish = a.oncancel = () => el.remove()
    } else el.remove()
  }

  function bounce(el, power = 1.13) {
    motion(el, [{ scale: '0.89' }, { scale: String(power), offset: .48 }, { scale: '1' }], 220)
  }

  function center(el) {
    const rect = el.getBoundingClientRect()
    const base = game.getBoundingClientRect()
    return { x: (rect.left + rect.width * .5 - base.left) / scale, y: (rect.top + rect.height * .5 - base.top) / scale }
  }

  function fxNode(p, cls, content, size = 0) {
    const el = document.createElement('span')
    el.className = cls
    if (content) el.innerHTML = content
    el.style.left = p.x + 'px'
    el.style.top = p.y + 'px'
    if (size) el.style.width = el.style.height = size + 'px'
    effects.appendChild(el)
    return el
  }

  function message(content, time = 1700) {
    const el = $('toast')
    clearTimeout(toastTimer)
    el.innerHTML = content
    motion(el, [{ opacity: 0, scale: '.95' }, { opacity: 1, scale: '1' }], 130)
    toastTimer = setTimeout(() => { el.innerHTML = '' }, time)
  }

  function textAt(p, content, cls = '', lift = 50) {
    const el = fxNode({ x: clamp(p.x, 62, 328), y: p.y - 7 }, 'fxText ' + cls, content)
    transient(el, [
      { transform: 'translate(-50%,-90%) scale(.8)' },
      { transform: 'translate(-50%,-130%) scale(1.09)', offset: .23 },
      { transform: 'translate(-50%,calc(-100% - ' + lift + 'px)) scale(.94)', opacity: 0 }
    ], 710)
  }

  function burst(p, colors, n = 7, radius = 32) {
    if (!s.motion || effects.childElementCount > 95) return
    for (let k = 0; k < n; k++) {
      const angle = 2 * Math.PI * k / n + Math.random() * .4
      const length = (.6 + Math.random() * .6) * radius
      const dx = Math.cos(angle) * length
      const dy = Math.sin(angle) * length
      const size = 4 + Math.random() * (n > 12 ? 7 : 4)
      const part = fxNode(p, 'fx', '', size)
      part.style.background = colors[k % colors.length]
      part.style.borderRadius = k % 2 ? '50%' : '23%'
      part.style.boxShadow = '0 1px 2px #49273369'
      transient(part, [
        { transform: 'translate(-50%,-50%) scale(.6)' },
        { transform: `translate(${dx * .67}px,${dy * .7 - 12}px) rotate(75deg)`, offset: .43, opacity: 1 },
        { transform: `translate(${dx}px,${dy + 12}px) rotate(220deg) scale(.46)`, opacity: 0 }
      ], 320 + Math.random() * 240)
    }
  }

  const sparks = ['#fff8bc', '#ffed38', '#ff9b0a', '#fffdf8']
  const confetti = ['#ff4e58', '#57f5de', '#a764ff', '#ffd31d', '#fffaaa']

  function flight(from, to, id, duration = 420, size = 42, delay = 0, arc = 40) {
    if (!s.motion) return
    const el = fxNode(from, 'fxToken', icon(id), size)
    const x = to.x - from.x, y = to.y - from.y
    transient(el, [
      { transform: 'translate(-50%,-50%) scale(.92)', opacity: delay ? 0 : 1 },
      { transform: `translate(calc(-50% + ${x * .44}px),calc(-50% + ${y * .44 - arc}px)) rotate(-17deg) scale(1.15)`, opacity: 1, offset: .44 },
      { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) rotate(12deg) scale(.45)`, opacity: .8 }
    ], duration, delay, 'cubic-bezier(.26,.64,.54,1)')
  }

  function shower(p, type, count = 6) {
    if (!s.motion) return
    const target = center($(type === 'coin' ? 'money' : 'coupons'))
    for (let j = 0; j < count; j++) {
      flight({ x: p.x + Math.random() * 70 - 35, y: p.y - Math.random() * 20 }, target, type, 510, 29, j * 48, 25 + Math.random() * 40)
    }
  }

  function botFx(i, type) {
    const dock = $('dock' + type)
    if (!dock) return
    bounce(dock, 1.22)
    const start = center(dock)
    const end = center(cells[i])
    if (type !== 2) flight(start, end, type ? 'fire' : Art.foodId(s.cells[i].recipe, dishStage(s.cells[i])), 300, 30, 0, 15)
    else flight(start, end, s.helper === type ? 'bot2-0' : botIcon(2), 240, 33, 0, 10)
    if (!s.motion) return
    const beam = fxNode(start, 'trail')
    const dx = end.x - start.x, dy = end.y - start.y
    beam.style.cssText += `;width:${Math.hypot(dx, dy)}px;height:4px;transform-origin:0 50%;background:${['#81ffe1','#9befff','#ffcb88'][type]}`
    const angle = 'rotate(' + Math.atan2(dy, dx) + 'rad)'
    transient(beam, [{ transform: angle + ' scaleX(.05)' }, { transform: angle, opacity: .84, offset: .69 }, { transform: angle, opacity: 0 }], 270)
  }

  function paid(t) {
    const box = $('deliveryTip')
    box.innerHTML = icon('coin') + '<span class="coinTotal">+' + num(t.cash) + '</span>' + icon('ticket') + '<span class="ticketTotal">+' + t.tickets + '</span>'
    motion(box, [{ scale: '.6', opacity: .2 }, { scale: '1.1', offset: .45 }, { scale: '1', opacity: 1 }], 330)
    clearTimeout(paymentTimer)
    paymentTimer = setTimeout(() => { box.innerHTML = '' }, 1680)
    const p = center(box)
    shower(p, 'coin', 7)
    shower(p, 'ticket', Math.min(5, t.tickets))
    bounce($('money'))
    bounce($('coupons'))
    Sizzle.play('paid')
    Sizzle.pulse(25)
  }

  function onEvent(type, a) {
    if (dialog && type !== 'paid' && type !== 'helperEnd') return
    if (type === 'paid') {
      if (dialog) {
        Sizzle.play('paid')
        message('Delivery! ' + icon('coin') + ' +' + num(a.cash) + '  ' + icon('ticket') + ' +' + a.tickets, 1250)
      } else paid(a)
      return
    }
    if (type === 'depart') {
      const duration = Math.min(780, Math.max(300, (a.time - B.TRIP + B.DELIVERY) * 950))
      motion($('scooter'), [{ transform: 'translateX(0)' }, { transform: 'translateX(-22px) rotate(-6deg)', offset: .32 }, { transform: 'translateX(185px)' }], duration, 0, 'ease-in')
      Sizzle.play('depart')
      return
    }
    if (type === 'arrive') {
      motion($('scooter'), [{ transform: 'translateX(-375px)' }, { transform: 'translateX(5px) rotate(2deg)', offset: .84 }, { transform: 'translateX(0)' }], 690)
      return
    }
    if (type === 'helperEnd') {
      message('Golden shift complete!')
      return
    }
    const i = a.i
    if (type === 'bot') return botFx(i, a.type)
    const tile = cells[i]
    if (!tile) return
    const p = center(tile)
    if (type === 'ready') {
      bounce(tile, 1.06)
      burst(p, ['#a4f64d', '#fff0a7'], 5, 37)
      if (a.gold) Sizzle.play('gold')
      else if (s.stats.packed < 3) Sizzle.play('ready')
      return
    }
    if (type === 'rush') {
      textAt(p, '−0.45s', 'blue')
      bounce(tile, 1.02)
      Sizzle.play('flip')
      return
    }
    if (type === 'wait') return
    if (a.manual) {
      Sizzle.pulse(9)
      Sizzle.play(a.gold || a.crit ? 'gold' : type)
      burst(p, sparks, a.crit ? 14 : 6)
    }
    if (type === 'place') {
      bounce(tile, 1.04)
      if (a.gold) {
        textAt(p, 'GOLD!', 'crit')
        burst(p, sparks, 17, 47)
      }
    } else if (type === 'flip') {
      const dish = tile.querySelector('.dish')
      motion(dish, [
        { transform: 'rotate(' + s.cells[i].turn * .25 + 'deg)' },
        { transform: 'translateY(-13px) scaleY(.26) rotate(-14deg)', offset: .45 },
        { transform: 'rotate(' + s.cells[i].turn * .25 + 'deg)' }
      ], 235)
      if (a.manual) textAt(p, (a.crit ? 'Crit! ' : '') + '−' + fixed(a.power) + 's', a.crit ? 'crit' : 'blue', 33)
    } else if (type === 'lift') {
      bounce(tile)
      textAt(p, '1 more!', 'minor', 28)
    } else if (type === 'pack') {
      const target = center($('rack'))
      flight(p, target, Art.foodId(a.id, a.gold ? 'gold' : 'ready'), 380, 45, a.manual ? 0 : 140, 38)
      const prefix = (a.crit ? 'Crit! ' : '') + (a.gold ? '×' + (a.bonus * (a.crit ? 2 : 1)) + ' ' : '')
      textAt(p, prefix + icon('coin') + num(a.value), prefix ? 'crit' : 'amber')
      burst(p, a.gold ? sparks : confetti, a.gold ? 14 : 5, 36)
    }
  }
  function reveal(chain) {
    const final = chain[chain.length - 1]
    const isNew = chain.some(entry => entry.discovered)
    const total = chain.reduce((sum, item) => item.count + sum, 0)
    const title = isNew ? 'New recipe!' : total === 1 ? 'Perfect pair!' : total + ' merges!'
    const top = center(grill).y - 91
    const node = document.createElement('div')
    node.className = 'reveal'
    node.style.top = top + 'px'
    node.innerHTML = `<span class="sunburst"></span><b class="arched outlined">${title}</b><span class="medallion">${icon('food' + final.id)}</span><span class="ribbon">${cardName(final.id)} ${icon('coin')} ${num(B.price(s, final.id))}</span>`
    effects.appendChild(node)
    const dest = { x: 195, y: top + 90 }
    burst(dest, confetti, 30, 125)
    Sizzle.play('merge')
    Sizzle.pulse(40)
    const length = isNew ? 1750 : 970
    transient(node, [
      { transform: 'scale(.68) rotate(-6deg)', opacity: .8 },
      { transform: 'scale(1.09) rotate(4deg)', offset: .13, opacity: 1 },
      { transform: 'scale(1)', offset: .24 },
      { transform: 'scale(1)', offset: .83, opacity: 1 },
      { transform: 'translateY(-28px) scale(.84)', opacity: 0 }
    ], length)
    const card = document.querySelector('[data-recipe="' + final.id + '"]')
    if (card) flight(dest, center(card), 'food' + final.id, 385, 58, length * .81)
    if (isNew) bounce($('bookBadge'), 1.4)
  }

  function drawCard(rapid = false) {
    if (mergeLock) return
    const id = B.draw(s)
    if (id < 0) {
      Sizzle.play('error')
      message('Deliver a full batch for ' + icon('ticket') + ' <b>+' + B.ticketsFor(B.stat(s, 3)) + '</b> tickets')
      return
    }
    Sizzle.play('draw')
    Sizzle.pulse(15)
    render()
    const cards = document.querySelectorAll('[data-recipe="' + id + '"]')
    const card = cards[cards.length - 1]
    const p = center(card)
    if (rapid) {
      bounce(card)
      burst(p, confetti, 5, 23)
    } else {
      flight(center($('coupons')), p, 'cards', 370, 45, 0, 23)
      motion(card, [{ transform: 'rotateY(-86deg) scale(.7)', opacity: 0 }, { transform: 'translateY(-10px) rotateY(0deg) scale(1.16)', offset: .7, opacity: 1 }, { transform: 'translateY(0)' }], 350, 170)
      textAt({ x: clamp(p.x, 82, 308), y: p.y - 16 }, '+ ' + cardName(id), 'amber', 44)
      setTimeout(() => burst(p, confetti, 11, 37), 270)
    }
    record()
  }

  function cancelDraw() {
    if (!drawHold) return
    clearTimeout(drawHold.timer)
    drawHold = null
    $('draw').classList.remove('holding')
  }

  function wireDraw() {
    const btn = $('draw')
    function repeat() {
      if (!drawHold || suspended || dialog || mergeLock || s.tickets < B.TICKET_COST) return cancelDraw()
      suppressDrawClick = true
      drawHold.times++
      drawCard(true)
      if (s.tickets < B.TICKET_COST) return cancelDraw()
      drawHold.timer = setTimeout(repeat, drawHold.times < 5 ? 290 : 130)
    }
    btn.addEventListener('pointerdown', e => {
      if (e.button !== 0 || !e.isPrimary || drawHold) return
      suppressDrawClick = false
      if (s.tickets < 2 * B.TICKET_COST || dialog || mergeLock) return
      drawHold = { id: e.pointerId, timer: setTimeout(repeat, 520), times: 0 }
      btn.setPointerCapture(e.pointerId)
      btn.classList.add('holding')
    })
    btn.addEventListener('pointermove', e => {
      if (e.pointerId !== drawHold?.id) return
      const r = btn.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
        suppressDrawClick = true
        cancelDraw()
      }
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      btn.addEventListener(type, e => {
        if (drawHold?.id === e.pointerId) cancelDraw()
      })
    }
    btn.addEventListener('click', e => {
      if (suppressDrawClick && e.detail !== 0) e.stopPropagation()
      suppressDrawClick = false
    })
    window.addEventListener('blur', cancelDraw)
  }

  function mergeCards(id = -1) {
    if (mergeLock) return
    cancelDraw()
    const chain = B.merge(s, id)
    if (!chain.length) {
      message('Draw two matching cards, then merge them.')
      bounce($('draw'))
      Sizzle.play('error')
      return
    }
    $('toast').innerHTML = ''
    const p = center(grill)
    Sizzle.play('draw')
    const cardEls = Array.from($('cards').querySelectorAll('[data-recipe]'))
    for (const [j, entry] of chain.entries()) {
      if (j > 2) break
      const sources = cardEls.filter(el => Number(el.dataset.recipe) === entry.id - 1)
      if (!sources.length) continue
      for (let k = 0; k < 2; k++) {
        const card = sources[Math.min(k, sources.length - 1)]
        const loc = center(card)
        flight({ x: loc.x + (k === 0 ? -10 : 10), y: loc.y }, p, 'food' + (entry.id - 1), 390, 58, j * 65, k ? 32 : 85)
      }
    }
    mergeLock = true
    render()
    record()
    setTimeout(() => {
      if (!dialog) reveal(chain)
      mergeLock = false
    }, s.motion ? 375 : 0)
  }

  function chooseCard(el) {
    const id = Number(el.dataset.recipe)
    if (s.stock[id] < 2 || id === B.recipes.length - 1) {
      const text = id === B.recipes.length - 1 ? 'Top recipe!' : 'Find a match to make ' + cardName(id + 1) + '.'
      message(icon('food' + id) + ' <b>' + cardName(id) + '</b><br>' + text)
      bounce(el)
      return
    }
    if (Number(selected?.dataset.recipe) === id || $('cards').querySelectorAll('[data-recipe="' + id + '"]').length === 1) {
      mergeCards(id)
      return
    }
    selected?.classList.remove('selected')
    selected = el
    el.classList.add('selected')
    Sizzle.play('ui')
    message('Tap the matching card!', 1000)
  }

  function wireCards() {
    let drag
    function match(e) {
      return document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-recipe]')
    }
    $('cards').addEventListener('pointerdown', e => {
      const card = e.target.closest('[data-recipe]')
      if (!card || drag || mergeLock || e.button !== 0) return
      const id = Number(card.dataset.recipe)
      drag = { card, pointer: e.pointerId, id, x: e.clientX, y: e.clientY }
      card.setPointerCapture(e.pointerId)
    })
    $('cards').addEventListener('pointermove', e => {
      if (!drag || drag.pointer !== e.pointerId) return
      if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 7) return
      if (!drag.ghost) drag.ghost = fxNode({ x: 0, y: 0 }, 'fxToken', icon('food' + drag.id), 57)
      const r = game.getBoundingClientRect()
      drag.ghost.style.transform = `translate(${(e.clientX - r.left) / scale - 28}px,${(e.clientY - r.top) / scale - 39}px)`
      const over = match(e)
      if (drag.over !== over) {
        drag.over?.classList.remove('over')
        drag.over = over
        if (over && over !== drag.card && Number(over.dataset.recipe) === drag.id) over.classList.add('over')
      }
    })
    function finishDrag(e) {
      if (!drag || drag.pointer !== e.pointerId) return
      const d = drag
      drag = null
      d.card.releasePointerCapture(e.pointerId)
      d.ghost?.remove()
      d.over?.classList.remove('over')
      if (e.type !== 'pointerup') return
      const target = match(e)
      if (!d.ghost) chooseCard(d.card)
      else if (target && target !== d.card && Number(target.dataset.recipe) === d.id) mergeCards(d.id)
      else message('Drag onto a matching recipe.')
    }
    $('cards').addEventListener('pointerup', finishDrag)
    $('cards').addEventListener('pointercancel', finishDrag)
    $('cards').addEventListener('lostpointercapture', finishDrag)
    $('cards').addEventListener('click', e => {
      if (e.detail === 0 && e.target.closest('[data-recipe]')) chooseCard(e.target.closest('[data-recipe]'))
    })
  }

  function gesture() {
    return { hits: {}, demo: guide.dataset.drag }
  }

  function tapCell(i, input = gesture()) {
    if (dialog || !cells[i]) return
    updateTime()
    if (dialog) return
    B.act(s, i, true, (type, data) => {
      if (data.manual) Tutorial.action(s, input, type)
      onEvent(type, data)
    })
    render()
    if (Date.now() - lastSave > 350) record()
  }

  function wireGrill() {
    function trace(p, x, y) {
      const dx = x - p.x, dy = y - p.y
      const hits = []
      for (const tile of p.tiles) {
        if (p.seen.has(tile.i)) continue
        const { left, top, right, bottom } = tile
        if (!dx && (x < left || x > right) || !dy && (y < top || y > bottom)) continue
        const entryX = dx ? ((dx > 0 ? left : right) - p.x) / dx : 0
        const exitX = dx ? ((dx > 0 ? right : left) - p.x) / dx : 1
        const entryY = dy ? ((dy > 0 ? top : bottom) - p.y) / dy : 0
        const exitY = dy ? ((dy > 0 ? bottom : top) - p.y) / dy : 1
        const entry = Math.max(0, entryX, entryY)
        if (entry <= Math.min(1, exitX, exitY)) hits.push({ i: tile.i, entry })
      }
      hits.sort((a, b) => a.entry - b.entry)
      for (const { i, entry } of hits) {
        p.seen.add(i)
        tapCell(i, p)
        if (p.seen.size > 1 && s.motion) {
          const r = game.getBoundingClientRect()
          const point = { x: (p.x + dx * entry - r.left) / scale, y: (p.y + dy * entry - r.top) / scale }
          const trail = fxNode(point, 'trail', '', 28)
          transient(trail, [{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(-50%,-50%) scale(1.7)', opacity: 0 }], 320)
        }
      }
      p.x = x
      p.y = y
    }
    const move = e => {
      const p = points.get(e.pointerId)
      if (!p) return
      for (const sample of e.getCoalescedEvents?.() || []) trace(p, sample.clientX, sample.clientY)
      trace(p, e.clientX, e.clientY)
    }
    grill.addEventListener('pointerdown', e => {
      if (dialog || e.button !== 0) return
      e.preventDefault()
      grill.setPointerCapture(e.pointerId)
      const n = B.stat(s, 2)
      const r = grill.getBoundingClientRect()
      const gap = parseFloat(getComputedStyle(grill).gap) * scale
      const w = (r.width + gap) / n, h = (r.height + gap) / n
      const tiles = cells.map((_, i) => {
        const left = r.left + i % n * w
        const top = r.top + Math.floor(i / n) * h
        return { i, left, top, right: left + w - gap, bottom: top + h - gap }
      })
      const p = { ...gesture(), x: e.clientX, y: e.clientY, tiles, seen: new Set() }
      points.set(e.pointerId, p)
      trace(p, p.x, p.y)
    })
    grill.addEventListener('pointermove', move)
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      grill.addEventListener(name, e => {
        if (name === 'pointerup') move(e)
        if (points.delete(e.pointerId)) {
          renderHint()
          record()
        }
      })
    }
    grill.addEventListener('click', e => {
      const tile = e.target.closest('.cell')
      if (e.detail === 0 && tile) {
        tapCell(Number(tile.dataset.cell))
        record()
      }
    })
  }
  const pages = {
    upgrades: ['Upgrades', 'upgrade'],
    machines: ['Machines', 'bot0-2'],
    helpers: ['Golden helpers', 'helper'],
    book: ['Recipe book', 'book'],
    settings: ['Sizzle Bay', 'gear'],
    reset: ['Start over?', 'fire'],
    help: ['How to play', 'clipboard'],
    ad: ['Golden shift', 'video'],
    away: ['Welcome back!', 'scooter'],
    rack: ['Delivery', 'scooter']
  }
  const action = (act, label, cls = 'green', attrs = '') => `<button class="action ${cls}" data-act="${act}" ${attrs}>${label}</button>`
  const info = text => '<div class="info">' + text + '</div>'
  const row = (label, amount) => '<div class="row"><span>' + label + '</span><b>' + amount + '</b></div>'
  const levelDots = (level, max) => '<span class="levelDots">' + Array.from({ length: max }, (_, i) => '<i' + (i < level ? ' class="on"' : '') + '></i>').join('') + '</span>'
  const funds = () => '<div class="funds">' + price(s.coins) + price(s.tickets, 'ticket') + '</div>'
  const levelName = (name, level) => '<h3>' + name + (level > 0 ? '<small>Lv.' + level + '</small>' : '') + '</h3>'

  function shop(bot) {
    const list = bot ? B.machines : B.upgrades
    const desc = ['Heat · ' + B.critRate(s) + '% crit', 'Cook time', 'Burners', 'Per delivery', 'Dish value']
    const units = ['s', 's', '', '', '%']
    const value = (i, lv) => {
      if (bot) return lv === 0 ? 'Off' : list[i][4][lv - 1] + 's'
      const v = list[i][3][lv]
      return i === 2 ? v + '×' + v : v + units[i]
    }
    const items = list.map((item, i) => {
      const level = bot ? s.bots[i] : s.levels[i]
      const max = B.maxLevel(s, i, bot)
      const lock = bot && B.locked(s, i)
      const can = B.canBuy(s, i, bot)
      const displayLevel = bot ? level : level + 1
      const title = levelName(item[0], displayLevel)
      const picture = bot ? icon(botIcon(i)) : icon(item[1])
      const count = item[bot ? 3 : 2].length
      const stats = value(i, level) + (max ? '' : ' <span>→</span> <em>' + value(i, level + 1) + '</em>')
      const need = bot ? s.stats.sales + '/' + item[2] + ' trips' : ''
      const buyButton = max ? '<b class="maxed">MAX</b>' : action(bot ? 'bot' : 'buy',
        lock ? icon('lock') + need : price(B.cost(s, i, bot)), (can ? 'green' : 'muted') + ' small' + (lock ? ' locked' : ''),
        `data-id="${i}" aria-label="${max ? 'Max' : lock ? 'Locked' : 'Buy'} ${item[0]}"`)
      const status = bot ? '<span class="desc">' + item[1] + '</span><span class="stat">' + (lock ? 'Cost ' + price(B.cost(s, i, true)) : 'Every ' + (level ? stats : '<em>' + value(i, 1) + '</em>')) + '</span>'
        : '<span class="stat">' + stats + '</span>'
      return `<div class="shop-row${bot ? ' bots' : ''}${lock ? ' locked-row' : ''}"><div class="plate">${picture}</div><div class="detail">${title}${!bot ? '<span class="desc">' + desc[i] + '</span>' : ''}${status}${levelDots(level, count)}</div>${buyButton}</div>`
    }).join('')
    const tip = bot ? 'Each bot takes over one tap.<br>Unlock all three to run the grill hands-free.' : 'Tap Power adds 2% crit chance per level. Bigger cargo earns more tickets per trip.'
    return funds() + '<div class="shop">' + items + '</div>' + info(tip)
  }

  function helperList() {
    const rows = B.machines.map(([label, desc], i) => {
      const on = s.helper === i
      const caption = s.bots[i] ? 'Double bot speed' : 'Takes over for you'
      const cta = on ? '<b class="ongoing" id="shiftLeft">' + clock(s.helperTime) + '</b>' :
        action('ad', icon('video') + ' 5 min', 'small ' + (s.helper >= 0 ? 'muted' : 'orange'), 'data-id="' + i + '" aria-label="Watch ad for ' + label + '"')
      return `<div class="shop-row bots"><span class="plate gold">${icon('bot' + i + '-0')}</span><div class="detail"><h3>${label}</h3><span class="desc">${desc}</span><span class="stat"><em>${caption}</em></span></div>${cta}</div>`
    }).join('')
    return '<div class="shop">' + rows + '</div>' + info('One helper per shift. Starts after a 3-second mock ad. The 5-minute timer keeps running offline.')
  }

  function recipeBook() {
    const list = B.recipes.map(([name], id) => {
      const found = s.best >= id
      const claimable = found && !s.claimed[id]
      const sticker = found ? price(B.price(s, id)) : icon('lock')
      const claimButton = claimable ? action('prize', 'Get ' + price(B.reward(id)), 'orange claim', 'data-id="' + id + '" aria-label="Claim ' + name + '"') : ''
      return `<div class="recipe${found ? '' : ' unknown'}${claimable ? ' fresh' : ''}"><span class="recipe-lv">Lv.${id + 1}</span>${icon('food' + id, 'foodIcon')}<b>${found ? name : '???'}</b><span class="bookValue">${sticker}</span>${claimButton}</div>`
    }).join('')
    return '<div class="subline"><span>Discovered</span><b>' + (s.best + 1) + ' / ' + B.recipes.length + '</b></div><div id="bookList">' + list + '</div>'
      + info('Two matching cards unlock the next dish. Your best recipes stay on the grill after merging.')
  }

  function settingsPage() {
    const choices = [['sound', 'Sound'], ['rumble', 'Haptics'], ['motion', 'Animations']].map(([key, title]) =>
      `<button class="setting" data-act="toggle" data-key="${key}" aria-pressed="${s[key]}"><b>${title}</b><span class="switch">${s[key] ? 'ON' : 'OFF'}</span></button>`).join('')
    return '<div class="shop">' + choices + '</div>' +
      '<div class="optionLine">' + action('help', 'How to play', 'blue') + action('reset', 'Reset', 'red') + '</div>' +
      info('Sizzle Bay · v0.1.5<br>' + (blockedStore ? 'Storage blocked. Progress lasts until you close this tab.' : 'Progress is saved on this device.'))
  }

  const deliveryInfo = 'The courier picks up full batches automatically. Each delivery earns coins and tickets.'

  function helpPage() {
    const entries = [
      ['tap', 'Tap or drag', 'Tap an empty burner to add food. Drag across a row to fill or flip it. On green checks, tap twice or drag across twice to pack.'],
      ['scooter', 'Full batches', deliveryInfo],
      ['fire', 'Manual bonus', 'Critical taps double heat or sale value. Upgrade Tap Power to land more critical hits.'],
      ['crown', 'Golden dishes', 'Pack gold yourself for ×6 value. The Grabber waits 4 seconds, then packs it for ×3.'],
      ['cards', 'Draw and merge', 'Hold Draw for multiple cards. Drag matches together or use Merge All. Claim prizes in Recipes.'],
      ['bot0-2', 'Keep cooking', 'Machines work while you’re away. The pier also pays tips every 30 seconds offline, up to 2 hours.']
    ]
    return entries.map(([id, title, text]) => `<div class="how">${icon(id)}<div><h3>${title}</h3><span>${text}</span></div></div>`).join('')
  }

  function deliveryPage() {
    const cap = B.stat(s, 3)
    const t = s.trip
    const state = t ? (t.paid ? 'Back in ' + seconds(t.time) + 's' : 'On the way!') : 'Waiting for a full batch'
    return '<div class="travel">' + icon('scooter') + '<b id="rideStatus">' + state + '</b></div>' +
      row('On the counter', s.rack.count + ' / ' + cap) + row('Batch value', price(s.rack.cash))
      + row('Tickets per trip', price(B.ticketsFor(cap), 'ticket'))
      + (t && !t.paid ? row('On the road', price(t.cash)) : '')
      + row('Deliveries made', num(s.stats.sales)) + row('Total sales', price(s.stats.earned))
      + info(deliveryInfo)
      + '<div class="optionLine">' + action('cargo', 'Upgrade cargo', 'blue') + '</div>'
  }

  function awayPage() {
    const d = dialogData
    const time = d.duration >= 3600 ? Math.floor(d.duration / 3600) + 'h ' + Math.floor(d.duration % 3600 / 60) + 'm' : clock(d.duration)
    return '<div class="travel">' + icon('scooter') + '<b>' + time + ' away</b></div>' +
      row('Pier tips', price(d.tips)) + row(d.shipments + (d.shipments === 1 ? ' delivery' : ' deliveries'), price(d.cash - d.tips))
      + '<div class="total">' + price(d.cash) + price(d.tickets, 'ticket') + '</div>' + info('Added to your wallet. Offline earnings cover up to 2 hours.') +
      '<div class="optionLine">' + action('close', 'Back to the grill') + '</div>'
  }

  function adPage() {
    return '<div class="ad">' + icon('bot' + ad.id + '-0') + '<h2>' + botName(ad.id) + ' · 5 min</h2><p>Mock rewarded ad</p><div class="meter"><span id="adBar"></span><b id="adCount">3s</b></div></div><div class="optionLine">' + action('cancel', 'Cancel', 'muted') + '</div>'
  }

  function content() {
    switch (dialog) {
      case 'upgrades': return shop(false)
      case 'machines': return shop(true)
      case 'helpers': return helperList()
      case 'book': return recipeBook()
      case 'settings': return settingsPage()
      case 'help': return helpPage()
      case 'rack': return deliveryPage()
      case 'away': return awayPage()
      case 'ad': return adPage()
      case 'reset': return info('Erase all coins, recipes, machines and upgrades on this device? This cannot be undone.')
        + '<div class="optionLine">' + action('settings', 'Keep playing', 'blue') + action('erase', 'Erase', 'red') + '</div>'
    }
  }

  function drawSheet() {
    const key = [dialog]
    if (['machines', 'upgrades', 'rack'].includes(dialog)) key.push(s.coins, s.tickets, s.stats.sales, s.bots, s.levels)
    if (dialog === 'rack') key.push(s.rack.count, s.trip?.paid)
    if (dialog === 'book') key.push(s.best, s.claimed)
    if (dialog === 'helpers') key.push(s.helper)
    if (dialog === 'settings') key.push(s.sound, s.rumble, s.motion)
    if (sheetKey !== key.join(':')) {
      const scroll = sheet.querySelector('.sheet-body')?.scrollTop || 0
      sheetKey = key.join(':')
      const [title, id] = pages[dialog]
      sheet.dataset.page = dialog
      sheet.innerHTML = `<div class="sheet-heading">${icon(id)}<h1 id="heading">${title}</h1><button class="round exit" data-act="close" aria-label="Close">${icon('close')}</button></div><div class="sheet-body">${content()}</div>`
      sheet.querySelector('.sheet-body').scrollTop = scroll
    }
    if (dialog === 'helpers' && s.helper >= 0) setText($('shiftLeft'), clock(s.helperTime))
    if (dialog === 'rack' && s.trip?.paid) setText($('rideStatus'), 'Back in ' + seconds(s.trip.time) + 's')
  }

  function openPage(name, data) {
    cancelDraw()
    if (dialog === 'ad' && name !== 'ad') ad = null
    points.clear()
    $('toast').innerHTML = ''
    $('deliveryTip').innerHTML = ''
    effects.replaceChildren()
    game.classList.add('dialog-open')
    overlay.hidden = false
    dialog = name
    dialogData = data
    sheetKey = ''
    if (name === 'upgrades' && !s.tutorial.upgrades) {
      s.tutorial.upgrades = true
      record()
    }
    drawSheet()
    sheet.querySelector('.sheet-body').scrollTop = 0
    motion(sheet, [{ transform: 'translateY(25px) scale(.93)', opacity: .7 }, { transform: 'scale(1.02)', offset: .75 }, { transform: 'scale(1)' }], 210)
    sheet.querySelector('.exit')?.focus({ preventScroll: true })
    renderHint()
  }

  function closePage() {
    if (dialog === 'ad') {
      ad = null
      openPage('helpers')
      return
    }
    if (dialog === 'help' || dialog === 'reset') {
      openPage('settings')
      return
    }
    dialog = ''
    sheetKey = ''
    overlay.hidden = true
    game.classList.remove('dialog-open')
    sheet.replaceChildren()
    $('toast').innerHTML = ''
    render()
  }
  function missionTap() {
    const m = B.objective(s)
    if (!m) return openPage('book')
    if (!m.done) {
      if (['machines', 'upgrades', 'book'].includes(m.to)) return openPage(m.to)
      if (m.to === 'draw' || m.to === 'merge') bounce($(m.to))
      const tips = {
        grill: m.key === 'gold' ? 'Look for a gold crown. Pack it for ×6!' : 'Tap a cooked dish twice to pack it.',
        counter: deliveryStatus() || counterHint(),
        draw: 'Spend ' + B.TICKET_COST + ' tickets on Draw.',
        merge: 'Make a pair, then tap Merge All.'
      }
      return message(tips[m.to])
    }
    const p = center($('reward'))
    B.complete(s)
    render()
    record()
    shower(p, m.currency)
    textAt({ x: p.x, y: p.y + 60 }, '+' + num(m.amount) + icon(m.currency), 'amber')
    Sizzle.play('buy')
    Sizzle.pulse(25)
    bounce($('mission'), 1.04)
  }

  function purchase(i, bot) {
    if (bot && B.locked(s, i)) {
      const remaining = B.machines[i][2] - s.stats.sales
      message('Deliver <b>' + remaining + '</b> more ' + (remaining === 1 ? 'batch' : 'batches') + ' to unlock ' + botName(i) + '.')
      return
    }
    if (!B.buy(s, i, bot)) {
      if (B.maxLevel(s, i, bot)) return
      Sizzle.play('error')
      message('You need ' + icon('coin') + ' <b>' + num(B.cost(s, i, bot) - s.coins) + '</b> more.')
      return
    }
    render()
    record()
    Sizzle.play('buy')
    Sizzle.pulse(28)
    if (bot) {
      closePage()
      const dock = $('dock' + i)
      bounce(dock, 1.36)
      burst(center(dock), confetti, 18, 60)
      message('<b>' + botName(i) + ' Lv.' + s.bots[i] + '</b><br>' + B.machines[i][1] + ' every ' + fixed(B.speed(s, i)) + 's.', 2200)
    } else if (i === 2) {
      closePage()
      burst(center(grill), confetti, 38, 171)
      bounce($('stove'), 1.025)
      message('Grill expanded to <b>' + B.stat(s, 2) + ' × ' + B.stat(s, 2) + '</b>')
    } else {
      const row = sheet.querySelectorAll('.shop-row')[i]
      bounce(row.querySelector('.plate'))
      motion(row, [{ background: '#ffef7b' }, { background: '#fff' }], 540)
    }
  }

  function startAd(id) {
    if (s.helper >= 0) return message('Your golden helper is still on shift.')
    ad = { id, remaining: 3 }
    openPage('ad')
  }

  function adTick(dt) {
    if (!ad || dialog !== 'ad') return
    ad.remaining -= dt
    if (ad.remaining > 0) {
      setText($('adCount'), seconds(ad.remaining) + 's')
      meter($('adBar'), 1 - ad.remaining / 3)
      return
    }
    const { id } = ad
    ad = null
    if (B.hire(s, id)) {
      dialog = ''
      closePage()
      record()
      Sizzle.play('gold')
      burst(center($('dock' + id)), sparks, 21, 64)
      message('Golden ' + botName(id) + ' · <b>5:00</b><br>' + (s.bots[id] ? 'Double speed!' : B.machines[id][1]), 2200)
    } else openPage('helpers')
  }

  function applyPreferences() {
    game.classList.toggle('motion-off', !s.motion)
    Sizzle.settings(s.sound, s.rumble)
  }

  function reset() {
    points.clear()
    s = B.fresh()
    Tutorial.restore(s)
    trayKey = goalKey = rackKey = docksKey = tutKey = ''
    applyPreferences()
    lastClock = Date.now()
    dialog = ''
    clearTimeout(paymentTimer)
    $('deliveryTip').innerHTML = ''
    closePage()
    record()
  }

  function counterHint() {
    return 'Pack <b id="counterLeft">' + (B.stat(s, 3) - s.rack.count) + '</b> more for delivery.'
  }

  function counterTap() {
    if (B.send(s, onEvent)) {
      if (s.rack.queued) message('The courier will take this batch on return.')
      render()
      record()
      return
    }
    if (s.trip && !s.trip.paid) return message('Your batch is on the way!')
    openPage('rack')
  }

  function handleButton(btn) {
    const { act, open, id, key } = btn.dataset
    if (open) return openPage(open)
    const i = Number(id)
    switch (act) {
      case 'close': case 'cancel': return closePage()
      case 'settings': case 'reset': case 'help': return openPage(act)
      case 'rack': return counterTap()
      case 'cargo': return openPage('upgrades')
      case 'tickets': return message('Earn tickets on deliveries. Use ' + icon('ticket') + ' <b>' + B.TICKET_COST + '</b> to draw a card.')
      case 'mission': return missionTap()
      case 'draw': return drawCard()
      case 'empty': return message('Draw a recipe, then match two cards.')
      case 'merge': return mergeCards()
      case 'bot': case 'buy': return purchase(i, act === 'bot')
      case 'ad': return startAd(i)
      case 'prize': {
        const amount = B.claim(s, i)
        if (!amount) return
        render()
        record()
        Sizzle.play('paid')
        Sizzle.pulse(20)
        const card = sheet.querySelectorAll('.recipe')[i]
        bounce(card)
        message(cardName(i) + ' bonus ' + icon('coin') + ' <b>+' + num(amount) + '</b>')
        break
      }
      case 'toggle':
        s[key] = !s[key]
        applyPreferences()
        if (key === 'sound' && s.sound) {
          Sizzle.enable()
          Sizzle.play('buy')
        }
        if (key === 'rumble') Sizzle.pulse(35)
        drawSheet()
        record()
        break
      case 'erase': return reset()
    }
  }

  function wireUI() {
    window.addEventListener('resize', fit)
    document.addEventListener('pointerdown', Sizzle.enable, { capture: true, passive: true })
    document.addEventListener('keydown', e => {
      Sizzle.enable()
      if (e.key === 'Escape' && dialog) closePage()
      if (e.key === 'Tab' && dialog) {
        const focusable = Array.from(sheet.querySelectorAll('button'))
        if (!focusable.length) return
        const current = focusable.indexOf(document.activeElement)
        e.preventDefault()
        focusable[(current + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length].focus()
      }
    })
    game.addEventListener('click', e => {
      if (e.target === overlay) return closePage()
      const btn = e.target.closest('button[data-act],button[data-open]')
      if (!btn || dialog && !overlay.contains(btn)) return
      if (!['draw', 'merge', 'bot', 'buy', 'prize'].includes(btn.dataset.act)) Sizzle.play('ui')
      updateTime()
      if (!btn.isConnected) return
      handleButton(btn)
    })
    game.addEventListener('contextmenu', e => e.preventDefault())
    wireGrill()
    wireCards()
    wireDraw()
  }

  let suspended = false
  function updateTime() {
    const now = Date.now()
    const elapsed = (now - lastClock) / 1000
    lastClock = now
    if (suspended || elapsed <= 0) return
    if (elapsed >= 30) {
      const result = B.away(s, elapsed)
      if (result) openPage('away', result)
      record()
    } else {
      B.advance(s, elapsed, elapsed > 2.5 ? null : onEvent)
      adTick(Math.min(.25, elapsed))
    }
  }

  function frame() {
    if (suspended) return
    const now = Date.now()
    if (Math.abs(now - lastProgress) >= 40) {
      lastProgress = now
      updateTime()
      render()
    }
    if (s.started && Math.abs(now - lastSave) >= 1500) record()
    af = requestAnimationFrame(frame)
  }

  function suspend() {
    if (suspended) return
    updateTime()
    suspended = true
    cancelDraw()
    cancelAnimationFrame(af)
    points.clear()
    record()
  }

  function resume() {
    if (!suspended || document.hidden) return
    suspended = false
    const now = Date.now()
    lastClock = now
    const result = B.away(s, (now - s.stamp) / 1000)
    if (result) openPage('away', result)
    render()
    record()
    frame()
  }

  function initialize() {
    if (location.protocol !== 'file:') {
      const manifest = document.createElement('link')
      manifest.rel = 'manifest'
      manifest.href = 'manifest.webmanifest'
      document.head.appendChild(manifest)
    }
    s = load()
    Tutorial.restore(s)
    if (!s.started && matchMedia('(prefers-reduced-motion: reduce)').matches) s.motion = false
    staticArt()
    fit()
    applyPreferences()
    lastClock = Date.now()
    const result = B.away(s, (lastClock - s.stamp) / 1000)
    render()
    wireUI()
    record()
    if (result) openPage('away', result)
    game.classList.add('loaded')
    document.fonts.ready.then(() => {
      tutKey = ''
      renderHint()
    })
    if (blockedStore) message('Saving is blocked in this browser.', 3400)
    window.addEventListener('pagehide', suspend)
    window.addEventListener('pageshow', resume)
    document.addEventListener('visibilitychange', () => document.hidden ? suspend() : resume())
    if (document.hidden) suspend()
    else frame()
    if ('serviceWorker' in navigator && location.protocol !== 'file:' && window.isSecureContext) {
      navigator.serviceWorker.register('./sw.js?v=0.1.5', { updateViaCache: 'none' }).catch(() => {})
    }
  }

  initialize()
})()
