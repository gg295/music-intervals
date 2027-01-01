/* Everything that is remembered between visits: settings, answer history,
   XP, day streak and how well each interval is known. */
(function () {
  'use strict';
  const { INTERVALS, INSTRUMENTS, MODES, LEVELS, ROUNDS, sharedRange } = window.PP;

  /* ------------------------- Raw storage ------------------------- */
  // This version keeps its own data under "pp2." and only ever reads the
  // original app's "pp." data (see importOriginal).
  const memory = {};      // used when the browser refuses to store anything
  let saving = true;
  function get(k, d) {
    if (k in memory) return memory[k];
    try { const v = localStorage.getItem('pp2.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  function set(k, v) {
    try { localStorage.setItem('pp2.' + k, JSON.stringify(v)); } catch (e) { saving = false; memory[k] = v; }
  }

  /* ------------------------- Answer history ------------------------- */
  // One entry per answer: [interval played, interval answered, mode, first instrument, second instrument]
  const MAX_ENTRIES = 20000;
  const MIN_ANSWERS = 5;   // answers needed before something can be called best or worst
  const PLAYED_MODES = MODES.filter((m) => ['up', 'down', 'chord'].includes(m.id));
  const isSt = (st) => INTERVALS.some((i) => i.st === st);
  const isInst = (id) => INSTRUMENTS.some((i) => i.id === id);
  const isValid = (e) => Array.isArray(e) && isSt(e[0]) && isSt(e[1])
    && PLAYED_MODES.some((m) => m.id === e[2]) && isInst(e[3]) && isInst(e[4]);

  function history() {
    const list = get('history', []);
    return Array.isArray(list) ? list.filter(isValid) : [];
  }
  function record(r) {
    const list = history();
    list.push([r.st, r.answer, r.mode, r.instA.id, r.instB.id]);
    set('history', list.slice(-MAX_ENTRIES));
    updateMastery(list);
  }

  // First visit: bring over answers and settings saved by the original app.
  function importOriginal() {
    if (get('imported', false)) return;
    const old = (k) => { try { return JSON.parse(localStorage.getItem('pp.' + k)); } catch (e) { return null; } };
    const list = old('history');
    const clean = Array.isArray(list) ? list.filter(isValid) : [];
    if (clean.length && !history().length) { set('history', clean); updateMastery(clean); }
    ['instruments', 'mode'].forEach((k) => { const v = old(k); if (v && get(k, null) == null) set(k, v); });
    set('imported', true);
  }

  /* ------------------------- Settings ------------------------- */
  function settings() {
    let instruments = get('instruments', ['piano']);
    instruments = Array.isArray(instruments) ? instruments.filter(isInst) : [];
    if (!instruments.length || !sharedRange(instruments).ok) instruments = ['piano'];
    const mode = get('mode', 'up');
    return { instruments, mode: MODES.some((m) => m.id === mode) ? mode : 'up' };
  }
  // Adds or removes an instrument. Returns false if that is not possible.
  function toggleInstrument(id) {
    const sel = settings().instruments;
    const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
    if (!next.length || !sharedRange(next).ok) return false;
    set('instruments', next);
    return true;
  }
  const canAdd = (id) => sharedRange([...settings().instruments, id]).ok;

  /* ------------------------- Statistics ------------------------- */
  const tally = (item) => ({ item, n: 0, ok: 0, wrong: new Map() });
  const rate = (t) => (t.n ? t.ok / t.n : 0);
  const pct = (part, whole) => (whole ? Math.round(part / whole * 100) : 0);
  const byRate = (a, b) => rate(b) - rate(a) || b.n - a.n;

  function summarize() {
    const list = history();
    const intervals = new Map(INTERVALS.map((i) => [i.st, tally(i)]));
    const instruments = new Map(INSTRUMENTS.map((i) => [i.id, tally(i)]));
    const modes = new Map(PLAYED_MODES.map((m) => [m.id, tally(m)]));
    let ok = 0;
    list.forEach(([st, answer, mode, a, b]) => {
      const right = st === answer;
      if (right) ok++;
      // A question played on two instruments counts once for each of them.
      [intervals.get(st), modes.get(mode), ...[...new Set([a, b])].map((id) => instruments.get(id))]
        .forEach((t) => { t.n++; if (right) t.ok++; });
      if (!right) { const w = intervals.get(st).wrong; w.set(answer, (w.get(answer) || 0) + 1); }
    });
    return { n: list.length, ok, saving, intervals: [...intervals.values()], instruments: [...instruments.values()], modes: [...modes.values()] };
  }

  // Splits what has enough answers into strongest and weakest, never listing one in both.
  function extremes(tallies, max) {
    const ranked = tallies.filter((t) => t.n >= MIN_ANSWERS).sort(byRate);
    if (ranked.length < 2 || rate(ranked[0]) === rate(ranked[ranked.length - 1])) return { best: [], worst: [], ranked };
    const mid = (rate(ranked[0]) + rate(ranked[ranked.length - 1])) / 2;
    return {
      ranked,
      best: ranked.filter((t) => rate(t) > mid).slice(0, max),
      worst: ranked.filter((t) => rate(t) <= mid).reverse().slice(0, max),
    };
  }

  // What gets answered when this interval is missed, most common first.
  const mistakes = (t) => [...t.wrong].map(([st, n]) => ({ iv: PP.interval(st), n, pct: pct(n, t.n - t.ok) }))
    .sort((a, b) => b.n - a.n || a.iv.st - b.iv.st);

  /* ------------------------- Mastery of each interval ------------------------- */
  // Stage 0 to 4. A stage needs a number of right answers and, from stage 2,
  // accuracy over the last 20 times that interval came up. Stages are never lost.
  const STAGES = [
    { ok: 0 }, { ok: 1, acc: 0 }, { ok: 8, acc: 0.5 }, { ok: 20, acc: 0.7 }, { ok: 40, acc: 0.85 },
  ];
  function updateMastery(list) {
    const peak = get('mastery', {});
    INTERVALS.forEach(({ st }) => {
      const mine = list.filter((e) => e[0] === st);
      const ok = mine.filter((e) => e[1] === st).length;
      const recent = mine.slice(-20);
      const acc = recent.length ? recent.filter((e) => e[1] === st).length / recent.length : 0;
      let stage = 0;
      STAGES.forEach((s, i) => { if (i && ok >= s.ok && acc >= s.acc) stage = i; });
      peak[st] = Math.max(peak[st] || 0, stage);
    });
    set('mastery', peak);
  }
  const stageOf = (st) => get('mastery', {})[st] || 0;
  // What the next stage still needs, in words.
  function nextStage(st) {
    const s = STAGES[stageOf(st) + 1];
    if (!s) return 'Mastered';
    const mine = history().filter((e) => e[0] === st);
    const ok = mine.filter((e) => e[1] === st).length;
    if (ok < s.ok) return `${s.ok - ok} more right to level up`;
    return `Reach ${Math.round(s.acc * 100)}% over your last 20 to level up`;
  }

  /* ------------------------- XP, levels, day streak ------------------------- */
  const need = (level) => 100 + 75 * (level - 1);   // XP to get from this level to the next
  function levelInfo(xp = get('xp', 0)) {
    let level = 1, left = xp;
    while (left >= need(level)) { left -= need(level); level++; }
    return { xp, level, title: LEVELS[Math.min(level, LEVELS.length) - 1], into: left, need: need(level) };
  }
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  function dayStreak() {
    const days = new Set(get('days', []));
    const today = days.has(dayKey());
    let n = 0;
    for (let i = today ? 0 : 1; days.has(dayKey(daysAgo(i))); i++) n++;
    const week = [6, 5, 4, 3, 2, 1, 0].map((i) => {
      const d = daysAgo(i);
      return { label: 'SMTWTFS'[d.getDay()], on: days.has(dayKey(d)), today: i === 0 };
    });
    return { n, today, week };
  }

  // Called once per finished session. Returns what changed.
  function finish(s) {
    const before = levelInfo();
    const daily = s.kind === 'daily' && get('dailyDone', '') !== dayKey();
    const gained = Math.round(s.score / 10) * (daily ? 2 : 1);
    set('xp', before.xp + gained);
    if (daily) set('dailyDone', dayKey());
    const days = get('days', []);
    const firstToday = !days.includes(dayKey());
    if (firstToday) set('days', [...days, dayKey()].slice(-400));
    const best = get('best', null);
    const isBest = s.score > 0 && (!best || s.score > best.points);
    if (isBest) set('best', { points: s.score, correct: s.correct, streak: s.bestStreak });
    return { before, after: levelInfo(), gained, daily, firstToday, isBest, prevBest: best };
  }

  importOriginal();
  window.PPStore = {
    get, set, history, record, settings, toggleInstrument, canAdd, summarize, extremes, mistakes, rate, pct,
    MIN_ANSWERS, ROUNDS, stageOf, nextStage, levelInfo, dayStreak, dayKey, finish,
    dailyDone: () => get('dailyDone', '') === dayKey(),
  };
})();
