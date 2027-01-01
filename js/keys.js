/* One octave of 3D piano keys. The first key is the low note; every other key
   is named after its distance from it. Used on the home page and as the answer board. */
(function () {
  'use strict';
  const { INTERVALS } = window.PP;
  // Which white-key gap each black key sits over (root, M2, M3, P4, P5, M6, M7, P8).
  const BLACK = { 1: 1, 3: 2, 6: 4, 8: 5, 10: 6 };

  function build(host, { root, onKey, hints }) {
    const make = (st) => {
      const iv = st ? PP.interval(st) : null, b = document.createElement('button');
      b.className = 'push key ' + (BLACK[st] ? 'bk' : 'wh') + (st ? '' : ' root');
      if (BLACK[st]) b.style.left = `calc(${BLACK[st]} * 12.5%)`;
      b.dataset.st = st;
      b.innerHTML = st ? `<b>${iv.short}</b><span>${iv.name}</span>${hints ? `<kbd>${iv.key}</kbd>` : ''}` : root;
      b.setAttribute('aria-label', st ? iv.name : b.textContent);
      FX.dressPush(b);
      b.onclick = () => onKey(st);
      host.appendChild(b);
      return b;
    };
    const order = [0, ...INTERVALS.map((i) => i.st)];
    const all = order.map(make);                       // all[st] is that key
    return { all, reset() { all.forEach((b) => { b.disabled = false; b.classList.remove('yes', 'no', 'was', 'hit'); }); } };
  }
  window.Keys = { build };
})();
