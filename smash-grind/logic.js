export function createSorter({ boxes, slots, capacity, stash }) {
  const st = { active: [], queue: boxes.slice(), stash: [], cap: stash, credit: {}, lost: false, lostColor: null, nextId: 1 };
  for (let i = 0; i < slots; i++) st.active.push(st.queue.length ? { color: st.queue.shift(), count: 0 } : null);

  const snap = () => ({
    active: st.active.map(b => (b ? { ...b } : null)),
    queue: st.queue.slice(),
    stash: st.stash.map(p => ({ ...p })),
    cap: st.cap,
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
      const box = st.active[slot];
      const credit = Math.min(st.credit[box.color] || 0, capacity);
      if (credit) {
        st.credit[box.color] -= credit;
        box.count += credit;
      }
      events.push({ t: 'enter', slot, color: box.color, snap: snap() });
      for (let i = 0; i < st.stash.length && box.count < capacity; ) {
        const p = st.stash[i];
        if (p.color !== box.color) {
          i++;
          continue;
        }
        st.stash.splice(i, 1);
        box.count++;
        events.push({ t: 'drain', id: p.id, slot, color: box.color, snap: snap() });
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
    if (st.stash.length < st.cap) {
      const p = { id: st.nextId++, color };
      st.stash.push(p);
      events.push({ t: 'stash', id: p.id, color, snap: snap() });
    } else {
      st.lost = true;
      st.lostColor = color;
      events.push({ t: 'lose', color, snap: snap() });
    }
    return events;
  }

  function revive() {
    if (!st.lost) return [];
    const counts = {};
    for (const p of st.stash) counts[p.color] = (counts[p.color] || 0) + 1;
    const color = +Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const ids = st.stash.filter(p => p.color === color).map(p => p.id);
    st.stash = st.stash.filter(p => p.color !== color);
    st.credit[color] = (st.credit[color] || 0) + ids.length;
    st.lost = false;
    const events = [{ t: 'purge', color, ids, snap: snap() }];
    const lostColor = st.lostColor;
    st.lostColor = null;
    return events.concat(push(lostColor));
  }

  const setStashCap = n => (st.cap = n);

  function expand(n) {
    if (!st.lost) return [];
    st.cap += n;
    st.lost = false;
    const lostColor = st.lostColor;
    st.lostColor = null;
    return push(lostColor);
  }

  const isComplete = () => !st.lost && st.queue.length === 0 && st.stash.length === 0 && st.active.every(b => b === null);

  return { push, revive, expand, snap, isComplete, setStashCap, get lost() { return st.lost; } };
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
