const Puff = (() => {
  const crops = [
    ["Rubyroot", 5], ["Sunpear", 9], ["Twinberry", 15], ["Honeyhorn", 24],
    ["Puffkin", 38], ["Starberry", 58], ["Mallowcap", 88], ["Moonmelon", 132],
    ["Dragonbud", 200], ["Cloudcrown", 300]
  ].map(([name, value], id) => ({ id, name, value }))
  const tools = {
    hand: { name: "Picking gloves", prices: [95, 540, 2300, 9600, 32000, 120000] },
    can: { name: "Watering can", prices: [115, 620, 2800, 12000, 44000, 170000] },
    plot: { name: "More land", prices: [1150, 19500] },
    wagon: { name: "Freight car", prices: [350, 1900, 8500, 31000, 125000, 410000] },
    tag: { name: "Market price", prices: [175, 780, 3200, 13200, 54000, 220000] }
  }
  const bots = {
    drill: { name: "Dibble", job: "Plants seeds", gate: 4, prices: [900, 2300, 7600, 28500, 110000], periods: [1.32, 1, .77, .57, .41] },
    rain: { name: "Spritz", job: "Waters sprouts", gate: 9, prices: [4800, 7900, 18300, 55200, 178000], periods: [1, .77, .58, .43, .32] },
    bee: { name: "Buzzby", job: "Picks ripe crops", gate: 16, prices: [18500, 28000, 65000, 135000, 345000], periods: [1.48, 1.08, .83, .62, .45] }
  }
  const jobs = Object.keys(bots)
  const gear = Object.keys(tools)
  const missions = [
    ["Plant 3 seeds", "planted", 3, 20, "plant"],
    ["Water 4 sprouts", "watered", 4, 25, "water"],
    ["Pick 5 crops", "picked", 5, 30, "pick"],
    ["Send a full train", "trips", 1, 40, "load"],
    ["Draw a seed", "draws", 1, 45, "draw"],
    ["Merge a pair", "merges", 1, 55, "merge"],
    ["Get a book reward", "rewards", 1, 55, "book"],
    ["Upgrade your gloves", "hand", 1, 65, "tools"],
    ["Grow 35 crops", "picked", 35, 75, "pick"],
    ["Upgrade the can", "can", 1, 85, "tools"],
    ["Send 4 trains", "trips", 4, 100, "load"],
    ["Hire Dibble", "drill", 1, 150, "bots"],
    ["Find Twinberry", "known", 3, 170, "merge"],
    ["Expand to 4 × 4", "plot", 1, 220, "tools"],
    ["Pick 4 gold by hand", "manualGold", 4, 260, "gold"],
    ["Upgrade the car", "wagon", 1, 350, "tools"],
    ["Get Honeyhorn", "known", 4, 440, "merge"],
    ["Send 9 trains", "trips", 9, 500, "load"],
    ["Hire Spritz", "rain", 1, 650, "bots"],
    ["Boost sale price twice", "tag", 2, 900, "tools"],
    ["Discover Puffkin", "known", 5, 1100, "merge"],
    ["Dibble to Lv. 2", "drill", 2, 1350, "bots"],
    ["Pick 250 crops", "picked", 250, 1700, "pick"],
    ["Hire Buzzby", "bee", 1, 2300, "bots"],
    ["Grow Starberry", "known", 6, 2900, "merge"],
    ["Expand to 5 × 5", "plot", 2, 3500, "tools"],
    ["Send 30 trains", "trips", 30, 4400, "load"],
    ["Find Mallowcap", "known", 7, 5400, "merge"],
    ["Spritz to Lv. 3", "rain", 3, 7800, "bots"],
    ["Open Moonmelon", "known", 8, 12000, "merge"],
    ["Pick 50 gold by hand", "manualGold", 50, 18000, "gold"],
    ["Max out Buzzby", "bee", 5, 35000, "bots"],
    ["Grow Dragonbud", "known", 9, 50000, "merge"],
    ["Find Cloudcrown", "known", 10, 125000, "merge"]
  ].map(([text, stat, goal, reward, action]) => ({ text, stat, goal, reward, action }))
  const price = (s, id) => Math.round(crops[id].value * (1 + s.level.tag * .25))
  const size = s => 3 + s.level.plot
  const capacity = s => 15 + 5 * s.level.wagon
  const petals = s => 2 + s.level.wagon
  const damage = s => 2 + s.level.hand
  const water = s => 3.8 + s.level.can * 1.3
  const growth = id => 14 + id * .8
  const toughness = id => 4 + id
  const luck = s => .08 + s.level.hand * .035
  const cost = (s, key) => (tools[key] || bots[key]).prices[s.level[key]]
  const unlocked = (s, key) => !bots[key] || s.count.trips >= bots[key].gate
  const canBuy = (s, key) => unlocked(s, key) && cost(s, key) <= s.coins
  const canMerge = s => s.seeds.some((n, i) => n >= 2 && i < crops.length - 1)
  const bookReward = id => 30 * (2 ** id)
  const helperTime = (s, key) => Math.max(0, s.helper[key] - s.t)
  const progress = (s, p) => Math.max(0, Math.min(1, 1 - (p.ripe - s.t) / growth(p.id)))
  const rank = s => s.best + 1
  const flowerCost = 2
  const goldWait = 5
  const shift = 300
  const travel = 2.6
  const boarding = 1.8
  const offlineLimit = 7200
  function random(s) {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
    return s.rng / 4294967296
  }
  function plant(s, id, gold = false, age = 0) {
    return { id, gold, ripe: s.t + growth(id) - age, health: toughness(id), hold: 0 }
  }
  const initialCounts = { planted: 0, watered: 0, picked: 0, trips: 0, draws: 0, merges: 0,
        manualGold: 0, rewards: 0, known: 1, auto: 0, crits: 0, revenue: 0 }
  function tutorialState(s) {
    const saved = s.tutorial
    const hasTrip = s.count.trips>0 || !!s.train || s.count.draws>0 || s.count.merges>0
    const plant = hasTrip || s.count.planted>0 || s.level.drill>0
    const water = hasTrip || s.count.watered>0 || s.level.rain>0
    const pick = hasTrip || s.count.picked>0 || s.level.bee>0
    const tools = gear.some(key=>s.level[key]>0)
    const lessons = {plant,water,pick,dragPlant:plant,dragWater:water,waterTip:water,dragPick:pick,load:pick,sent:hasTrip,tools}
    if (saved && typeof saved==="object") {
      for (const key of Object.keys(lessons)) {
        if (typeof saved[key]==="boolean") lessons[key]=saved[key]
      }
    }
    return lessons
  }
  function start(seed = Math.floor(Math.random() * 4294967296)) {
    const s = {
      v: 1, rng: seed >>> 0, t: 0, saved: Date.now(), coins: 0, flowers: 0,
      crate: { n: 0, sum: 0, top: [] }, train: null, best: 0, nextCrop: false,
      seeds: crops.map(c => c.id ? 0 : 1), collected: crops.map(() => false),
      level: Object.fromEntries([...gear, ...jobs].map(key => [key, 0])),
      helper: { drill: 0, rain: 0, bee: 0 }, timer: { drill: 0, rain: 0, bee: 0 },
      count: { ...initialCounts },
      mission: 0, chain: 0, lastTouch: -10, sound: true, motion: true
    }
    s.field = [
      null, null, null,
      plant(s, 0, false, 15), plant(s, 0, true, 15), plant(s, 0, false, 15),
      plant(s, 0, false, 6), plant(s, 0, false, 2), plant(s, 0, false, 4)
    ]
    s.tutorial = tutorialState(s)
    return s
  }
  function read(raw) {
    const whole = n => Number.isSafeInteger(n) && n>=0
    const cargo = c => c && whole(c.n) && c.n<=45 && whole(c.sum) && Array.isArray(c.top) && c.top.length<=8 && c.top.every(id=>whole(id) && crops[id])
    try {
      const s = JSON.parse(raw)
      if (!s || s.v !== 1 || !Number.isFinite(s.t) || s.t<0 || !Number.isFinite(s.saved)) return null
      if (![s.coins,s.flowers,s.rng,s.best,s.mission,s.chain].every(whole) || !crops[s.best] || s.mission>missions.length) return null
      if (![...gear, ...jobs].every(k=>whole(s.level[k]) && s.level[k]<=(tools[k] || bots[k]).prices.length)) return null
      if (!jobs.every(k=>Number.isFinite(s.timer[k]) && Number.isFinite(s.helper[k]))) return null
      if (!Object.keys(initialCounts).every(k=>whole(s.count[k])) || !Number.isFinite(s.lastTouch)) return null
      if (!Array.isArray(s.seeds) || s.seeds.length!==crops.length || !s.seeds.every(whole)) return null
      if (!Array.isArray(s.collected) || s.collected.length!==crops.length || !s.collected.every(v=>typeof v==="boolean")) return null
      if (!Array.isArray(s.field) || s.field.length!==size(s)**2) return null
      if (!s.field.every(p=>p===null || (whole(p.id) && crops[p.id] && Number.isFinite(p.ripe) && Number.isFinite(p.hold) && whole(p.health) && p.health>0))) return null
      if (!cargo(s.crate) || s.crate.n>capacity(s)) return null
      if (s.train && (!cargo(s.train) || !whole(s.train.pay) || !whole(s.train.flowers) || !Number.isFinite(s.train.end))) return null
      if (s.train && !Number.isFinite(s.train.depart)) s.train.depart = s.train.end - travel
      s.tutorial = tutorialState(s)
      return s
    } catch { return null }
  }
  function current(s) {
    const m = missions[s.mission]
    if (!m) return null
    const n = Math.min(m.goal, s.count[m.stat] ?? s.level[m.stat])
    return { ...m, n, done: n >= m.goal }
  }
  function claim(s) {
    const m = current(s)
    if (!m || !m.done) return 0
    s.coins += m.reward
    s.mission++
    return m.reward
  }
  function book(s, id) {
    if (!crops[id] || id > s.best || s.collected[id]) return 0
    s.collected[id] = true
    s.count.rewards++
    const value = bookReward(id)
    s.coins += value
    return value
  }
  function draw(s) {
    if (s.flowers < flowerCost) return -1
    s.flowers -= flowerCost
    const r = random(s)
    const cap = Math.min(5, Math.max(1, s.best - 2))
    const id = s.count.draws === 0 ? 0 : Math.min(s.best, cap, r < .57 ? 0 : r < .83 ? 1 : r < .944 ? 2 : r < .984 ? 3 : r < .997 ? 4 : 5)
    s.seeds[id]++
    s.count.draws++
    return id
  }
  function merge(s, only = null) {
    let n = 0
    const before = s.best
    let final = -1
    for (let i = 0; i < crops.length - 1; i++) {
      if (only !== null && only !== i) continue
      const pairs = only === null ? Math.floor(s.seeds[i] / 2) : Number(s.seeds[i] > 1)
      if (!pairs) continue
      s.seeds[i] -= pairs * 2
      s.seeds[i + 1] += pairs
      s.best = Math.max(s.best, i + 1)
      final = i + 1
      n += pairs
    }
    if (s.best > before) s.nextCrop = true
    s.count.known = rank(s)
    s.count.merges += n
    return { n, final, fresh: s.best > before }
  }
  function interval(s, key) {
    const lv = s.level[key]
    const extra = helperTime(s, key) > 0
    if (!extra && !lv) return Infinity
    return bots[key].periods[Math.max(0, lv - 1)] / (extra && lv ? 2 : 1)
  }
  function buy(s, key) {
    if (!canBuy(s, key)) return false
    const old = size(s)
    s.coins -= cost(s, key)
    s.level[key]++
    if (key === "plot") {
      const w = size(s)
      const prev = s.field
      s.field = Array.from({ length: w * w }, (_, i) =>
        i % w < old && i < old * w ? prev[Math.floor(i / w) * old + i % w] : null)
    }
    if (bots[key]) s.timer[key] = s.t + .2
    return true
  }
  function hire(s, key) {
    if (!bots[key] || helperTime(s, key)) return false
    s.helper[key] = s.t + shift
    s.timer[key] = s.t + .1
    return true
  }
  function waiting(s) {
    return !!s.train && s.train.depart > s.t
  }
  function send(s,tell) {
    if (!waiting(s)) return false
    s.train.depart = s.t
    s.tutorial.sent = true
    s.tutorial.load = true
    tell?.("launch",s.train)
    return true
  }
  function dispatch(s) {
    if (s.train || s.crate.n < capacity(s)) return
    const car = s.crate
    s.train = { ...car, pay: Math.round(car.sum * (1 + s.level.wagon * .08)), flowers: petals(s), depart: s.t + boarding, end: s.t + travel }
    s.crate = { n: 0, sum: 0, top: [] }
  }
  function sell(s, tell) {
    const ticket = s.train
    s.coins += ticket.pay
    s.flowers += ticket.flowers
    s.count.revenue += ticket.pay
    s.count.trips++
    s.train = null
    tell?.("pay", ticket)
    dispatch(s)
  }
  function touch(s, i, tell, machine = "") {
    if (!Number.isInteger(i) || i < 0 || i >= s.field.length) return
    const p = s.field[i]
    const manual = !machine
    if (p && p.ripe <= s.t && s.crate.n >= capacity(s)) return "full"
    if (manual) {
      s.chain = s.t - s.lastTouch <= 2.4 ? s.chain + 1 : 1
      s.lastTouch = s.t
    }
    if (!p) {
      const mix = random(s)
      const id = s.nextCrop || mix < .7 ? s.best : Math.max(0, s.best - (mix < .94 ? 1 : 2))
      const gold = random(s) < .085
      s.nextCrop = false
      s.field[i] = plant(s, id, gold)
      s.count.planted++
      tell?.("plant", { i, id, gold, machine })
      return "plant"
    }
    const crit = manual && random(s) < luck(s)
    if (crit) s.count.crits++
    if (p.ripe > s.t) {
      const amount = Math.min(p.ripe - s.t, water(s) * (crit ? 2 : 1))
      p.ripe = Math.max(s.t, p.ripe - amount)
      s.count.watered++
      tell?.("water", { i, amount, crit, machine })
      return "water"
    }
    if (manual) {
      p.health -= damage(s) * (crit ? 2 : 1)
      p.hold = s.t + 2.4
      if (p.health > 0) {
        tell?.("tug", { i, crit })
        return "tug"
      }
    }
    const rate = p.gold ? manual ? 9 : 3 : 1
    const value = Math.round(price(s, p.id) * rate * (crit ? 2 : 1))
    s.crate.n++
    s.crate.sum += value
    s.crate.top.push(p.id)
    if (s.crate.top.length > 8) s.crate.top.shift()
    s.field[i] = null
    s.count.picked++
    if (manual && p.gold) s.count.manualGold++
    if (!manual) s.count.auto++
    tell?.("pick", { i, id: p.id, gold: p.gold, value, rate, crit, machine })
    dispatch(s)
    return "pick"
  }
  function work(s, key, tell) {
    let chosen = -1
    let score = -Infinity
    s.field.forEach((p, i) => {
      if (key === "drill") {
        if (!p && chosen === -1) chosen = i
      } else if (p && key === "rain" && p.ripe > s.t && p.ripe - s.t > score) {
        chosen = i
        score = p.ripe - s.t
      } else if (p && key === "bee" && p.ripe + (p.gold ? goldWait : 0) <= s.t && p.hold <= s.t && s.t - p.ripe > score) {
        chosen = i
        score = s.t - p.ripe
      }
    })
    if (chosen < 0 || touch(s, chosen, tell, key) === "full") return false
    return true
  }
  function advance(s, elapsed, tell) {
    if (!(elapsed > 0) || !Number.isFinite(elapsed)) return
    const end = s.t + Math.min(elapsed, offlineLimit)
    while (s.t < end) {
      let next = Math.min(end, s.train?.end ?? Infinity)
      if (waiting(s)) next = Math.min(next, s.train.depart)
      for (const k of jobs) {
        if (s.level[k] || s.helper[k] > s.t) next = Math.min(next, Math.max(s.t, s.timer[k]))
        if (s.helper[k] > s.t) next = Math.min(next, s.helper[k])
      }
      const departure = waiting(s) && s.train.depart<=next
      s.t = next
      if (departure) tell?.("launch",s.train)
      if (s.train && s.train.end <= s.t) sell(s, tell)
      for (const k of jobs) {
        if ((!s.level[k] && s.helper[k] <= s.t) || s.timer[k] > s.t) continue
        const worked = work(s, k, tell)
        s.timer[k] = s.t + (worked ? interval(s, k) : .22)
      }
    }
    if (s.t - s.lastTouch > 2.4) s.chain = 0
  }
  function away(s, seconds) {
    const time = Math.min(Math.max(0, seconds), offlineLimit)
    const { coins, flowers } = s
    const { trips } = s.count
    advance(s, time)
    const stand = Math.floor(time / 30) * price(s, s.best)
    s.coins += stand
    if (time < 30 && coins === s.coins) return null
    return { time, stand, coins: s.coins - coins, flowers: s.flowers - flowers, trips: s.count.trips - trips }
  }
  return { crops, tools, bots, jobs, gear, missions, price, size, capacity, petals, damage, water,
    growth, toughness, luck, cost, unlocked, canBuy, canMerge, bookReward, helperTime, progress, rank,
    flowerCost, goldWait, shift, travel, offlineLimit, start, read, current, claim, book, draw, merge, interval,
    buy, hire, waiting, send, touch, advance, away }
})()
if (typeof module !== "undefined") module.exports = Puff
