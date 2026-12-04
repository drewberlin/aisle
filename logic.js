// Core list logic — no DOM. Shared by the app and the tests.
(function (root) {
  const TRIP_GAP_MS = 3 * 60 * 60 * 1000; // 3 h without a tick = a new shopping trip

  function emptyState() {
    return { v: 1, items: {}, order: [], trip: { last: null, lastAt: 0, undo: [] } };
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function norm(s) {
    return s.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  }

  function cap(s) {
    s = s.trim().replace(/\s+/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ---------- icon matching ----------
  function lev1(a, b) { // true if edit distance <= 1
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  }

  function singular(w) {
    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('es') && w.length > 4) return w.slice(0, -2);
    if (w.endsWith('s') && w.length > 3) return w.slice(0, -1);
    return w;
  }

  function matchIcon(name, index) {
    if (!index) return null;
    const words = norm(name).replace(/\b\d+\s*(x|g|kg|ml|l|pcs|stk)?\b/g, ' ').split(' ').filter(Boolean);
    if (!words.length) return null;
    const look = (k) => index[k] || index[singular(k)] || null;
    // longest phrase first; among equal length prefer the later one (head noun: "chocolate milk" → milk)
    for (let n = Math.min(3, words.length); n >= 1; n--) {
      for (let i = words.length - n; i >= 0; i--) {
        const hit = look(words.slice(i, i + n).join(' '));
        if (hit) return hit;
      }
    }
    // German compounds: "Vollkornbrot" → brot
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      let best = null;
      for (const k in index) if (k.length >= 4 && !k.includes(' ') && w.endsWith(k) && (!best || k.length > best.length)) best = k;
      if (best) return index[best];
    }
    // typos: "Chocken" → chicken
    for (let i = words.length - 1; i >= 0; i--) {
      const w = words[i];
      if (w.length < 5) continue;
      for (const k in index) if (!k.includes(' ') && k.length >= 4 && lev1(w, k)) return index[k];
    }
    return null;
  }

  // ---------- list operations ----------
  function findByName(state, name) {
    const n = norm(name);
    return Object.values(state.items).find((it) => norm(it.name) === n) || null;
  }

  function addItem(state, name, index) {
    name = cap(name);
    if (!name) return null;
    let it = findByName(state, name);
    if (!it) {
      it = { id: uid(), name, icon: matchIcon(name, index), note: '', count: 0, addedAt: Date.now(), lastBought: 0, onList: false, inCart: false };
      state.items[it.id] = it;
      state.order.push(it.id); // never bought → bottom until it's ticked once
    }
    it.onList = true;
    it.inCart = false;
    it.listedAt = Date.now();
    return it;
  }

  function idx(state, id) { return state.order.indexOf(id); }

  function maybeNewTrip(state, now) {
    if (state.trip.last && now - state.trip.lastAt > TRIP_GAP_MS) {
      state.trip = { last: null, lastAt: 0, undo: [] };
      return true;
    }
    return false;
  }

  // The twist: ticking teaches the order.
  // What a tick tells us: this item comes after the one ticked before it on this trip,
  // and before everything still unticked on the list. Move it only if the current
  // order contradicts that — so what we know about items not on today's list survives.
  function tick(state, id, now = Date.now()) {
    const it = state.items[id];
    if (!it || !it.onList || it.inCart) return;
    maybeNewTrip(state, now);
    const prevOrder = state.order.slice();
    const prev = { last: state.trip.last, lastAt: state.trip.lastAt };
    const unticked = Object.values(state.items).filter((x) => x.onList && !x.inCart && x.id !== id).map((x) => x.id);
    const pos = idx(state, id);
    const beforeAllUnticked = unticked.every((u) => idx(state, u) > pos);
    const last = state.trip.last && state.items[state.trip.last] ? state.trip.last : null;

    if (last) {
      if (!(pos > idx(state, last) && beforeAllUnticked)) {
        state.order.splice(pos, 1);
        state.order.splice(idx(state, last) + 1, 0, id);
      }
    } else if (!beforeAllUnticked) {
      state.order.splice(pos, 1);
      const first = Math.min(...unticked.map((u) => idx(state, u)));
      state.order.splice(first, 0, id);
    }

    it.inCart = true;
    it.count = (it.count || 0) + 1;
    it.lastBought = now;
    state.trip.last = id;
    state.trip.lastAt = now;
    state.trip.undo.push({ id, prevOrder, prev });
    if (state.trip.undo.length > 30) state.trip.undo.shift();
  }

  function untick(state, id) {
    const it = state.items[id];
    if (!it || !it.inCart) return;
    const u = state.trip.undo;
    if (u.length && u[u.length - 1].id === id) {
      // undoing the latest tick: forget what it taught us
      const top = u.pop();
      state.order = top.prevOrder.filter((x) => state.items[x]);
      for (const x of Object.keys(state.items)) if (!state.order.includes(x)) state.order.push(x);
      state.trip.last = top.prev.last;
      state.trip.lastAt = top.prev.lastAt;
      it.count = Math.max(0, (it.count || 1) - 1);
    } else {
      state.trip.undo = u.filter((e) => e.id !== id);
    }
    it.inCart = false;
  }

  function finishTrip(state) {
    for (const it of Object.values(state.items)) if (it.inCart) { it.inCart = false; it.onList = false; }
    state.trip = { last: null, lastAt: 0, undo: [] };
  }

  function removeFromList(state, id) {
    const it = state.items[id];
    if (it) { it.onList = false; it.inCart = false; }
  }

  function deleteItem(state, id) {
    delete state.items[id];
    state.order = state.order.filter((x) => x !== id);
    state.trip.undo = state.trip.undo.filter((e) => e.id !== id);
    if (state.trip.last === id) state.trip.last = null;
  }

  function listView(state) {
    const pos = new Map(state.order.map((id, i) => [id, i]));
    const by = (a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9);
    const all = Object.values(state.items);
    return {
      toBuy: all.filter((x) => x.onList && !x.inCart).sort(by),
      cart: all.filter((x) => x.inCart).sort(by),
      again: all.filter((x) => !x.onList).sort((a, b) => (b.count - a.count) || (b.lastBought - a.lastBought)),
    };
  }

  root.ListLogic = { emptyState, addItem, tick, untick, finishTrip, removeFromList, deleteItem, listView, matchIcon, maybeNewTrip, findByName, norm, cap, TRIP_GAP_MS };
  if (typeof module !== 'undefined') module.exports = root.ListLogic;
})(typeof window !== 'undefined' ? window : globalThis);
