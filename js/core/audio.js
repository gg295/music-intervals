/* Audio engine: a small multi-sample player built on the Web Audio API.
   Sample banks are plain <script> files (base64 MP3) so the app also works
   when index.html is opened straight from disk (file://). */
(function () {
  'use strict';

  let ctx = null;
  let master, dry, wet, sfxBus, analyser;
  let sfxOn = true;
  const banks = {};       // id -> [{ midi, pitch, buffer }]
  const loading = {};     // id -> Promise

  // Samples whose measured tuning was far off are skipped (neighbours cover them).
  const MAX_DETUNE_CENTS = 30;

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    comp.attack.value = 0.005;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(comp);

    dry = ctx.createGain();
    dry.gain.value = 1;
    dry.connect(master);

    const conv = ctx.createConvolver();
    conv.buffer = makeImpulse(2.2, 2.6);
    wet = ctx.createGain();
    wet.gain.value = 0.22;
    wet.connect(conv);
    conv.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.35;
    sfxBus.connect(master);

    analyser = ctx.createAnalyser();   // drives the live waveform drawings
    analyser.fftSize = 2048;
    dry.connect(analyser);
    return ctx;
  }

  // Synthetic stereo room impulse (noise with exponential decay).
  function makeImpulse(seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  function resume() {
    ensureContext();
    if (ctx.state === 'suspended') return ctx.resume();
    return Promise.resolve();
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }

  function b64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function decode(arrayBuffer) {
    // Safari still needs the callback form.
    return new Promise((resolve, reject) => {
      const p = ctx.decodeAudioData(arrayBuffer, resolve, reject);
      if (p && p.catch) p.catch(reject);
    });
  }

  function loadInstrument(id) {
    if (banks[id]) return Promise.resolve();
    if (loading[id]) return loading[id];
    ensureContext();
    loading[id] = (async () => {
      if (!window.SAMPLE_BANKS || !window.SAMPLE_BANKS[id]) {
        await loadScript('samples/' + id + '.js');
      }
      const raw = window.SAMPLE_BANKS[id];
      const entries = Object.keys(raw).map(Number).sort((a, b) => a - b);
      const out = [];
      await Promise.all(entries.map(async (midi) => {
        const { d, c } = raw[midi];
        if (id !== 'piano' && Math.abs(c) > MAX_DETUNE_CENTS) return;
        const buffer = await decode(b64ToArrayBuffer(d));
        out.push({ midi, pitch: midi + c / 100, buffer });
      }));
      out.sort((a, b) => a.midi - b.midi);
      banks[id] = out;
      delete window.SAMPLE_BANKS[id]; // free the base64 text
    })();
    loading[id].catch(() => { delete loading[id]; });
    return loading[id];
  }

  function nearest(bank, midi) {
    let best = bank[0];
    for (const s of bank) {
      const d = Math.abs(s.midi - midi), bd = Math.abs(best.midi - midi);
      // prefer shifting a sample down over shifting it up (sounds more natural)
      if (d < bd || (d === bd && s.midi > best.midi)) best = s;
    }
    return best;
  }

  const active = new Set();

  function stopAll() {
    const now = ctx ? ctx.currentTime : 0;
    for (const v of active) {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setTargetAtTime(0, now, 0.03);
        v.src.stop(now + 0.2);
      } catch (e) { /* already stopped */ }
    }
    active.clear();
  }

  // Play one note. `len` is how long it is held before releasing.
  function playNote(instId, midi, when, len, velocity = 0.9) {
    const bank = banks[instId];
    if (!bank || !bank.length) return;
    const s = nearest(bank, midi);
    const src = ctx.createBufferSource();
    src.buffer = s.buffer;
    src.playbackRate.value = Math.pow(2, (midi - s.pitch) / 12);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(velocity, when + 0.012);
    g.gain.setValueAtTime(velocity, when + len);
    g.gain.setTargetAtTime(0, when + len, 0.12);

    src.connect(g);
    g.connect(dry);
    g.connect(wet);
    src.start(when);
    src.stop(when + len + 1.0);
    const v = { src, gain: g };
    active.add(v);
    src.onended = () => active.delete(v);
  }

  const GAP = 1.0; // seconds between the two notes

  // Play an interval. `first` and `second` are { inst, midi };
  // each note can come from a different instrument. Returns its length in seconds.
  function playInterval(first, second, together) {
    stopAll();
    const sus = (n) => PP.instrument(n.inst).sustain;
    const t = ctx.currentTime + 0.06;
    if (together) {
      playNote(first.inst, first.midi, t, 2.0, 0.75);
      playNote(second.inst, second.midi, t, 2.0, 0.75);
      return 2.2;
    }
    playNote(first.inst, first.midi, t, sus(first) ? GAP - 0.05 : GAP + 0.15);
    playNote(second.inst, second.midi, t + GAP, sus(second) ? 1.3 : 1.8);
    return GAP + 1.6;
  }

  // One piano note for the playful bits of the page. Until the piano has
  // loaded, a soft synthesised pluck stands in, so a touch always sounds.
  function touchNote(midi, delay = 0, len = 0.7) {
    ensureContext();
    const t = ctx.currentTime + 0.01 + delay;
    if (banks.piano) return playNote('piano', midi, t, len, 0.8);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.4, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); g.connect(dry); g.connect(wet);
    o.start(t); o.stop(t + 1);
  }

  /* ---------- Building blocks for reward sounds (synthesised) ---------- */
  function blip(freq, delay, dur, { type = 'sine', vol = 0.5, to = 0 } = {}) {
    if (!ctx || !sfxOn) return;
    const t = ctx.currentTime + 0.02 + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  let noiseBuf = null;
  function noise(delay, dur, { vol = 0.4, freq = 3000, q = 0.7, type = 'bandpass' } = {}) {
    if (!ctx || !sfxOn) return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + 0.02 + delay;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxBus);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  window.PPAudio = {
    GAP, resume, loadInstrument, loadScript, playInterval, touchNote, stopAll, blip, noise,
    isLoaded: (id) => !!banks[id],
    analyser: () => analyser,
    running: () => !!ctx && ctx.state === 'running',
    get sfxOn() { return sfxOn; },
    set sfxOn(v) { sfxOn = v; },
  };
})();
