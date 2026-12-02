/* Status Window - sound. Everything is synthesized with Web Audio (no audio files).
   Browsers only allow audio after a user gesture, so music starts on the first click/tap. */
(function () {
  'use strict';
  const SW = window.SW, ST = SW.store;
  const A = (SW.audio = {});

  let ctx = null;
  let musicStarted = false;
  let musicGain = null;
  A.sfxOn = true;
  A.musicOn = true;

  function getCtx() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function tone(freq, dur, type, vol, when, endFreq) {
    if (!A.sfxOn) return;
    try {
      const c = getCtx();
      if (!c) return;
      const t0 = c.currentTime + (when || 0);
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.09, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (e) { /* audio is optional */ }
  }

  A.click = () => tone(880, 0.05, 'sine', 0.065, 0, 620);
  A.complete = () => { tone(660, 0.14, 'sine', 0.095, 0); tone(990, 0.22, 'sine', 0.085, 0.09); };
  A.point = () => tone(740, 0.07, 'sine', 0.07, 0, 980);
  A.boss = () => { tone(220, 0.12, 'sawtooth', 0.09, 0, 330); tone(165, 0.1, 'square', 0.06, 0.06); };
  A.theme = () => tone(440, 0.4, 'sine', 0.08, 0, 880);
  A.tap = () => tone(392, 0.22, 'sine', 0.08, 0, 523);
  A.dayComplete = () => { tone(659, 0.18, 'sine', 0.09, 0); tone(880, 0.22, 'sine', 0.08, 0.1); };
  A.rankUp = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.11, i * 0.11));
  A.glitch = () => { for (let i = 0; i < 4; i++) tone(260 - i * 30, 0.09, 'sawtooth', 0.065, i * 0.06, 70); };
  A.penalty = () => { tone(140, 0.35, 'square', 0.075, 0, 90); tone(140, 0.35, 'square', 0.075, 0.42, 90); };

  /* ---- ambient music: a soft evolving drone. Swap startMusic() for a real <audio> track later. ---- */
  function startMusic() {
    if (musicStarted) return;
    musicStarted = true;
    try {
      const c = getCtx();
      if (!c) return;
      musicGain = c.createGain();
      musicGain.gain.value = 0.0001;
      musicGain.gain.exponentialRampToValueAtTime(0.045, c.currentTime + 3);
      musicGain.connect(c.destination);

      const d1 = c.createOscillator(), d2 = c.createOscillator();
      d1.type = 'sine'; d2.type = 'sine';
      d1.frequency.value = 110; d2.frequency.value = 110.6;
      const drone = c.createGain(); drone.gain.value = 0.55;
      d1.connect(drone); d2.connect(drone); drone.connect(musicGain);

      const pad = c.createOscillator();
      pad.type = 'triangle'; pad.frequency.value = 330;
      const padGain = c.createGain(); padGain.gain.value = 0.22;
      pad.connect(padGain); padGain.connect(musicGain);

      const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.08;
      const lfoGain = c.createGain(); lfoGain.gain.value = 0.16;
      lfo.connect(lfoGain); lfoGain.connect(padGain.gain);

      const shimmer = c.createOscillator(); shimmer.type = 'sine'; shimmer.frequency.value = 660;
      const filt = c.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 1200;
      const shGain = c.createGain(); shGain.gain.value = 0.05;
      shimmer.connect(filt); filt.connect(shGain); shGain.connect(musicGain);

      [d1, d2, pad, lfo, shimmer].forEach((o) => o.start());
    } catch (e) { /* music is optional */ }
  }

  A.initPrefs = () => {
    const s = ST.getPref('sfxOn');
    const m = ST.getPref('bgMusic');
    A.sfxOn = s === null ? true : s === '1';
    A.musicOn = m === null ? true : m === '1';
  };

  /* called on every click: the first one satisfies the browser's autoplay rule */
  A.firstGesture = () => { if (A.musicOn && !musicStarted) startMusic(); };

  A.setMusic = (on) => {
    A.musicOn = !!on;
    ST.setPref('bgMusic', on ? '1' : '0');
    if (on) {
      startMusic();
      if (musicGain && ctx) musicGain.gain.setTargetAtTime(0.045, ctx.currentTime, 0.8);
    } else if (musicGain && ctx) {
      musicGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.5);
    }
  };

  A.setSfx = (on) => {
    A.sfxOn = !!on;
    ST.setPref('sfxOn', on ? '1' : '0');
  };
})();
