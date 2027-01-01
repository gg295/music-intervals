/* Instrument drawings. They inherit --ink from the page. */
(function () {
  'use strict';
  const p = (d, f = 'none', w = 4) => `<path d="${d}" fill="${f}" stroke="var(--ink)" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const o = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="var(--ink)" stroke-width="4"/>`;
  const svg = (inner) => `<svg viewBox="0 0 120 120" aria-hidden="true">${inner}</svg>`;

  const guitar = (body, hole, extra) => svg(`<g transform="rotate(38 60 60)">
    ${p('M54 8H66V58H54Z', '#8a5a3c')}${p('M50-8H70L67 10H53Z', '#5b3a26')}
    ${p('M60 48C74 44 84 54 79 66C76 73 92 78 90 96C88 114 72 120 60 120C48 120 32 114 30 96C28 78 44 73 41 66C36 54 46 44 60 48Z', body)}
    ${o(60, 78, 11, hole)}${p('M48 102H72', 'none', 6)}${p('M57 0V100M63 0V100', 'none', 1.5)}${extra}</g>`);

  const fiddle = (body, scale, { pin = false, bow = true, sloped = false } = {}) => svg(`<g transform="rotate(${pin ? 8 : 32} 60 62) translate(60 66) scale(${scale}) translate(-60 -66)">
    ${pin ? p('M60 112V128', 'none', 5) : ''}
    ${p('M55-2H65V52H55Z', '#3b2a20')}${p('M60-16C70-18 72-4 62-2H54C50-10 54-16 60-16Z', '#8a4b2a')}
    ${p(sloped
      ? 'M60 34C70 36 80 46 82 56C84 64 74 66 76 74C78 80 92 84 90 98C88 112 72 114 60 114C48 114 32 112 30 98C28 84 42 80 44 74C46 66 36 64 38 56C40 46 50 36 60 34Z'
      : 'M60 42C76 38 88 46 84 58C82 64 74 64 74 72C74 80 90 80 90 96C90 112 74 114 60 114C46 114 30 112 30 96C30 80 46 80 46 72C46 64 38 64 36 58C32 46 44 38 60 42Z', body)}
    ${p('M45 78q-5 8 0 14M75 78q5 8 0 14', 'none', 3.5)}${p('M50 84H70', 'none', 5)}${p('M58 0V104M62 0V104', 'none', 1.5)}</g>
    ${bow ? p('M14 100L104 32', 'none', 9) + '<path d="M14 100L104 32" stroke="#fff" stroke-width="3"/>' + p('M10 103l9-7', 'none', 11) : ''}`);

  window.ICONS = {
    piano: svg(`${p('M10 34H110V96H10Z', '#3b3550')}${p('M10 34C10 18 30 14 60 14S110 18 110 34Z', '#ff6f61')}${p('M18 48H102V96H18Z', '#fff')}
      ${p('M32 48V96M46 48V96M60 48V96M74 48V96M88 48V96', 'none', 3)}${[26, 40, 68, 82].map((x) => `<rect x="${x + 1}" y="46" width="10" height="28" rx="2" fill="var(--ink)"/>`).join('')}`),
    'guitar-acoustic': guitar('#ff9f43', '#3b2a20', ''),
    'guitar-nylon': guitar('#ffe09a', '#3b2a20', '<circle cx="60" cy="78" r="15.5" fill="none" stroke="#ff6f61" stroke-width="3" stroke-dasharray="4 3"/>'),
    violin: fiddle('#ff7a45', 0.8),
    viola: fiddle('#c9673a', 0.92),
    cello: fiddle('#ffb13d', 0.9, { pin: true }),
    contrabass: fiddle('#a8643c', 0.95, { pin: true, bow: false, sloped: true }),
    'french-horn': svg(`<g fill="none" stroke-linecap="round"><path d="M56 30A30 30 0 1 0 84 62" stroke="var(--ink)" stroke-width="17"/><path d="M56 30A30 30 0 1 0 84 62" stroke="#ffc72e" stroke-width="9"/>
      <circle cx="54" cy="60" r="15" stroke="var(--ink)" stroke-width="14"/><circle cx="54" cy="60" r="15" stroke="#ffc72e" stroke-width="6"/>
      <path d="M56 30C74 30 78 16 92 12" stroke="var(--ink)" stroke-width="14"/><path d="M56 30C74 30 78 16 92 12" stroke="#ffc72e" stroke-width="6"/></g>
      ${p('M70 62C78 74 76 82 62 102C84 112 106 102 110 74C98 76 92 72 90 62Z', '#ffc72e')}${p('M62 102C74 90 96 78 110 74', 'none', 4)}${p('M96 6l6 12', 'none', 7)}`),
    voice: svg(`${p('M8 58C24 30 44 22 60 34C76 22 96 30 112 58C98 92 78 104 60 104C42 104 22 92 8 58Z', '#ff6f61')}${p('M22 58C40 48 50 50 60 53C70 50 80 48 98 58C88 80 74 88 60 88C46 88 32 80 22 58Z', '#5a1620')}
      ${p('M34 53L40 64H80L86 53C74 50 68 51 60 53C52 51 46 50 34 53Z', '#fff', 3)}${p('M40 80C48 68 72 68 80 80C74 86 68 88 60 88C52 88 46 86 40 80Z', '#ff9fd0', 3)}`),
    'synth-80s': svg(`${p('M8 30H112V94H8Z', '#9a7bff')}${p('M14 62H106V94H14Z', '#fff')}${p('M27 62V94M40 62V94M53 62V94M66 62V94M79 62V94M92 62V94', 'none', 3)}
      ${[22, 35, 61, 74, 87].map((x) => `<rect x="${x}" y="62" width="9" height="18" fill="var(--ink)"/>`).join('')}${o(24, 46, 7, '#ffc72e')}${o(44, 46, 7, '#3fdba4')}${p('M62 38H104V54H62Z', '#3b3550', 3)}${p('M66 46q4-9 8 0t8 0t8 0t8 0', 'none', 0)}<path d="M66 46q4-9 8 0t8 0t8 0t8 0" fill="none" stroke="#ff9fd0" stroke-width="3"/>`),
  };
})();
