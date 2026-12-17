const Bay = (() => {
  const recipes = [
    ['Sunny Egg', 5],
    ['Bacon Toast', 8],
    ['Hot Dog', 12],
    ['Cheese Stack', 18],
    ['Island Skewer', 27],
    ['Pepper Steak', 40],
    ['Tiger Prawns', 60],
    ['Rock Lobster', 90],
    ['Surf & Turf', 135]
  ]
  const upgrades = [
    ['Tap Power', 'tap', [55, 190, 620, 1600, 4300, 10000, 22000], [2, 2.8, 3.8, 5, 6.3, 8, 10, 13]],
    ['Heat', 'fire', [80, 230, 650, 1550, 3900, 10000, 24500], [14, 12, 10.5, 9, 7.5, 6, 5, 4]],
    ['Grill Size', 'grid', [880, 6300], [3, 4, 5]],
    ['Cargo Box', 'box', [365, 1420, 3900, 11900, 29000], [12, 18, 24, 30, 36, 48]],
    ['Sale Price', 'coin', [160, 425, 1200, 3200, 8200, 20100, 56000], [100, 125, 155, 190, 235, 290, 360, 445]]
  ]
  const machines = [
    ['Dropper', 'Fills empty burners', 5, [760, 1280, 4100, 12200, 28500], [1.9, 1.2, 0.84, 0.58, 0.42]],
    ['Turbo Fan', 'Speeds up cooking', 12, [1650, 2970, 6900, 15700, 34000], [1.45, 0.99, 0.73, 0.49, 0.31]],
    ['Grabber', 'Packs cooked food', 22, [3700, 5200, 9900, 20800, 42500], [1.7, 1.17, 0.82, 0.56, 0.4]]
  ]
  const missions = [
    ['Pack 3 dishes', 'packed', 3, 15, 'grill'],
    ['Send a full batch', 'sales', 1, 25, 'counter'],
    ['Boost tap power', 'tap', 1, 1, 'upgrades', 'ticket'],
    ['Draw a recipe', 'draws', 1, 20, 'draw'],
    ['Merge two recipes', 'merges', 1, 35, 'merge'],
    ['Claim a book prize', 'prizes', 1, 1, 'book', 'ticket'],
    ['Deliver 3 batches', 'sales', 3, 45, 'counter'],
    ['Upgrade the heat', 'fire', 1, 40, 'upgrades'],
    ['Deliver 5 batches', 'sales', 5, 110, 'counter'],
    ['Get the Dropper', 'dropper', 1, 3, 'machines', 'ticket'],
    ['Get 3 recipes', 'known', 3, 125, 'book'],
    ['Raise sale price', 'coin', 1, 90, 'upgrades'],
    ['Expand the grill', 'grid', 1, 210, 'upgrades'],
    ['Get the Turbo Fan', 'fan', 1, 4, 'machines', 'ticket'],
    ['Upgrade cargo', 'box', 1, 165, 'upgrades'],
    ['Merge 10 pairs', 'merges', 10, 300, 'merge'],
    ['Deliver 22 batches', 'sales', 22, 385, 'counter'],
    ['Get the Grabber', 'grabber', 1, 6, 'machines', 'ticket'],
    ['Reach 6 bot levels', 'bots', 6, 450, 'machines'],
    ['Pack 20 gold dishes', 'gold', 20, 620, 'grill'],
    ['Get 6 recipes', 'known', 6, 8, 'book', 'ticket'],
    ['Build a 5 × 5 grill', 'grid', 2, 1250, 'upgrades'],
    ['Reach 9 bot levels', 'bots', 9, 1800, 'machines'],
    ['Boost cargo 3 times', 'box', 3, 1550, 'upgrades'],
    ['Deliver 40 batches', 'sales', 40, 8, 'counter', 'ticket'],
    ['Get Rock Lobster', 'known', 8, 3250, 'book'],
    ['Deliver 60 batches', 'sales', 60, 10, 'counter', 'ticket'],
    ['Discover Surf & Turf', 'known', 9, 15000, 'book']
  ]
  const TRIP = 15
  const DELIVERY = 2.1
  const PICKUP = 1.6
  const TICKET_COST = 3
  const MAX_AWAY = 2 * 3600
  const empty = () => ({ phase: 0 })
  const seedDish = (cooked, turn, gold = false) => ({
    phase: cooked >= 1 ? 2 : 1, recipe: 0, cooked, turn, gold, packed: 0, readyAt: 0
  })

  function fresh(seed = Math.floor(Math.random() * 4294967296)) {
    return {
      version: 1, seed: seed >>> 0, stamp: Date.now(), age: 0, started: false,
      coins: 0, tickets: 0, best: 0, stock: recipes.map((_, i) => Number(i === 0)),
      claimed: recipes.map((_, i) => !i), mission: 0, levels: [0, 0, 0, 0, 0],
      bots: [0, 0, 0], timers: [0, 0, 0], cursors: [0, 0, 0],
      helper: -1, helperTime: 0,
      cells: [seedDish(0.65, -12), empty(), seedDish(0.24, 17), empty(), seedDish(1, 5), empty(), seedDish(0.4, 11), empty(), empty()],
      rack: { count: 0, cash: 0 }, trip: null,
      stats: { packed: 0, sales: 0, earned: 0, placed: 0, heated: 0, lifted: 0, gold: 0, draws: 0, merges: 0, prizes: 0 },
      sound: true, rumble: true, motion: true
    }
  }

  function random(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
    return s.seed / 4294967296
  }

  const stat = (s, i, offset = 0) => upgrades[i][3][s.levels[i] + offset]
  const price = (s, id) => Math.round(recipes[id][1] * stat(s, 4) / 100)
  const speed = (s, i) => machines[i][4][Math.max(1, s.bots[i]) - 1] / (s.helper === i ? (s.bots[i] ? 2 : 1.4) : 1)
  const active = (s, i) => s.bots[i] > 0 || s.helper === i
  const pairs = s => s.stock.reduce((sum, n, i) => sum + (i < recipes.length - 1 ? Math.floor(n / 2) : 0), 0)
  const prizes = s => s.claimed.filter((done, id) => id <= s.best && !done).length
  const reward = id => 25 * (id + 1) ** 2
  const maxLevel = (s, i, bot) => (bot ? s.bots[i] >= machines[i][3].length : s.levels[i] >= upgrades[i][2].length)
  const cost = (s, i, bot) => bot ? machines[i][3][s.bots[i]] : upgrades[i][2][s.levels[i]]
  const locked = (s, i) => s.stats.sales < machines[i][2]
  const canBuy = (s, i, bot) => !maxLevel(s, i, bot) && (!bot || !locked(s, i)) && s.coins >= cost(s, i, bot)
  const ticketsFor = count => Math.floor(count / 6)
  const awayRate = s => price(s, s.best)
  const critRate = (s, offset = 0) => 10 + (s.levels[0] + offset) * 2

  function objective(s) {
    if (s.mission === missions.length) return null
    const [label, key, required, amount, to, currency = 'coin'] = missions[s.mission]
    const counters = {
      tap: s.levels[0], fire: s.levels[1], grid: s.levels[2], box: s.levels[3], coin: s.levels[4],
      dropper: s.bots[0], fan: s.bots[1], grabber: s.bots[2], known: s.best + 1,
      bots: s.bots[0] + s.bots[1] + s.bots[2]
    }
    const progress = Math.min(required, counters[key] ?? s.stats[key])
    return { label, key, progress, required, amount, currency, to, done: progress === required }
  }

  function complete(s) {
    const obj = objective(s)
    if (!obj?.done) return null
    s[obj.currency === 'coin' ? 'coins' : 'tickets'] += obj.amount
    s.mission++
    return obj
  }

  function buy(s, i, bot = false) {
    if (!canBuy(s, i, bot)) return false
    s.coins -= cost(s, i, bot)
    if (bot) {
      s.bots[i]++
      s.timers[i] = 0
    } else {
      const n = stat(s, 2)
      s.levels[i]++
      if (i === 2) {
        s.cells = Array.from({ length: (n + 1) ** 2 }, (_, pos) => {
          const row = Math.floor(pos / (n + 1))
          const col = pos % (n + 1)
          return (row < n && col < n) ? s.cells[row * n + col] : empty()
        })
        s.cursors = [0, 0, 0]
      }
    }
    return true
  }

  function draw(s) {
    if (s.tickets < TICKET_COST) return -1
    s.tickets -= TICKET_COST
    const roll = random(s)
    const id = Math.min(s.best, roll < 0.57 ? 0 : roll < 0.88 ? 1 : roll < 0.975 ? 2 : 3)
    s.stock[id]++
    s.stats.draws++
    return id
  }

  function merge(s, only = -1) {
    const chain = []
    for (let id = 0; id < recipes.length - 1; id++) {
      if (only >= 0 && only !== id) continue
      const count = only >= 0 ? Math.min(1, Math.floor(s.stock[id] / 2)) : Math.floor(s.stock[id] / 2)
      if (!count) continue
      const discovered = id + 1 > s.best
      s.stock[id] -= count * 2
      s.stock[id + 1] += count
      s.stats.merges += count
      s.best = Math.max(s.best, id + 1)
      chain.push({ id: id + 1, count, discovered })
    }
    return chain
  }

  function claim(s, id) {
    if (id > s.best || s.claimed[id] !== false) return 0
    s.claimed[id] = true
    s.stats.prizes++
    s.coins += reward(id)
    return reward(id)
  }

  function hire(s, i) {
    if (s.helper >= 0 || !machines[i]) return false
    s.started = true
    s.helper = i
    s.helperTime = 300
    s.timers[i] = 0
    return true
  }

  function dispatch(s, fire) {
    if (s.trip || s.rack.count < stat(s, 3)) return
    const { count, cash, queued } = s.rack
    s.trip = { count, cash, tickets: ticketsFor(count), time: TRIP, paid: false, waiting: true }
    s.rack = { count: 0, cash: 0 }
    if (queued) send(s, fire)
  }

  function send(s, fire) {
    if (!s.trip) return false
    if (!s.trip.waiting) {
      if (s.rack.count < stat(s, 3) || s.rack.queued) return false
      s.rack.queued = true
      return true
    }
    s.trip.waiting = false
    fire?.('depart', { ...s.trip })
    return true
  }

  function finish(s, i, fire) {
    const c = s.cells[i]
    c.cooked = 1
    c.phase = 2
    c.readyAt = s.age
    fire?.('ready', { i, gold: c.gold })
  }

  function act(s, i, manual, fire) {
    const c = s.cells[i]
    if (!c) return false
    const type = c.phase
    if (type === 2 && s.rack.count >= stat(s, 3)) {
      if (manual && s.trip?.paid) {
        s.trip.time = Math.max(0, s.trip.time - 0.45)
        fire?.('rush', { i })
        if (!s.trip.time) {
          s.trip = null
          dispatch(s, fire)
        }
        return true
      }
      if (manual) fire?.('wait', { i })
      return false
    }
    if (manual) s.started = true
    if (type === 0) {
      const r = random(s)
      const id = Math.max(0, s.best - (r < 0.62 ? 0 : r < 0.89 ? 1 : 2))
      const gold = random(s) < 0.067 || s.stats.placed === 4
      s.cells[i] = { ...seedDish(0, Math.round(random(s) * 36) - 18, gold), recipe: id }
      s.stats.placed++
      fire?.('place', { i, gold, manual, id })
    } else if (type === 1) {
      const crit = manual && random(s) * 100 < critRate(s)
      const power = manual ? stat(s, 0) * (crit ? 2 : 1) : stat(s, 0) + 1.5
      c.cooked += power / stat(s, 1)
      if (manual) s.stats.heated++
      fire?.('flip', { i, manual, crit, power })
      if (c.cooked >= 1) finish(s, i, fire)
    } else {
      if (manual) s.stats.lifted++
      if (manual && !c.packed) {
        c.packed = 1
        c.touchedAt = s.age
        fire?.('lift', { i, manual })
      } else {
        const crit = manual && random(s) * 100 < critRate(s)
        const bonus = c.gold ? (manual ? 6 : 3) : 1
        const value = Math.round(price(s, c.recipe) * bonus * (crit ? 2 : 1))
        s.rack.count++
        s.rack.cash += value
        s.stats.packed++
        if (c.gold) s.stats.gold++
        s.cells[i] = empty()
        fire?.('pack', { i, id: c.recipe, manual, gold: c.gold, value, crit, bonus })
        dispatch(s, fire)
      }
    }
    return true
  }

  function runBot(s, type, fire) {
    if (type === 2 && s.rack.count >= stat(s, 3)) return false
    const n = s.cells.length
    for (let k = 0; k < n; k++) {
      const i = (s.cursors[type] + k) % n
      const c = s.cells[i]
      if (c.phase !== type) continue
      if (type === 2) {
        if (s.age - c.readyAt < (c.gold ? 4 : 0.5)) continue
        if (c.packed && s.age - c.touchedAt < 1.25) continue
      }
      s.cursors[type] = (i + 1) % n
      if (act(s, i, false, fire)) {
        fire?.('bot', { i, type })
        return true
      }
    }
    return false
  }

  function step(s, dt, fire) {
    s.age += dt
    if (s.trip) {
      const t = s.trip
      t.time -= dt
      if (t.waiting && t.time <= TRIP - PICKUP) send(s, fire)
      if (!t.paid && t.time <= TRIP - DELIVERY) {
        t.paid = true
        s.coins += t.cash
        s.tickets += t.tickets
        s.stats.sales++
        s.stats.earned += t.cash
        fire?.('paid', { ...t })
      }
      if (t.time <= 0.000001) {
        s.trip = null
        fire?.('arrive')
        dispatch(s, fire)
      }
    }
    const heat = dt / stat(s, 1)
    for (let i = 0; i < s.cells.length; i++) {
      const c = s.cells[i]
      if (c.phase !== 1) continue
      c.cooked += heat
      if (c.cooked >= 0.999999) finish(s, i, fire)
    }
    for (let type = 0; type < 3; type++) {
      if (!active(s, type)) continue
      s.timers[type] -= dt
      if (s.timers[type] <= 0.000001) {
        s.timers[type] += runBot(s, type, fire) ? speed(s, type) : 0.2
      }
    }
    if (s.helper >= 0) {
      s.helperTime -= dt
      if (s.helperTime <= 0.000001) {
        s.helperTime = 0
        s.helper = -1
        fire?.('helperEnd')
      }
    }
  }

  function advance(s, elapsed, fire) {
    if (!s.started && s.helper < 0) return
    while (elapsed > 0.000001) {
      const dt = Math.min(0.2, elapsed)
      step(s, dt, fire)
      elapsed -= dt
    }
  }

  function away(s, elapsed) {
    if (!s.started || elapsed <= 0) return null
    const duration = Math.min(elapsed, MAX_AWAY)
    const { coins, tickets, stats: { sales } } = s
    advance(s, duration)
    const tips = Math.floor(duration / 30) * awayRate(s)
    s.coins += tips
    if (elapsed < 30 && sales === s.stats.sales) return null
    return { duration, tips, cash: s.coins - coins, tickets: s.tickets - tickets, shipments: s.stats.sales - sales }
  }

  return {
    recipes, upgrades, machines, missions, fresh, stat, price, speed, active, pairs, prizes, reward,
    maxLevel, cost, locked, canBuy, ticketsFor, awayRate, critRate, objective, complete, buy, draw,
    merge, claim, hire, act, send, advance, away, TRIP, DELIVERY, TICKET_COST, MAX_AWAY
  }
})()

if (typeof module !== 'undefined') module.exports = Bay
