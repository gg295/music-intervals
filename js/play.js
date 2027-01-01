/* The gig: play screen, streak rewards, the morning-after results. */
(function () {
  'use strict';
  const { INTERVALS, STREAKS, MODE_WORD, noteName } = window.PP;
  const A = window.PPAudio, S = window.PPStore, G = window.PPGame;
  const { $, setPush, burst, drop, popup, kick, center, count, resetCount, toast, go, wait, sound, reduce } = window.FX;
  const pick = (a) => a[Math.random() * a.length | 0];
  const body = document.body;

  const penSize = innerWidth < 800 ? 0.55 : 1;
  const scope = new Curves.Curve($('scope'), { wide: 1.3, k: penSize }), scope2 = new Curves.Curve($('scope2'), { wide: 1.3, k: penSize });
  const keys = Keys.build($('keys'), { hints: true, onKey: (st) => (st ? G.answer(st) : G.play()),
    root: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l6 5V4L8 9z"/><path d="M17.500 8.500a5 5 0 010 7"/></svg><span>Hear it again</span><kbd>Space</kbd>' });
  const key = (st) => keys.all[st];
  $('meter').innerHTML = Array.from({ length: 20 }, (_, i) => `<i class="${STREAKS.some((t) => t.at === 20 - i) ? 'tier' : ''}"></i>`).join('');

  const dotHtml = (g, now) => g.rounds.map((r, i) => { const c = r.answer ? (r.answer === r.st ? 'ok' : 'no') : i === now ? 'now' : ''; return `<li class="${c}" aria-label="Round ${i + 1}${c === 'ok' ? ', right' : c === 'no' ? ', wrong' : ''}"></li>`; }).join('');
  function streakUI(g, bump) {
    $('streak-n').textContent = g.streak; $('streak-x').textContent = '×' + PP.multiplierFor(g.streak);
    [...$('meter').children].forEach((e, i) => e.classList.toggle('lit', 20 - i <= g.streak));
    if (bump) { kick($('streak-n'), 'bump'); kick($('streak-x'), 'bump'); }
    body.dataset.heat = g.streak >= 10 ? 4 : g.streak >= 5 ? 3 : g.streak >= 3 ? 2 : g.streak >= 1 ? 1 : 0;
    const t = STREAKS.find((x) => x.at > g.streak);
    $('next-tier').innerHTML = !t ? '' : g.streak ? `<b>${t.at - g.streak} more</b> for ${t.title}` : '<b>3 in a row</b> wakes the crowd';
  }
  const words = (ask, detail = '') => { $('ask').innerHTML = ask; $('detail').innerHTML = detail; };

  const view = {
    loading(done, total) { $('loader').hidden = false; $('loader-close').hidden = true; $('loader-text').textContent = total > 1 ? `The band is setting up, ${done} of ${total}` : 'Setting up'; },
    failed(msg) { $('loader').hidden = false; $('loader-text').textContent = msg; $('loader-close').hidden = false; },
    begin(g) {
      g.stages = { ...S.get('mastery', {}) };
      $('loader').hidden = true;
      return go('game', () => { resetCount($('score')); streakUI(g); view.reset(g); words('Lights down…'); $('who').textContent = ''; scope.scope(); });
    },
    reset(g) {
      $('dots').innerHTML = dotHtml(g, g.i); keys.reset(); $('keys').classList.remove('done');
      $('compare').hidden = true; $('scope2').hidden = true; scope2.sleep(); $('btn-next').classList.add('gone');
      $('fuse').className = 'fuse'; $('game').classList.remove('split', 'told');
    },
    round(r, g) {
      view.reset(g);
      $('who').innerHTML = `<b>${r.instA.name}${r.instB !== r.instA ? ` ${r.mode === 'chord' ? '+' : 'then'} ${r.instB.name.toLowerCase()}` : ''}</b> ${MODE_WORD[r.mode]}`;
      words('Name that gap.'); scope.scope(); kick($('who'), 'in');
    },
    playing() {},
    note(which, r) {
      const g = G.current(); if (!g) return;
      kick(key(0), 'hit'); kick($('game'), 'thump');
      if (!g.locked && !$('fuse').classList.contains('lit') && (which === 'both' || which === (r.mode === 'down' ? 'low' : 'high'))) $('fuse').classList.add('lit');
    },
    quiet() { key(0).classList.remove('hit'); },
    answer(res, g) {
      const { r, iv, guess } = res, b = key(r.answer), [x, y] = center(b);
      keys.all.forEach((k, i) => { k.disabled = i > 0; }); $('keys').classList.add('done');
      $('dots').innerHTML = dotHtml(g, g.i); kick($('dots').children[g.i], 'hit');
      $('fuse').classList.add('out'); $('game').classList.add('told');
      const notes = res.notes.map(noteName).join(r.mode === 'chord' ? ' + ' : ' → ');
      scope.show(r.st);
      if (res.right) {
        b.classList.add('yes');
        sound.right(g.streak, r.low); burst(x, y - 30, 20 + g.streak * 2, 620 + Math.min(g.streak, 10) * 30);
        popup('+' + res.points, x, y - 70, res.mult > 1 ? 'hot' : '');
        if (res.fast > 25) setTimeout(() => popup('Quick +' + res.fast, x, y - 10, 'fast'), 170);
        words(iv.name + '.', `${res.fast > 38 ? pick(['Before the note even landed.', 'Instant.', 'Did you even think?']) : pick(['The crowd goes off.', 'Dead on.', 'Clean as anything.', 'That’s the one.', 'Yes!'])} ${notes}`);
        streakUI(g, true);
        if (res.tier) celebrate(res.tier);
      } else {
        const off = Math.abs(r.st - r.answer);
        b.classList.add('no'); key(r.st).classList.add('was');
        sound.wrong(); kick($('game'), 'jolt'); $('game').classList.add('split');
        $('scope2').hidden = false; scope2.show(r.answer);
        words(`${PP.withArticle(iv).replace(/^a/, 'A')}.`, `${res.lost >= 3 ? `A run of ${res.lost} ends here. ` : off === 1 ? 'One semitone out. ' : ''}${notes}. Your ${guess.name} is ${off} semitone${off > 1 ? 's' : ''} ${r.answer > r.st ? 'too wide' : 'too narrow'}.`);
        $('compare').hidden = false;
        $('cmp-right').innerHTML = `Hear the ${iv.name}`; $('cmp-wrong').innerHTML = `Hear your ${guess.name}`;
        $('cmp-right').onclick = () => { kick($('scope'), 'pulse'); G.play(); }; $('cmp-wrong').onclick = () => { kick($('scope2'), 'pulse'); G.play(r.answer); };
        streakUI(g);
      }
      count($('score'), g.score);
      setPush($('btn-next'), res.last ? 'How did it go?' : 'Next'); $('btn-next').classList.remove('gone');
    },
    quit: leave, results,
  };

  /* ------------------------- Streak rewards: tape across the stage ------------------------- */
  let slamT = 0;
  function celebrate(t) {
    sound.streak(t.level);
    const el = $('slam'), tape = `<span>${Array(8).fill(t.title).join('<i>✶</i>')}<i>✶</i></span>`;
    el.innerHTML = `${Array.from({ length: Math.min(5, 1 + t.level) }, (_, i) => `<div class="tape t${i}">${tape}</div>`).join('')}<div class="sl"><small>${t.sub}</small><b>${t.title}</b><em>+${t.bonus.toLocaleString()}</em></div>`;
    el.className = 'on l' + t.level; clearTimeout(slamT); slamT = setTimeout(() => { el.className = ''; el.innerHTML = ''; }, 2150);
    drop(50 + t.level * 32); kick(body, 'quake');
  }

  /* ------------------------- Results ------------------------- */
  let last = null;
  function results(g, done) {
    last = g; const n = g.correct;
    const [title, sub] = n === 20 ? ['Perfect show.', 'Twenty for twenty. They will talk about this one.'] : n >= 17 ? ['Brought the house down.', 'Almost nothing got past you.'] : n >= 14 ? ['They want more.', 'A couple of intervals left to tame.']
      : n >= 10 ? ['Solid support act.', 'More than half. Headline slot is next.'] : n >= 5 ? ['Good soundcheck.', 'Every ear starts here.'] : ['Tough crowd.', 'Hear the ones you missed below, then go again.'];
    go('results', () => {
      body.dataset.heat = 0;
      $('res-title').textContent = title; $('res-sub').textContent = sub;
      ['res-correct', 'res-points', 'res-streak'].forEach((id) => resetCount($(id)));
      const gap = done.prevBest ? done.prevBest.points - g.score : 0;
      $('res-best').textContent = done.isBest ? (done.prevBest ? 'points, a new record!' : 'points, your first record') : gap > 0 ? `points, ${gap.toLocaleString()} off your best` : 'points';
      xpPanel(done); setlist(g); inked(g);
    }).then(() => {
      $('res-title').focus({ preventScroll: true });
      count($('res-correct'), n, 1100); count($('res-points'), g.score, 1500); count($('res-streak'), g.bestStreak, 900);
      sound.finish(n >= 10); for (let i = 0; i < 12; i++) setTimeout(sound.tick, 80 * i);
      if (n >= 14 || done.isBest) setTimeout(() => drop(n === 20 ? 260 : 120), 400);
      fillXp(done);
    });
  }
  function xpPanel({ gained, daily, before, after, firstToday }) {
    const d = S.dayStreak();
    $('xp').innerHTML = `<h3>+${gained} XP${daily ? ', doubled' : ''}</h3><div class="lv"><b id="lv-n">${before.level}</b><div><span id="lv-t">${before.title}</span><div class="xpbar"><i style="width:${before.into / before.need * 100}%"></i></div><small>${after.need - after.into} XP to level ${after.level + 1}</small></div></div>
      <div class="week">${d.week.map((x) => `<span class="${x.on ? 'on' : ''}${x.today ? ' today' : ''}">${x.label}</span>`).join('')}</div><p>${firstToday ? `Tonight’s ticket is punched. ${d.n} night${d.n > 1 ? 's' : ''} running.` : `${d.n} night${d.n > 1 ? 's' : ''} running.`}</p>`;
  }
  async function fillXp({ before, after }) {
    const bar = $('xp').querySelector('.xpbar i'); await wait(500);
    for (let l = before.level; l < after.level; l++) {
      bar.style.width = '100%'; await wait(700);
      if (!bar.isConnected || FX.screen() !== 'results') return;
      bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = '';
      $('lv-n').textContent = l + 1; $('lv-t').textContent = PP.LEVELS[Math.min(l + 1, PP.LEVELS.length) - 1];
      kick($('lv-n'), 'bump'); sound.level(); const [x, y] = center($('lv-n')); burst(x, y, 30, 560);
    }
    bar.style.width = after.into / after.need * 100 + '%';
  }
  function setlist(g) {
    $('setlist').innerHTML = g.rounds.map((r, i) => { const ok = r.answer === r.st; return `<li class="${ok ? 'ok' : 'no'}"><button data-i="${i}" aria-label="Hear round ${i + 1}, ${PP.interval(r.st).name}">${PP.interval(r.st).name}</button>${ok ? '' : `<button data-i="${i}" data-you class="you" aria-label="Hear your answer, ${PP.interval(r.answer).name}">${PP.interval(r.answer).name}</button>`}</li>`; }).join('');
    $('setlist').querySelectorAll('button').forEach((b) => { b.onclick = () => { const r = g.rounds[b.dataset.i]; kick(b, 'bump'); G.sound(r, 'you' in b.dataset ? r.answer : r.st); }; });
  }
  function inked(g) {
    const up = INTERVALS.filter((iv) => S.stageOf(iv.st) > (g.stages[iv.st] || 0));
    const near = INTERVALS.filter((iv) => S.stageOf(iv.st) < 4 && !up.includes(iv)).map((iv) => ({ iv, t: S.nextStage(iv.st).replace('level up', 'add ink') })).sort((a, b) => (parseInt(a.t, 10) || 99) - (parseInt(b.t, 10) || 99))[0];
    $('inked').innerHTML = `<h3>${up.length ? `Fresh ink on ${up.length} poster${up.length > 1 ? 's' : ''}` : 'No fresh ink this time'}</h3>${near ? `<p>Next up, <b>${near.iv.name}</b>: ${near.t[0].toLowerCase() + near.t.slice(1)}.</p>` : ''}<div class="posters mini">${up.map((iv) => `<div class="po">${PPHome.poster(iv.st, S.stageOf(iv.st))}</div>`).join('')}</div>`;
  }

  /* ------------------------- Wiring ------------------------- */
  function home() { G.stop(); body.dataset.heat = 0; $('slam').className = ''; go('home', PPHome.refresh).then(PPHome.measure); }
  function leave() { if (G.current()) G.current().leaving = true; home(); }
  G.init(view);
  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => G.start(b.dataset.start)));
  $('btn-again').onclick = () => G.start(last && last.kind !== 'daily' ? last.kind : 'classic');
  $('btn-home').onclick = home; $('btn-quit').onclick = leave; $('btn-next').onclick = () => G.next();
  $('loader-close').onclick = () => { $('loader').hidden = true; if (FX.screen() === 'game') home(); };
  let statsFrom = 'home';
  document.querySelectorAll('[data-stats]').forEach((b) => b.addEventListener('click', () => { statsFrom = FX.screen(); A.stopAll(); go('stats', PPStatsView.render); }));
  $('btn-stats-back').onclick = () => go(statsFrom);
  $('btn-copy').onclick = async () => {
    const g = last, text = `Pitch Pulse ${g.correct}/20, ${g.score.toLocaleString()} points\n${g.rounds.map((r, i) => (r.answer === r.st ? '🟩' : '🟥') + (i === 9 ? '\n' : '')).join('')}`;
    try { await navigator.clipboard.writeText(text); toast('Copied. Go brag.'); } catch (e) {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); toast(ok ? 'Copied. Go brag.' : 'Your browser blocked copying.');
    }
  };
  document.addEventListener('pointerdown', (e) => { const b = e.target.closest('.push'); if (b && !b.disabled && !b.classList.contains('key') && A.running()) sound.press(); }, { passive: true });
})();
