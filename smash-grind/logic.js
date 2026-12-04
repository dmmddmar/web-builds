export function createSorter({ boxes, slots, capacity, crates, perCrate }) {
  const st = { active: [], queue: boxes.slice(), crates: [], lost: false, perCrate };
  const setCrates = n => {
    while (st.crates.length < n) st.crates.push({ color: null, count: 0 });
  };
  setCrates(crates);
  for (let i = 0; i < slots; i++) st.active.push(st.queue.length ? { color: st.queue.shift(), count: 0 } : null);

  const snap = () => ({
    active: st.active.map(b => (b ? { ...b } : null)),
    queue: st.queue.slice(),
    crates: st.crates.map(c => ({ ...c })),
    lost: st.lost,
  });

  function cascade(slot, events) {
    while (st.active[slot] && st.active[slot].count >= capacity) {
      events.push({ t: 'done', slot, color: st.active[slot].color, snap: snap() });
      st.active[slot] = st.queue.length ? { color: st.queue.shift(), count: 0 } : null;
      if (!st.active[slot]) {
        events.push({ t: 'empty', slot, snap: snap() });
        return;
      }
      events.push({ t: 'enter', slot, color: st.active[slot].color, snap: snap() });
      const box = st.active[slot];
      for (let i = 0; i < st.crates.length && box.count < capacity; i++) {
        const crate = st.crates[i];
        while (crate.color === box.color && crate.count > 0 && box.count < capacity) {
          crate.count--;
          if (!crate.count) crate.color = null;
          box.count++;
          events.push({ t: 'drain', from: i, slot, color: box.color, snap: snap() });
        }
      }
    }
  }

  function push(color) {
    const events = [];
    if (st.lost) return events;
    const slot = st.active.findIndex(b => b && b.color === color && b.count < capacity);
    if (slot >= 0) {
      st.active[slot].count++;
      events.push({ t: 'fill', slot, color, snap: snap() });
      cascade(slot, events);
      return events;
    }
    let crate = st.crates.findIndex(c => c.color === color && c.count < st.perCrate);
    if (crate < 0) crate = st.crates.findIndex(c => c.count === 0);
    if (crate >= 0) {
      st.crates[crate].color = color;
      st.crates[crate].count++;
      events.push({ t: 'buffer', crate, color, snap: snap() });
    } else {
      st.lost = true;
      events.push({ t: 'lose', color, snap: snap() });
    }
    return events;
  }

  const isComplete = () => !st.lost && st.queue.length === 0 && st.crates.every(c => c.count === 0) && st.active.every(b => b === null);

  return { push, snap, isComplete, setCrates, get lost() { return st.lost; } };
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rnd) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function planLevel({ count, colors, capacity, seed }) {
  const rnd = mulberry32(seed);
  const totalBoxes = count / capacity;
  const perColor = Array(colors).fill(Math.floor(totalBoxes / colors));
  for (let i = 0; i < totalBoxes % colors; i++) perColor[i]++;
  const items = [];
  perColor.forEach((n, c) => {
    for (let k = 0; k < n * capacity; k++) items.push(c);
  });
  shuffle(items, rnd);
  return { items, boxes: planBoxes(items, capacity), rnd };
}

export function planBoxes(items, capacity) {
  const open = new Map();
  const boxes = [];
  for (let i = items.length - 1; i >= 0; i--) {
    const c = items[i];
    if (!open.get(c)) {
      boxes.push(c);
      open.set(c, capacity);
    }
    open.set(c, open.get(c) - 1);
  }
  return boxes;
}
