/* Static data: intervals, instruments, playing styles, streak rewards, levels. */
(function () {
  'use strict';

  // ratio: the simple frequency ratio of the two notes.
  // hook: a well-known tune whose jump is this interval, going up.
  const INTERVALS = [
    { st: 1,  short: 'm2', name: 'Minor 2nd',   key: '1', ratio: [16, 15], hook: 'The Jaws theme' },
    { st: 2,  short: 'M2', name: 'Major 2nd',   key: '2', ratio: [9, 8],   hook: 'Happy Birthday' },
    { st: 3,  short: 'm3', name: 'Minor 3rd',   key: '3', ratio: [6, 5],   hook: 'Smoke on the Water' },
    { st: 4,  short: 'M3', name: 'Major 3rd',   key: '4', ratio: [5, 4],   hook: 'When the Saints' },
    { st: 5,  short: 'P4', name: 'Perfect 4th', key: '5', ratio: [4, 3],   hook: 'Here Comes the Bride' },
    { st: 6,  short: 'TT', name: 'Tritone',     key: '6', ratio: [7, 5],   hook: 'Maria (West Side Story)' },
    { st: 7,  short: 'P5', name: 'Perfect 5th', key: '7', ratio: [3, 2],   hook: 'Twinkle, Twinkle' },
    { st: 8,  short: 'm6', name: 'Minor 6th',   key: '8', ratio: [8, 5],   hook: 'The Entertainer' },
    { st: 9,  short: 'M6', name: 'Major 6th',   key: '9', ratio: [5, 3],   hook: 'My Bonnie' },
    { st: 10, short: 'm7', name: 'Minor 7th',   key: '0', ratio: [9, 5],   hook: 'Somewhere (West Side Story)' },
    { st: 11, short: 'M7', name: 'Major 7th',   key: '-', ratio: [15, 8],  hook: 'Take On Me (chorus)' },
    { st: 12, short: 'P8', name: 'Octave',      key: '=', ratio: [2, 1],   hook: 'Over the Rainbow' },
  ];

  // Ranges are MIDI note numbers (A0 = 21, middle C = 60, C8 = 108), kept
  // inside each instrument's real playable range and the 88-key piano.
  const INSTRUMENTS = [
    { id: 'piano',           name: 'Piano',           lo: 21, hi: 108, sustain: false },
    { id: 'guitar-acoustic', name: 'Acoustic guitar', lo: 40, hi: 76,  sustain: false },
    { id: 'guitar-nylon',    name: 'Nylon guitar',    lo: 40, hi: 83,  sustain: false },
    { id: 'violin',          name: 'Violin',          lo: 55, hi: 100, sustain: true },
    { id: 'viola',           name: 'Viola',           lo: 48, hi: 88,  sustain: true },
    { id: 'cello',           name: 'Cello',           lo: 36, hi: 76,  sustain: true },
    { id: 'contrabass',      name: 'Double bass',     lo: 28, hi: 62,  sustain: true },
    { id: 'french-horn',     name: 'French horn',     lo: 35, hi: 77,  sustain: true },
    { id: 'voice',           name: 'Singing voice',   lo: 40, hi: 64,  sustain: true },
    { id: 'synth-80s',       name: '80s synth',       lo: 36, hi: 96,  sustain: true },
  ];

  const MODES = [
    { id: 'up',     name: 'Ascending',  hint: 'Low note, then high' },
    { id: 'down',   name: 'Descending', hint: 'High note, then low' },
    { id: 'updown', name: 'Up & down',  hint: 'A mix of both, never together' },
    { id: 'chord',  name: 'Together',   hint: 'Both notes at once' },
    { id: 'random', name: 'Any',        hint: 'All three, shuffled' },
  ];
  const MODE_WORD = { up: 'ascending', down: 'descending', chord: 'together' };

  const STREAKS = [
    { at: 3,  title: 'Tuned In',           sub: '3 in a row',  bonus: 150,  level: 1 },
    { at: 5,  title: 'Perfect Pitch',      sub: '5 in a row',  bonus: 300,  level: 2 },
    { at: 7,  title: 'Harmonic Overdrive', sub: '7 in a row',  bonus: 500,  level: 3 },
    { at: 10, title: 'Golden Ear',         sub: '10 in a row', bonus: 800,  level: 4 },
    { at: 15, title: 'Maestro Mode',       sub: '15 in a row', bonus: 1200, level: 5 },
    { at: 20, title: 'Flawless Symphony',  sub: '20 out of 20', bonus: 2000, level: 6 },
  ];
  const multiplierFor = (s) => (s >= 10 ? 4 : s >= 5 ? 3 : s >= 3 ? 2 : 1);

  const LEVELS = ['Tin Ear', 'Hummer', 'Shower Singer', 'Busker', 'Bandmate', 'Session Player', 'Tunesmith',
    'Arranger', 'Concertmaster', 'Conductor', 'Virtuoso', 'Golden Ear'];

  const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const noteName = (midi) => NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);

  // Range shared by a set of instruments, and whether it fits an octave.
  function sharedRange(ids) {
    const list = INSTRUMENTS.filter((i) => ids.includes(i.id));
    const lo = Math.max(...list.map((i) => i.lo));
    const hi = Math.min(...list.map((i) => i.hi));
    return { lo, hi, ok: hi - lo >= 12 };
  }

  window.PP = {
    INTERVALS, INSTRUMENTS, MODES, MODE_WORD, STREAKS, LEVELS, ROUNDS: 20,
    multiplierFor, noteName, sharedRange,
    withArticle: (iv) => (iv.st === 12 ? 'an ' : 'a ') + iv.name,
    interval: (st) => INTERVALS[st - 1],
    instrument: (id) => INSTRUMENTS.find((i) => i.id === id),
  };
})();
