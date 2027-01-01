/* The game, results and everything that happens when you get one right. */
(function () {
  'use strict';
  const { INTERVALS, STREAKS, MODE_WORD, ROUNDS, noteName } = window.PP;
  const A = window.PPAudio, S = window.PPStore, G = window.PPGame;
  const { $, dressPush, setPush, burst, cannons, popup, kick, center, count, resetCount, toast, go, sound, reduce } = window.FX;
  const pick = (a) => a[Math.random() * a.length | 0];
  const body = document.body;

  const pip = Stretchy.make($('stage-creature'), { h: 4, ruler: true });
  const resPip = Stretchy.make($('res-creature'), { st: 4, h: 4 });
  const loadPip = Stretchy.make($('loader-creature'), { st: 8, h: 3, crop: true });

  // One colour per interval, always the same one the creature wears.
  INTERVALS.forEach((iv) => {
    const b = document.createElement('button');
    b.className = 'push ans'; b.dataset.st = iv.st; b.style.setProperty('--c', Stretchy.COLORS[iv.st]);
    b.innerHTML = `<b>${iv.short}</b><span>${iv.name}</span><kbd>${iv.key}</kbd>`;
    dressPush(b);
    b.onclick = () => G.answer(iv.st);
    $('answers').appendChild(b);
  });
  const ansBtn = (st) => $('answers').children[st - 1];
  const dotHtml = (g, upto) => g.rounds.map((r, i) => {
    const c = r.answer ? (r.answer === r.st ? 'ok' : 'no') : i === upto ? 'now' : '';
    return `<li class="${c}" aria-label="Round ${i + 1}${c === 'ok' ? ', right' : c === 'no' ? ', wrong' : ''}"></li>`;
  }).join('');

  function speak(html, cls = '') { const s = $('say'); s.className = 'say ' + cls; s.innerHTML = html; if (html) { kick(s, 'in'); } }

  function heat(streak) { body.dataset.heat = streak >= 10 ? 4 : streak >= 5 ? 3 : streak >= 3 ? 2 : streak >= 1 ? 1 : 0; }
  function streakUI(g, bump) {
    $('streak-n').textContent = g.streak;
    $('streak-x').textContent = '×' + PP.multiplierFor(g.streak);
    if (bump) kick($('streak'), 'bump');
    heat(g.streak);
    const t = STREAKS.find((x) => x.at > g.streak);
    $('next-tier').innerHTML = !t ? '' : g.streak ? `<b>${t.at - g.streak} more</b> for ${t.title}` : `Get <b>3 in a row</b> to light the fuse`;
  }

  const view = {
    loading(done, total) {
      $('loader').hidden = false; $('loader-close').hidden = true; loadPip.sing('both');
      $('loader-text').textContent = total > 1 ? `Tuning up the band, ${done} of ${total}` : 'Tuning up';
    },
    failed(msg) { $('loader').hidden = false; $('loader-text').textContent = msg; $('loader-close').hidden = false; },
    begin(g) {
      $('loader').hidden = true;
      return go('game', () => {
        resetCount($('score')); streakUI(g); speak(''); view.reset(g); $('ask').textContent = 'Here we go…';
        pip.boxed(true).dress(0, '#fff').stretch(3.5, true);
      });
    },
    reset(g) {
      $('dots').innerHTML = dotHtml(g, g.i);
      $('compare').hidden = true; $('btn-next').classList.add('gone');
      $('answers').classList.remove('done');
      [...$('answers').children].forEach((b) => { b.disabled = false; b.classList.remove('yes', 'no', 'was'); });
      $('fuse').className = 'fuse'; pip.flags([]);
    },
    round(r, g) {
      view.reset(g);
      const two = r.instA !== r.instB;
      $('who').innerHTML = `${ICONS[r.instA.id]}${two ? ICONS[r.instB.id] : ''}<span><b>${r.instA.name}${two ? ` ${r.mode === 'chord' ? '+' : 'then'} ${r.instB.name.toLowerCase()}` : ''}</b>${MODE_WORD[r.mode]}</span>`;
      $('ask').textContent = 'What’s the gap?';
      speak('');
      pip.dress(0, '#fff').boxed(true).mouth('smile').stretch(3.5);
      kick($('who'), 'in');
    },
    playing(secs, r) { kick($('btn-replay'), 'live'); },
    note(which, r) {
      pip.sing(which);
      const g = G.current();
      if (g && !g.locked && !$('fuse').classList.contains('lit') && (which === 'both' || which === (r.mode === 'down' ? 'low' : 'high'))) $('fuse').classList.add('lit');
      const bx = $('stage-creature').getBoundingClientRect();
      if (!reduce) popup('♪', bx.left + bx.width / 2 + (Math.random() - 0.5) * 120, bx.top + bx.height * (which === 'low' ? 0.75 : 0.35), 'note');
    },
    quiet() { const g = G.current(); if (g) pip.mouth(g.locked && g.rounds[g.i].answer !== g.rounds[g.i].st ? 'oops' : 'smile'); },
    answer(res, g) {
      const { r, iv, guess } = res, b = ansBtn(r.answer), good = ansBtn(r.st);
      [...$('answers').children].forEach((x) => { x.disabled = true; });
      $('answers').classList.add('done');
      $('dots').innerHTML = dotHtml(g, g.i); kick($('dots').children[g.i], 'hit');
      $('fuse').classList.add('out');
      pip.boxed(false).dress(r.st).stretch(r.st);
      const notes = res.notes.map(noteName).join(r.mode === 'chord' ? ' + ' : ' → ');
      const [x, y] = center(b);
      if (res.right) {
        b.classList.add('yes');
        sound.right(g.streak, r.low);
        burst(x, y, 20 + g.streak * 2, 480 + Math.min(g.streak, 10) * 30);
        popup('+' + res.points, x, y - 20, res.mult > 1 ? 'hot' : '');
        if (res.fast > 25) setTimeout(() => popup('Quick! +' + res.fast, x, y + 30, 'fast'), 180);
        $('ask').textContent = res.fast > 38 ? pick(['Lightning ears!', 'Didn’t even blink!', 'Instant!']) : pick(['Nailed it!', 'Spot on!', 'Yes!', 'Clean!', 'Got it!', 'Beautiful!']);
        pip.mouth('grin').hop();
        pip.flags([{ st: r.st, text: iv.name, color: '#fff', side: 'r' }]);
        speak(`<b>${iv.name}</b>${notes}`, 'good');
        streakUI(g, true);
        if (res.tier) celebrate(res.tier);
      } else {
        b.classList.add('no'); good.classList.add('was');
        sound.wrong();
        kick(document.querySelector('.board'), 'jolt');
        $('ask').textContent = res.lost >= 3 ? `There goes a streak of ${res.lost}.` : Math.abs(r.st - r.answer) === 1 ? 'So close!' : 'Not that one.';
        pip.mouth('oops').hop('shake');
        pip.flags([{ st: r.st, text: iv.name, color: Stretchy.COLORS[r.st], side: 'r' }, { st: r.answer, text: 'You', color: '#fff', side: 'l' }]);
        const off = Math.abs(r.st - r.answer);
        speak(`<b>It was ${PP.withArticle(iv)}</b>${notes}. You were ${off} semitone${off > 1 ? 's' : ''} ${r.answer > r.st ? 'too wide' : 'too narrow'}.`, 'bad');
        $('compare').hidden = false;
        $('cmp-right').textContent = `Hear the ${iv.name}`; $('cmp-wrong').textContent = `Hear your ${guess.name}`;
        $('cmp-right').onclick = () => { pip.stretch(r.st).dress(r.st); G.play(); };
        $('cmp-wrong').onclick = () => { pip.stretch(r.answer).dress(r.answer); G.play(r.answer); };
        streakUI(g);
      }
      count($('score'), g.score);
      setPush($('btn-next'), res.last ? 'See how you did' : 'Next round');
      $('btn-next').classList.remove('gone');
    },
    quit: leave,
    results,
  };

  /* ------------------------- Streak rewards ------------------------- */
  let slamT = 0, peekT = 0;
  const spikes = (n, r1, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, r = i % 2 ? r1 : r2; return `${(100 + Math.cos(a) * r).toFixed(1)},${(100 + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
  function celebrate(t) {
    sound.streak(t.level);
    const el = $('slam');
    el.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${spikes(10 + t.level * 2, 74, 98)}"/></svg><div><small>${t.sub}</small><b>${t.title}!</b><span>+${t.bonus.toLocaleString()}</span></div>`;
    el.className = 'on l' + t.level; clearTimeout(slamT);
    slamT = setTimeout(() => { el.className = ''; }, 2100);
    cannons(40 + t.level * 30);
    kick(body, 'quake');
    clearTimeout(peekT); peekT = setTimeout(() => { $('peek').innerHTML = ''; }, 2700);
    // The cast pops up to cheer: one more of them for every tier.
    if (!reduce) {
      const n = Math.min(9, 1 + t.level * 2), p = $('peek');
      p.innerHTML = '<i></i>'.repeat(n);
      INTERVALS.map((i) => i.st).sort(() => Math.random() - 0.5).slice(0, n).forEach((st, i) => {
        const e = p.children[i]; e.style.setProperty('--d', Math.random().toFixed(2)); e.style.setProperty('--x', (i + 0.5) / n * 100 + '%');
        Stretchy.make(e, { st, h: 2 + Math.random() * 5, crop: true }).mouth('grin');
      });
      kick(p, 'on');
    }
  }

  /* ------------------------- Results ------------------------- */
  let last = null;
  function results(g, done) {
    last = g;
    const n = g.correct;
    const [title, sub] = n === 20 ? ['Flawless.', 'Twenty for twenty. Frame this one.'] : n >= 17 ? ['Outrageous ears.', 'Almost nothing got past you.'] : n >= 14 ? ['That was sharp.', 'A couple of intervals left to tame.']
      : n >= 10 ? ['Getting dangerous.', 'More than half, and climbing.'] : n >= 5 ? ['Ears are warming up.', 'This is how it starts for everybody.'] : ['Tough crowd.', 'Hear the ones you missed below, then go again.'];
    go('results', () => {
      body.dataset.heat = 0;
      $('res-title').textContent = title; $('res-sub').textContent = sub;
      $('res-dots').innerHTML = dotHtml(g, -1);
      [...$('res-dots').children].forEach((e, i) => e.style.setProperty('--i', i));
      ['res-correct', 'res-points', 'res-streak'].forEach((id) => resetCount($(id)));
      const gap = done.prevBest ? done.prevBest.points - g.score : 0;
      $('res-best').textContent = done.isBest ? (done.prevBest ? 'points, a new record!' : 'points, your first record') : gap > 0 ? `points, ${gap.toLocaleString()} off your best` : 'points';
      resPip.dress(n >= 17 ? 12 : n >= 14 ? 7 : n >= 10 ? 4 : 2).mouth(n >= 10 ? 'grin' : 'smile').stretch(0.6, true);
      xpPanel(done); grownPanel(g); missPanel(g); byPanel(g);
    }, true).then(() => {
      $('res-title').focus({ preventScroll: true });
      count($('res-correct'), n, 1100); count($('res-points'), g.score, 1500); count($('res-streak'), g.bestStreak, 900);
      resPip.stretch(Math.max(0.6, n / 20 * 12));
      sound.finish(n >= 10);
      for (let i = 0; i < 12; i++) setTimeout(() => sound.tick(i / 12), 80 * i);
      if (n >= 14 || done.isBest) setTimeout(() => cannons(n === 20 ? 200 : 90), 600);
      fillXp(done);
    });
  }

  function xpPanel({ gained, daily, after, before, firstToday }) {
    const d = S.dayStreak();
    $('xp').innerHTML = `<h3>+${gained} XP${daily ? ', doubled' : ''}</h3><div class="lv"><b id="lv-n">${before.level}</b><div><span id="lv-t">${before.title}</span><div class="xpbar"><i style="width:${before.into / before.need * 100}%"></i></div><small id="lv-left"></small></div></div>
      <p>${firstToday ? `Day ${d.n} in a row is lit.` : `${d.n} day${d.n > 1 ? 's' : ''} in a row.`}</p>`;
    $('lv-left').textContent = `${after.need - after.into} XP to level ${after.level + 1}`;
  }
  async function fillXp({ before, after }) {
    const bar = $('xp').querySelector('.xpbar i'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(500);
    for (let l = before.level; l < after.level; l++) {
      bar.style.width = '100%'; await wait(700);
      if (!bar.isConnected || FX.screen() !== 'results') return;
      bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = '';
      const info = PP.LEVELS[Math.min(l + 1, PP.LEVELS.length) - 1];
      $('lv-n').textContent = l + 1; $('lv-t').textContent = info; kick($('lv-n'), 'bump');
      sound.level(); const [x, y] = center($('lv-n')); burst(x, y, 34, 560);
    }
    bar.style.width = after.into / after.need * 100 + '%';
  }

  function grownPanel(g) {
    const grown = INTERVALS.filter((iv) => S.stageOf(iv.st) > (g.stages[iv.st] || 0));
    const near = INTERVALS.filter((iv) => S.stageOf(iv.st) < 4 && !grown.includes(iv)).map((iv) => ({ iv, t: S.nextStage(iv.st) }))
      .sort((a, b) => (parseInt(a.t, 10) || 99) - (parseInt(b.t, 10) || 99))[0];
    $('grown').innerHTML = `<h3>${grown.length ? `${grown.length} of the cast grew a star` : 'The cast is watching'}</h3><div class="grown">${grown.map((iv) => `<div><span data-st="${iv.st}"></span>${PPHome.stars(S.stageOf(iv.st))}</div>`).join('')}</div>
      ${near ? `<p>Next up, <b>${near.iv.name}</b>: ${near.t[0].toLowerCase() + near.t.slice(1)}.</p>` : ''}`;
    $('grown').querySelectorAll('[data-st]').forEach((e) => Stretchy.make(e, { st: +e.dataset.st, crop: true }).mouth('grin'));
  }

  function missPanel(g) {
    const miss = g.rounds.filter((r) => r.answer !== r.st);
    const el = $('misses');
    el.innerHTML = miss.length ? `<h3>Hear the ones that got away</h3><div class="miss-grid">${miss.map((r, i) => `<div class="mc"><div><b>${PP.interval(r.st).name}</b><small>${r.instA.name}${r.instB !== r.instA ? ' + ' + r.instB.name.toLowerCase() : ''}, ${MODE_WORD[r.mode]}</small></div>
      <button class="btn" data-i="${i}" style="--c:${Stretchy.COLORS[r.st]}">${PP.interval(r.st).short}, the answer</button><button class="btn" data-i="${i}" data-you style="--c:#fff">${PP.interval(r.answer).short}, you said</button></div>`).join('')}</div>`
      : '<h3>Nothing got away.</h3><p>Not a single miss to replay. Try a harder mix: Together is the one that humbles people.</p>';
    el.querySelectorAll('.btn').forEach((b) => { b.onclick = () => { const r = miss[b.dataset.i]; kick(b, 'wob'); G.sound(r, 'you' in b.dataset ? r.answer : r.st); }; });
  }
  function byPanel(g) {
    $('res-by').innerHTML = INTERVALS.map((iv) => {
      const mine = g.rounds.filter((r) => r.st === iv.st), ok = mine.filter((r) => r.answer === r.st).length;
      return mine.length ? `<div style="--c:${Stretchy.COLORS[iv.st]}"><b>${iv.short}</b><span>${iv.name}</span><em>${mine.map((r) => `<i class="${r.answer === r.st ? 'ok' : 'no'}"></i>`).join('')}</em><small>${ok} of ${mine.length}</small></div>` : '';
    }).join('');
  }

  /* ------------------------- Wiring ------------------------- */
  function home() { G.stop(); body.dataset.heat = 0; $('slam').className = ''; go('home', PPHome.refresh); }
  function leave() { if (G.current()) G.current().leaving = true; home(); }
  const play = (kind) => G.start(kind);
  // Remember each interval's stars before the session, to show which ones grew.
  const begin = view.begin;
  view.begin = (g) => { g.stages = { ...S.get('mastery', {}) }; return begin(g); };
  G.init(view);

  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => play(b.dataset.start)));
  $('btn-again').onclick = () => play(last && last.kind !== 'daily' ? last.kind : 'classic');
  $('btn-home').onclick = home; $('btn-quit').onclick = leave; $('btn-next').onclick = () => G.next(); $('btn-replay').onclick = () => G.play();
  $('loader-close').onclick = () => { $('loader').hidden = true; if (FX.screen() === 'game') home(); };
  let statsFrom = 'home';
  document.querySelectorAll('[data-stats]').forEach((b) => b.addEventListener('click', () => { statsFrom = FX.screen(); A.stopAll(); go('stats', PPStatsView.render); }));
  $('btn-stats-back').onclick = () => go(statsFrom);
  $('btn-copy').onclick = async () => {
    const g = last;
    const text = `Pitch Pulse ${g.correct}/20, ${g.score.toLocaleString()} points\n${g.rounds.map((r, i) => (r.answer === r.st ? '🟩' : '🟥') + (i === 9 ? '\n' : '')).join('')}`;
    try { await navigator.clipboard.writeText(text); toast('Copied. Go brag.'); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); toast(ok ? 'Copied. Go brag.' : 'Your browser blocked copying.');
    }
  };
  // Buttons make a soft tap the moment they go down.
  document.addEventListener('pointerdown', (e) => { if (e.target.closest('.push:not(:disabled):not(.ans)') && A.running()) sound.press(); }, { passive: true });
})();
