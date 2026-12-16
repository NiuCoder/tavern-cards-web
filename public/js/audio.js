/**
 * Tavern Cards: Procedural Dynamic Web Audio Engine
 * Pure Web Audio API (synthesized music and effects, local Mandarin character voices).
 * Persists user audio preferences exclusively to localStorage['hs_tavern_audio_v1'].
 */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'hs_tavern_audio_v1';
  var MOODS = ['calm', 'battle', 'boss', 'danger'];
  var DEFAULTS = {
    bgmVol: 0.35,
    sfxVol: 0.75,
    voiceVol: 0.8,
    hearth: true,
    muted: false
  };

  function clamp01(val, fallback) {
    var num = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(num)) return fallback;
    if (num < 0) return 0;
    if (num > 1) return 1;
    return num;
  }

  function toBool(val, fallback) {
    if (typeof val === 'boolean') return val;
    if (val === undefined || val === null) return fallback;
    if (val === 'false' || val === '0') return false;
    return Boolean(val);
  }

  function getStorage() {
    try {
      return root && root.localStorage ? root.localStorage : null;
    } catch (_) {
      return null;
    }
  }

  function readSettings() {
    var ls = getStorage();
    if (!ls || typeof ls.getItem !== 'function') {
      return { ...DEFAULTS };
    }
    try {
      var raw = ls.getItem(STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULTS };
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ...DEFAULTS };
      }
      return {
        bgmVol: clamp01(parsed.bgmVol, DEFAULTS.bgmVol),
        sfxVol: clamp01(parsed.sfxVol, DEFAULTS.sfxVol),
        voiceVol: clamp01(parsed.voiceVol, DEFAULTS.voiceVol),
        hearth: toBool(parsed.hearth, DEFAULTS.hearth),
        muted: toBool(parsed.muted, DEFAULTS.muted)
      };
    } catch (_) {
      return { ...DEFAULTS };
    }
  }

  function writeSettings(s) {
    var ls = getStorage();
    if (!ls || typeof ls.setItem !== 'function') return false;
    try {
      ls.setItem(STORAGE_KEY, JSON.stringify({
        bgmVol: s.bgmVol,
        sfxVol: s.sfxVol,
        voiceVol: s.voiceVol,
        hearth: s.hearth,
        muted: s.muted
      }));
      return true;
    } catch (_) {
      return false;
    }
  }

  var settings = readSettings();
  var currentMood = 'calm';
  var unlocked = false;
  var bgmFadedIn = false;
  var lastHoverMs = 0;

  // Web Audio graph nodes (null in Node VM / headless environments)
  var ac = null;
  var masterGain = null;
  var compressor = null;
  var dryGain = null;
  var wetGain = null;
  var convolver = null;
  var bgmGain = null;
  var sfxGain = null;
  var dialogueGain = null;
  var hearthGain = null;
  var luteBus = null;
  var padBus = null;
  var drumBus = null;
  var cachedNoiseBuffer = null;
  var cachedPinkBuffer = null;

  function getAudioCtor() {
    if (!root) return null;
    return root.AudioContext || root.webkitAudioContext || null;
  }

  function isDocHidden() {
    return !!(root && root.document && root.document.hidden === true);
  }

  function setParamSmooth(param, target, durationSec) {
    if (!ac || !param) return;
    var now = ac.currentTime;
    var safeTarget = Number.isFinite(target) ? Math.max(0, target) : 0;
    var dur = Math.max(0.01, durationSec || 0.04);
    try {
      if (typeof param.cancelScheduledValues === 'function') {
        param.cancelScheduledValues(now);
      }
      if (typeof param.setValueAtTime === 'function') {
        param.setValueAtTime(param.value, now);
      }
      if (typeof param.linearRampToValueAtTime === 'function') {
        param.linearRampToValueAtTime(safeTarget, now + dur);
      } else if (typeof param.setTargetAtTime === 'function') {
        param.setTargetAtTime(safeTarget, now, dur / 3);
      } else {
        param.value = safeTarget;
      }
    } catch (_) {
      param.value = safeTarget;
    }
  }

  function setParamTarget(param, target, timeConstant) {
    if (!ac || !param) return;
    var now = ac.currentTime;
    var safeTarget = Number.isFinite(target) ? Math.max(0, target) : 0;
    try {
      if (typeof param.cancelScheduledValues === 'function') {
        param.cancelScheduledValues(now);
      }
      if (typeof param.setTargetAtTime === 'function') {
        param.setTargetAtTime(safeTarget, now, Math.max(0.005, timeConstant || 0.025));
      } else {
        param.value = safeTarget;
      }
    } catch (_) {
      param.value = safeTarget;
    }
  }

  function buildWoodenImpulse(ctx, seconds) {
    var rate = ctx.sampleRate || 44100;
    var length = Math.max(1, Math.floor(rate * seconds));
    var impulse = ctx.createBuffer(2, length, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = impulse.getChannelData(ch);
      var lp = 0;
      var seed = (ch + 1) * 1337;
      for (var i = 0; i < length; i++) {
        seed = (seed * 16807) % 2147483647;
        var white = ((seed - 1) / 1073741823.5) - 1;
        var t = i / length;
        var decay = Math.pow(1 - t, 2.75);
        // Early warm wooden reflections in first 45ms
        var early = i < rate * 0.045 ? (1 + 0.35 * Math.sin(i * 0.08 + ch)) : 1;
        lp = lp * 0.68 + white * 0.32;
        data[i] = lp * decay * early * 0.45;
      }
    }
    return impulse;
  }

  function getWhiteNoiseBuffer(ctx) {
    if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
      return cachedNoiseBuffer;
    }
    var rate = ctx.sampleRate || 44100;
    var len = Math.floor(rate * 1.5);
    var buf = ctx.createBuffer(1, len, rate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    cachedNoiseBuffer = buf;
    return buf;
  }

  function getPinkNoiseBuffer(ctx) {
    if (cachedPinkBuffer && cachedPinkBuffer.sampleRate === ctx.sampleRate) {
      return cachedPinkBuffer;
    }
    var rate = ctx.sampleRate || 44100;
    var len = Math.floor(rate * 3.0);
    var buf = ctx.createBuffer(1, len, rate);
    var data = buf.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
    cachedPinkBuffer = buf;
    return buf;
  }

  function initGraph() {
    if (ac) return ac;
    var AudioCtx = getAudioCtor();
    if (!AudioCtx) return null;
    try {
      ac = new AudioCtx();
    } catch (_) {
      ac = null;
      return null;
    }

    masterGain = ac.createGain();
    masterGain.gain.value = settings.muted ? 0 : 1;

    compressor = ac.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.18;

    dryGain = ac.createGain();
    dryGain.gain.value = 0.84;

    wetGain = ac.createGain();
    wetGain.gain.value = 0.16;

    convolver = ac.createConvolver();
    convolver.buffer = buildWoodenImpulse(ac, 0.9);

    bgmGain = ac.createGain();
    bgmGain.gain.value = 0;

    sfxGain = ac.createGain();
    sfxGain.gain.value = settings.sfxVol;

    dialogueGain = ac.createGain();
    dialogueGain.gain.value = settings.voiceVol;
    dialogueGain.connect(masterGain);

    hearthGain = ac.createGain();
    hearthGain.gain.value = 0;

    luteBus = ac.createGain();
    padBus = ac.createGain();
    drumBus = ac.createGain();

    var initCfg = MOOD_CONFIGS[currentMood] || MOOD_CONFIGS.calm;
    luteBus.gain.value = initCfg.luteLevel;
    padBus.gain.value = initCfg.padLevel;
    drumBus.gain.value = initCfg.drumLevel;

    luteBus.connect(bgmGain);
    padBus.connect(bgmGain);
    drumBus.connect(bgmGain);

    bgmGain.connect(masterGain);
    sfxGain.connect(masterGain);
    hearthGain.connect(masterGain);

    masterGain.connect(compressor);
    compressor.connect(dryGain);
    dryGain.connect(ac.destination);

    compressor.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(ac.destination);

    return ac;
  }

  // =========================================================================
  // Adaptive BGMPlayer (80ms Lookahead Scheduler, 4 Tracks, 4 Moods)
  // =========================================================================
  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // D Dorian tavern harmonic & melodic patterns
  var MOOD_CONFIGS = {
    calm: {
      bpm: 92,
      stepsPerBar: 8,
      luteLevel: 0.95,
      padLevel: 0.72,
      drumLevel: 0.0,
      // 32 eighth-note steps (4 bars of 4/4)
      luteNotes: [
        62, 69, 65, 69, 72, 69, 65, 64,
        60, 67, 64, 67, 71, 67, 64, 62,
        55, 62, 59, 62, 67, 62, 59, 57,
        57, 64, 60, 64, 69, 64, 60, null
      ],
      padChords: [
        [50, 57, 65], // Dm
        [48, 55, 64], // C
        [43, 50, 59], // G
        [45, 52, 60]  // Am
      ],
      drumPattern: []
    },
    battle: {
      bpm: 108,
      stepsPerBar: 6, // 3/4 tavern dance
      luteLevel: 1.0,
      padLevel: 0.65,
      drumLevel: 0.78,
      luteNotes: [
        62, 65, 69, 74, 72, 69,
        65, 69, 72, 69, 67, 64,
        60, 64, 67, 72, 71, 67,
        62, 65, 69, 67, 64, 62
      ],
      padChords: [
        [50, 57, 62], // Dm
        [48, 55, 60], // C
        [45, 52, 57], // Am
        [50, 57, 65]  // Dm
      ],
      drumPattern: ['bass', null, 'tap', 'soft', 'tap', null]
    },
    boss: {
      bpm: 116,
      stepsPerBar: 8,
      luteLevel: 0.92,
      padLevel: 0.92,
      drumLevel: 1.0,
      luteNotes: [
        50, 57, 62, 57, 65, 62, 57, 53,
        50, 57, 62, 57, 67, 65, 64, 57,
        48, 55, 60, 55, 64, 60, 55, 52,
        45, 52, 57, 60, 64, 62, 60, 57
      ],
      padChords: [
        [38, 45, 50], // D2 drone
        [38, 45, 53], // Dm low
        [36, 43, 48], // C low
        [33, 40, 45]  // A low
      ],
      drumPattern: ['bass', null, 'tap', 'bass', 'bass', null, 'tap', 'soft']
    },
    danger: {
      bpm: 124,
      stepsPerBar: 8,
      luteLevel: 0.9,
      padLevel: 0.85,
      drumLevel: 1.0,
      luteNotes: [
        62, 65, 62, 69, 62, 65, 70, 69,
        60, 64, 60, 67, 60, 64, 69, 67,
        58, 62, 58, 65, 58, 62, 67, 65,
        57, 61, 64, 69, 64, 61, 57, 64
      ],
      padChords: [
        [38, 50, 57], // Dm
        [36, 48, 55], // C
        [34, 46, 53], // Bb tension
        [33, 45, 52]  // A tension
      ],
      drumPattern: ['bass', 'bass', null, 'tap', 'bass', 'bass', 'tap', null]
    }
  };

  var BGMPlayer = (function () {
    var timerId = null;
    var nextNoteTime = 0;
    var stepIndex = 0;
    var LOOKAHEAD_SEC = 0.08; // 80ms lookahead
    var TICK_MS = 28;

    function playLuteNote(midi, time, durSec) {
      if (!ac || !luteBus) return;
      var freq = midiToFreq(midi);
      var osc1 = ac.createOscillator();
      var osc2 = ac.createOscillator();
      var filter = ac.createBiquadFilter();
      var gain = ac.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, time);

      var o2Gain = ac.createGain();
      o2Gain.gain.setValueAtTime(0.18, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, time);
      filter.frequency.linearRampToValueAtTime(680, time + Math.min(0.28, durSec * 1.4));
      filter.Q.setValueAtTime(1.1, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.22, time + 0.012);
      gain.gain.linearRampToValueAtTime(0.08, time + Math.min(0.18, durSec * 0.6));
      gain.gain.linearRampToValueAtTime(0, time + durSec * 1.45);

      osc1.connect(filter);
      osc2.connect(o2Gain);
      o2Gain.connect(filter);
      filter.connect(gain);
      gain.connect(luteBus);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + durSec * 1.5 + 0.02);
      osc2.stop(time + durSec * 1.5 + 0.02);
    }

    function playPadChord(notes, time, barDurSec) {
      if (!ac || !padBus || !notes || !notes.length) return;
      var filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(650, time);
      filter.Q.setValueAtTime(0.7, time);

      var chordGain = ac.createGain();
      chordGain.gain.setValueAtTime(0, time);
      chordGain.gain.linearRampToValueAtTime(0.14, time + Math.min(0.35, barDurSec * 0.25));
      chordGain.gain.linearRampToValueAtTime(0.11, time + barDurSec * 0.8);
      chordGain.gain.linearRampToValueAtTime(0, time + barDurSec + 0.08);

      filter.connect(chordGain);
      chordGain.connect(padBus);

      for (var i = 0; i < notes.length; i++) {
        var f = midiToFreq(notes[i]);
        var oscA = ac.createOscillator();
        var oscB = ac.createOscillator();
        var voiceGain = ac.createGain();
        voiceGain.gain.setValueAtTime(0.32, time);

        oscA.type = 'triangle';
        oscA.frequency.setValueAtTime(f, time);
        oscA.detune.setValueAtTime(-5, time);

        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(f, time);
        oscB.detune.setValueAtTime(5, time);

        oscA.connect(voiceGain);
        oscB.connect(voiceGain);
        voiceGain.connect(filter);

        oscA.start(time);
        oscB.start(time);
        oscA.stop(time + barDurSec + 0.12);
        oscB.stop(time + barDurSec + 0.12);
      }
    }

    function playDrumHit(kind, time) {
      if (!ac || !drumBus || !kind) return;
      if (kind === 'bass') {
        var osc = ac.createOscillator();
        var g = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, time);
        osc.frequency.linearRampToValueAtTime(46, time + 0.14);

        g.gain.setValueAtTime(0, time);
        g.gain.linearRampToValueAtTime(0.34, time + 0.008);
        g.gain.linearRampToValueAtTime(0, time + 0.22);

        osc.connect(g);
        g.connect(drumBus);
        osc.start(time);
        osc.stop(time + 0.24);
      }

      // Bodhran skin tap noise layer
      var noise = ac.createBufferSource();
      noise.buffer = getWhiteNoiseBuffer(ac);
      var bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(kind === 'bass' ? 320 : (kind === 'tap' ? 880 : 620), time);
      bp.Q.setValueAtTime(2.4, time);

      var ng = ac.createGain();
      var peak = kind === 'bass' ? 0.11 : (kind === 'tap' ? 0.095 : 0.055);
      ng.gain.setValueAtTime(0, time);
      ng.gain.linearRampToValueAtTime(peak, time + 0.004);
      ng.gain.linearRampToValueAtTime(0, time + 0.075);

      noise.connect(bp);
      bp.connect(ng);
      ng.connect(drumBus);
      noise.start(time);
      noise.stop(time + 0.09);
    }

    function scheduleStep(idx, time) {
      var cfg = MOOD_CONFIGS[currentMood] || MOOD_CONFIGS.calm;
      var stepDur = 60 / cfg.bpm / 2; // eighth-note grid
      var stepsPerBar = cfg.stepsPerBar;
      var barDur = stepDur * stepsPerBar;

      // Track 1: Lute
      if (cfg.luteNotes && cfg.luteNotes.length) {
        var note = cfg.luteNotes[idx % cfg.luteNotes.length];
        if (note !== null && note !== undefined) {
          playLuteNote(note, time, stepDur * 1.15);
        }
      }

      // Track 2: Warm Pad (trigger on bar boundaries)
      if ((idx % stepsPerBar) === 0 && cfg.padChords && cfg.padChords.length) {
        var chordIdx = Math.floor(idx / stepsPerBar) % cfg.padChords.length;
        playPadChord(cfg.padChords[chordIdx], time, barDur);
      }

      // Track 3: Frame Drum
      if (cfg.drumPattern && cfg.drumPattern.length) {
        var hit = cfg.drumPattern[idx % cfg.drumPattern.length];
        if (hit) playDrumHit(hit, time);
      }
    }

    function tick() {
      if (!ac || !unlocked || settings.muted || isDocHidden()) {
        stop();
        return;
      }
      var cfg = MOOD_CONFIGS[currentMood] || MOOD_CONFIGS.calm;
      var stepDur = 60 / cfg.bpm / 2;

      if (nextNoteTime < ac.currentTime - 0.25) {
        nextNoteTime = ac.currentTime + 0.02;
      }
      while (nextNoteTime < ac.currentTime + LOOKAHEAD_SEC) {
        scheduleStep(stepIndex, nextNoteTime);
        nextNoteTime += stepDur;
        stepIndex = (stepIndex + 1) % 960;
      }
    }

    function start() {
      if (timerId !== null) return;
      // CRITICAL: Never start setInterval when AudioContext is absent (e.g. Node VM)
      if (!ac || !unlocked || settings.muted || isDocHidden()) return;
      if (typeof root.setInterval !== 'function' && typeof setInterval !== 'function') return;
      var setInt = typeof root.setInterval === 'function' ? root.setInterval : setInterval;
      nextNoteTime = ac.currentTime + 0.03;
      tick();
      timerId = setInt(tick, TICK_MS);
    }

    function stop() {
      if (timerId === null) return;
      var clearInt = typeof root.clearInterval === 'function'
        ? root.clearInterval
        : (typeof clearInterval === 'function' ? clearInterval : null);
      if (clearInt) clearInt(timerId);
      timerId = null;
    }

    function transitionMood(nextMood) {
      if (!ac) return;
      var cfg = MOOD_CONFIGS[nextMood] || MOOD_CONFIGS.calm;
      // 0.6s smooth crossfade across BGM tracks
      setParamSmooth(luteBus.gain, cfg.luteLevel, 0.6);
      setParamSmooth(padBus.gain, cfg.padLevel, 0.6);
      setParamSmooth(drumBus.gain, cfg.drumLevel, 0.6);
    }

    return {
      start: start,
      stop: stop,
      transitionMood: transitionMood
    };
  })();

  // =========================================================================
  // Track 4: Hearth Crackle Ambient Loop
  // =========================================================================
  var HearthLoop = (function () {
    var rumbleSrc = null;
    var crackleTimer = null;

    function scheduleCrackle() {
      crackleTimer = null;
      if (!ac || !hearthGain || !unlocked || settings.muted || !settings.hearth || isDocHidden()) {
        return;
      }
      var now = ac.currentTime;
      var pops = 1 + Math.floor(Math.random() * 2);
      for (var i = 0; i < pops; i++) {
        var offset = Math.random() * 0.14;
        var src = ac.createBufferSource();
        src.buffer = getWhiteNoiseBuffer(ac);

        var bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900 + Math.random() * 2600, now + offset);
        bp.Q.setValueAtTime(3.2, now + offset);

        var g = ac.createGain();
        var amp = 0.05 + Math.random() * 0.12;
        g.gain.setValueAtTime(0, now + offset);
        g.gain.linearRampToValueAtTime(amp, now + offset + 0.002);
        g.gain.linearRampToValueAtTime(0, now + offset + 0.012 + Math.random() * 0.015);

        src.connect(bp);
        bp.connect(g);
        g.connect(hearthGain);
        src.start(now + offset);
        src.stop(now + offset + 0.04);
      }

      var setTo = typeof root.setTimeout === 'function'
        ? root.setTimeout
        : (typeof setTimeout === 'function' ? setTimeout : null);
      if (setTo) {
        crackleTimer = setTo(scheduleCrackle, 140 + Math.floor(Math.random() * 420));
      }
    }

    function start() {
      if (!ac || !hearthGain || !unlocked || settings.muted || !settings.hearth || isDocHidden()) return;
      if (!rumbleSrc) {
        rumbleSrc = ac.createBufferSource();
        rumbleSrc.buffer = getPinkNoiseBuffer(ac);
        rumbleSrc.loop = true;

        var lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340;

        var bedGain = ac.createGain();
        bedGain.gain.value = 0.55;

        rumbleSrc.connect(lp);
        lp.connect(bedGain);
        bedGain.connect(hearthGain);
        rumbleSrc.start();
      }
      if (crackleTimer === null) {
        scheduleCrackle();
      }
    }

    function stop() {
      if (rumbleSrc) {
        try { rumbleSrc.stop(); } catch (_) {}
        try { rumbleSrc.disconnect(); } catch (_) {}
        rumbleSrc = null;
      }
      if (crackleTimer !== null) {
        var clearTo = typeof root.clearTimeout === 'function'
          ? root.clearTimeout
          : (typeof clearTimeout === 'function' ? clearTimeout : null);
        if (clearTo) clearTo(crackleTimer);
        crackleTimer = null;
      }
    }

    return {
      start: start,
      stop: stop
    };
  })();

  function syncAudioBuses(fadeSec) {
    if (!ac) return;
    var dur = fadeSec || 0.04;
    if (masterGain) {
      setParamSmooth(masterGain.gain, settings.muted ? 0 : 1, dur);
    }
    if (sfxGain) {
      setParamTarget(sfxGain.gain, settings.sfxVol, 0.02);
    }
    if (dialogueGain) setParamTarget(dialogueGain.gain, settings.voiceVol, 0.02);
    if (bgmGain && unlocked) {
      setParamSmooth(bgmGain.gain, settings.muted ? 0 : settings.bgmVol * (speech?.source ? 0.4 : 1), dur);
    }
    if (hearthGain && unlocked) {
      var hearthTarget = (settings.muted || !settings.hearth) ? 0 : (settings.bgmVol * 0.45);
      setParamSmooth(hearthGain.gain, hearthTarget, dur);
    }
  }

  function unlock() {
    unlocked = true;
    var ctx = initGraph();
    if (!ctx) return false;

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try { ctx.resume().catch(function () {}); } catch (_) {}
    }

    if (!settings.muted && !isDocHidden()) {
      var fadeDuration = bgmFadedIn ? 0.08 : 0.8;
      bgmFadedIn = true;
      syncAudioBuses(fadeDuration);
      BGMPlayer.start();
      if (settings.hearth) HearthLoop.start();
    } else {
      syncAudioBuses(0.05);
    }
    return true;
  }

  // Gesture auto-unlock & visibilitychange pause/resume
  (function bindLifecycle() {
    var doc = root && root.document;
    if (!doc || typeof doc.addEventListener !== 'function') return;

    function onFirstGesture() {
      if (!unlocked) {
        unlock();
      } else if (ac && ac.state === 'suspended' && !settings.muted && !isDocHidden()) {
        try { ac.resume().catch(function () {}); } catch (_) {}
      }
      if (unlocked && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('pointerdown', onFirstGesture);
        doc.removeEventListener('keydown', onFirstGesture);
      }
    }

    try {
      doc.addEventListener('pointerdown', onFirstGesture, { passive: true });
      doc.addEventListener('keydown', onFirstGesture, { passive: true });
      doc.addEventListener('visibilitychange', function () {
        if (isDocHidden()) {
          stopVoice();
          BGMPlayer.stop();
          HearthLoop.stop();
          if (ac && ac.state === 'running' && typeof ac.suspend === 'function') {
            try { ac.suspend().catch(function () {}); } catch (_) {}
          }
        } else if (unlocked && !settings.muted) {
          if (ac && ac.state === 'suspended' && typeof ac.resume === 'function') {
            try { ac.resume().catch(function () {}); } catch (_) {}
          }
          syncAudioBuses(0.25);
          BGMPlayer.start();
          if (settings.hearth) HearthLoop.start();
        }
      });
    } catch (_) {
      // Safe fallback for restricted mock documents
    }
  })();

  // =========================================================================
  // Layered SFX Helpers (routed to sfxGain -> masterGain -> compressor/reverb)
  // =========================================================================
  function ensureSfxCtx() {
    if (settings.muted) return null;
    var ctx = initGraph();
    if (!ctx) return null;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try { ctx.resume().catch(function () {}); } catch (_) {}
    }
    return ctx;
  }

  function playTone(opts) {
    var ctx = ensureSfxCtx();
    if (!ctx || !sfxGain) return;
    var now = ctx.currentTime + (opts.delay || 0);
    var dur = Math.max(0.02, opts.duration || 0.16);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var dest = sfxGain;

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq || 440), now);
    if (opts.endFreq && opts.endFreq !== opts.freq) {
      osc.frequency.linearRampToValueAtTime(Math.max(20, opts.endFreq), now + dur);
    }

    if (opts.filterFreq) {
      var flt = ctx.createBiquadFilter();
      flt.type = opts.filterType || 'lowpass';
      flt.frequency.setValueAtTime(opts.filterFreq, now);
      if (opts.filterEndFreq) {
        flt.frequency.linearRampToValueAtTime(Math.max(40, opts.filterEndFreq), now + dur);
      }
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    var peak = opts.gain !== undefined ? opts.gain : 0.14;
    var attack = Math.min(dur * 0.4, opts.attack || 0.012);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.linearRampToValueAtTime(0, now + dur);

    gain.connect(dest);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playNoise(opts) {
    var ctx = ensureSfxCtx();
    if (!ctx || !sfxGain) return;
    var now = ctx.currentTime + (opts.delay || 0);
    var dur = Math.max(0.015, opts.duration || 0.12);
    var src = ctx.createBufferSource();
    src.buffer = getWhiteNoiseBuffer(ctx);

    var flt = ctx.createBiquadFilter();
    flt.type = opts.filterType || 'bandpass';
    flt.frequency.setValueAtTime(Math.max(40, opts.filterFreq || 900), now);
    if (opts.filterEndFreq) {
      flt.frequency.linearRampToValueAtTime(Math.max(40, opts.filterEndFreq), now + dur);
    }
    if (opts.Q) flt.Q.setValueAtTime(opts.Q, now);

    var gain = ctx.createGain();
    var peak = opts.gain !== undefined ? opts.gain : 0.12;
    var attack = Math.min(dur * 0.35, opts.attack || 0.005);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.linearRampToValueAtTime(0, now + dur);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(sfxGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  // =========================================================================
  // Public API (Control + 15 Existing SoundFX + 6 New Cues)
  // =========================================================================
  function getSettings() {
    return {
      bgmVol: settings.bgmVol,
      sfxVol: settings.sfxVol,
      voiceVol: settings.voiceVol,
      hearth: settings.hearth,
      muted: settings.muted
    };
  }

  function getMood() {
    return currentMood;
  }

  function setMood(mood) {
    if (MOODS.indexOf(mood) === -1) return currentMood;
    if (mood === currentMood) return currentMood;
    currentMood = mood;
    BGMPlayer.transitionMood(mood);
    return currentMood;
  }

  const VOICES = {
    "host": ["assets/voices/host-0.mp3", "assets/voices/host-1.mp3", "assets/voices/host-2.mp3", "assets/voices/host-3.mp3", "assets/voices/host-4.mp3"],
    "mage-open": ["assets/voices/mage-open-0.mp3", "assets/voices/mage-open-1.mp3"],
    "mage-skill": ["assets/voices/mage-skill-0.mp3", "assets/voices/mage-skill-1.mp3"],
    "mage-win": ["assets/voices/mage-win-0.mp3", "assets/voices/mage-win-1.mp3"],
    "mage-loss": ["assets/voices/mage-loss-0.mp3", "assets/voices/mage-loss-1.mp3"],
    "paladin-open": ["assets/voices/paladin-open-0.mp3", "assets/voices/paladin-open-1.mp3"],
    "paladin-skill": ["assets/voices/paladin-skill-0.mp3", "assets/voices/paladin-skill-1.mp3"],
    "paladin-win": ["assets/voices/paladin-win-0.mp3", "assets/voices/paladin-win-1.mp3"],
    "paladin-loss": ["assets/voices/paladin-loss-0.mp3", "assets/voices/paladin-loss-1.mp3"],
    "hunter-open": ["assets/voices/hunter-open-0.mp3", "assets/voices/hunter-open-1.mp3"],
    "hunter-skill": ["assets/voices/hunter-skill-0.mp3", "assets/voices/hunter-skill-1.mp3"],
    "hunter-win": ["assets/voices/hunter-win-0.mp3", "assets/voices/hunter-win-1.mp3"],
    "hunter-loss": ["assets/voices/hunter-loss-0.mp3", "assets/voices/hunter-loss-1.mp3"],
    "dragon-frost": ["assets/voices/dragon-frost-0.mp3"],
    "mage-reply": ["assets/voices/mage-reply-0.mp3"],
    "dragon-open": ["assets/voices/dragon-open-0.mp3", "assets/voices/dragon-open-1.mp3"],
    "dragon-skill": ["assets/voices/dragon-skill-0.mp3", "assets/voices/dragon-skill-1.mp3"],
    "dragon-loss": ["assets/voices/dragon-loss-0.mp3"],
    "shadow-open": ["assets/voices/shadow-open-0.mp3", "assets/voices/shadow-open-1.mp3"],
    "shadow-skill": ["assets/voices/shadow-skill-0.mp3", "assets/voices/shadow-skill-1.mp3"],
    "shadow-loss": ["assets/voices/shadow-loss-0.mp3"],
    "ice-open": ["assets/voices/ice-open-0.mp3", "assets/voices/ice-open-1.mp3"],
    "ice-skill": ["assets/voices/ice-skill-0.mp3", "assets/voices/ice-skill-1.mp3"],
    "ice-loss": ["assets/voices/ice-loss-0.mp3"],
    "elven_archer-enter": ["assets/voices/elven_archer-enter-0.mp3"],
    "elven_archer-attack": ["assets/voices/elven_archer-attack-0.mp3"],
    "elven_archer-death": ["assets/voices/elven_archer-death-0.mp3"],
    "argent_squire-enter": ["assets/voices/argent_squire-enter-0.mp3"],
    "argent_squire-attack": ["assets/voices/argent_squire-attack-0.mp3"],
    "argent_squire-death": ["assets/voices/argent_squire-death-0.mp3"],
    "goldshire_footman-enter": ["assets/voices/goldshire_footman-enter-0.mp3"],
    "goldshire_footman-attack": ["assets/voices/goldshire_footman-attack-0.mp3"],
    "goldshire_footman-death": ["assets/voices/goldshire_footman-death-0.mp3"],
    "loot_hoarder-enter": ["assets/voices/loot_hoarder-enter-0.mp3"],
    "loot_hoarder-attack": ["assets/voices/loot_hoarder-attack-0.mp3"],
    "loot_hoarder-death": ["assets/voices/loot_hoarder-death-0.mp3"],
    "kobold_geomancer-enter": ["assets/voices/kobold_geomancer-enter-0.mp3"],
    "kobold_geomancer-attack": ["assets/voices/kobold_geomancer-attack-0.mp3"],
    "kobold_geomancer-death": ["assets/voices/kobold_geomancer-death-0.mp3"],
    "stonehill_defender-enter": ["assets/voices/stonehill_defender-enter-0.mp3"],
    "stonehill_defender-attack": ["assets/voices/stonehill_defender-attack-0.mp3"],
    "stonehill_defender-death": ["assets/voices/stonehill_defender-death-0.mp3"],
    "shattered_sun-enter": ["assets/voices/shattered_sun-enter-0.mp3"],
    "shattered_sun-attack": ["assets/voices/shattered_sun-attack-0.mp3"],
    "shattered_sun-death": ["assets/voices/shattered_sun-death-0.mp3"],
    "wolfrider-enter": ["assets/voices/wolfrider-enter-0.mp3"],
    "wolfrider-attack": ["assets/voices/wolfrider-attack-0.mp3"],
    "wolfrider-death": ["assets/voices/wolfrider-death-0.mp3"],
    "astral_mystic-enter": ["assets/voices/astral_mystic-enter-0.mp3"],
    "astral_mystic-attack": ["assets/voices/astral_mystic-attack-0.mp3"],
    "astral_mystic-death": ["assets/voices/astral_mystic-death-0.mp3"],
    "spellbreaker-enter": ["assets/voices/spellbreaker-enter-0.mp3"],
    "spellbreaker-attack": ["assets/voices/spellbreaker-attack-0.mp3"],
    "spellbreaker-death": ["assets/voices/spellbreaker-death-0.mp3"],
    "zilliax-enter": ["assets/voices/zilliax-enter-0.mp3", "assets/voices/zilliax-enter-1.mp3"],
    "zilliax-attack": ["assets/voices/zilliax-attack-0.mp3"],
    "dr_boom-enter": ["assets/voices/dr_boom-enter-0.mp3", "assets/voices/dr_boom-enter-1.mp3"],
    "dr_boom-death": ["assets/voices/dr_boom-death-0.mp3"],
    "lich_king-enter": ["assets/voices/lich_king-enter-0.mp3", "assets/voices/lich_king-enter-1.mp3"],
    "ragnaros-enter": ["assets/voices/ragnaros-enter-0.mp3", "assets/voices/ragnaros-enter-1.mp3"],
    "mana": ["assets/voices/mana-0.mp3", "assets/voices/mana-1.mp3"],
    "full": ["assets/voices/full-0.mp3"],
    "taunt": ["assets/voices/taunt-0.mp3"],
    "frozen": ["assets/voices/frozen-0.mp3"],
    "tired": ["assets/voices/tired-0.mp3"],
    "used": ["assets/voices/used-0.mp3"],
    "target": ["assets/voices/target-0.mp3"],
    "treasure": ["assets/voices/treasure-0.mp3", "assets/voices/treasure-1.mp3"],
    "floor1": ["assets/voices/floor1-0.mp3"],
    "floor2": ["assets/voices/floor2-0.mp3"],
    "floor3": ["assets/voices/floor3-0.mp3"],
    "clear": ["assets/voices/clear-0.mp3"]
  };
  let speech = null;
  const lastSpoken = new Map();

  function stopVoice() {
    const previous = speech;
    speech = null;
    if (previous?.source) {
      previous.source.onended = null;
      previous.source.stop();
      syncAudioBuses(0.25);
    }
  }

  function setVoiceVolume(value) {
    settings.voiceVol = clamp01(value, settings.voiceVol);
    if (!settings.voiceVol) stopVoice();
    writeSettings(settings);
    syncAudioBuses(0.04);
    return settings.voiceVol;
  }

  // Only decisive events interrupt. Never queue stale combat chatter.
  async function playVoice(key, priority = 1) {
    const clips = VOICES[key];
    if (!Array.isArray(clips) || !ac || !unlocked || settings.muted ||
        !settings.voiceVol || isDocHidden() || !root.fetch) return false;
    const last = lastSpoken.get(key);
    if (priority < 3 && last && Date.now() - last.time < 9000) return false;
    if (speech && priority <= speech.priority && (speech.source || Date.now() - speech.time < 1800)) return false;

    const choices = clips.length > 1 ? clips.filter(url => url !== last?.url) : clips;
    const url = choices[Math.floor(Math.random() * choices.length)];
    stopVoice();
    const request = { priority, time: Date.now() };
    speech = request;
    try {
      const response = await root.fetch(url);
      if (!response.ok) throw new Error('Voice unavailable');
      const buffer = await ac.decodeAudioData(await response.arrayBuffer());
      if (speech !== request) return false;
      if (Date.now() - request.time > 1800 || isDocHidden()) {
        speech = null;
        return false;
      }
      const source = ac.createBufferSource();
      source.buffer = buffer;
      source.connect(dialogueGain);
      source.onended = () => {
        if (speech !== request) return;
        speech = null;
        syncAudioBuses(0.25);
      };
      source.start();
      request.source = source;
      lastSpoken.set(key, { time: Date.now(), url });
      syncAudioBuses(0.07);
      return true;
    } catch (_) {
      if (speech === request) stopVoice();
      return false;
    }
  }

  function setBgmVolume(v) {
    settings.bgmVol = clamp01(v, settings.bgmVol);
    writeSettings(settings);
    syncAudioBuses(0.04);
    return settings.bgmVol;
  }

  function setSfxVolume(v) {
    settings.sfxVol = clamp01(v, settings.sfxVol);
    writeSettings(settings);
    syncAudioBuses(0.04);
    return settings.sfxVol;
  }

  function setHearthEnabled(flag) {
    settings.hearth = Boolean(flag);
    writeSettings(settings);
    syncAudioBuses(0.15);
    if (unlocked && !settings.muted && !isDocHidden()) {
      if (settings.hearth) HearthLoop.start();
      else HearthLoop.stop();
    } else {
      HearthLoop.stop();
    }
    return settings.hearth;
  }

  function setMuted(flag) {
    settings.muted = Boolean(flag);
    writeSettings(settings);
    if (settings.muted) {
      stopVoice();
      syncAudioBuses(0.06);
      BGMPlayer.stop();
      HearthLoop.stop();
    } else {
      unlock();
    }
    return settings.muted;
  }

  function toggleMute() {
    return setMuted(!settings.muted);
  }

  // --- 15 Existing SoundFX Methods ---
  function cardDraw() {
    playNoise({ duration: 0.095, gain: 0.085, filterType: 'bandpass', filterFreq: 1300, filterEndFreq: 2600, Q: 1.5 });
    playTone({ freq: 390, endFreq: 660, duration: 0.09, type: 'triangle', gain: 0.065 });
  }

  function manaGem() {
    playTone({ freq: 587.33, endFreq: 880, duration: 0.16, type: 'sine', gain: 0.12 });
    playTone({ freq: 880, endFreq: 1174.66, duration: 0.18, type: 'triangle', gain: 0.08, delay: 0.045 });
    playTone({ freq: 1318.51, endFreq: 1567.98, duration: 0.16, type: 'sine', gain: 0.05, delay: 0.08 });
  }

  function secretPlay() {
    playTone({ freq: 659.25, endFreq: 987.77, duration: 0.22, type: 'sine', gain: 0.11 });
    playTone({ freq: 987.77, endFreq: 1318.51, duration: 0.25, type: 'triangle', gain: 0.095, delay: 0.09 });
    playNoise({ duration: 0.18, gain: 0.05, filterType: 'bandpass', filterFreq: 1900, filterEndFreq: 2800, Q: 2.0 });
  }

  function secretTrigger() {
    var notes = [587.33, 783.99, 1046.5, 1396.91];
    for (var i = 0; i < notes.length; i++) {
      playTone({ freq: notes[i], endFreq: notes[i] * 1.03, duration: 0.24, type: 'triangle', gain: 0.12, delay: i * 0.055 });
    }
    playTone({ freq: 196, endFreq: 146.83, duration: 0.26, type: 'sine', gain: 0.11 });
  }

  function discoverOpen() {
    var notes = [440, 554.37, 659.25, 880];
    for (var i = 0; i < notes.length; i++) {
      playTone({ freq: notes[i], endFreq: notes[i], duration: 0.26, type: 'sine', gain: 0.095, delay: i * 0.065 });
    }
  }

  function summon(isLegendary) {
    playNoise({ duration: 0.16, gain: 0.14, filterType: 'lowpass', filterFreq: 340, filterEndFreq: 140 });
    playTone({ freq: 155, endFreq: 52, duration: 0.22, type: 'sawtooth', filterFreq: 480, gain: 0.16 });
    playTone({ freq: 110, endFreq: 44, duration: 0.20, type: 'sine', gain: 0.18 });
    if (isLegendary) {
      var fanfare = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < fanfare.length; i++) {
        playTone({
          freq: fanfare[i],
          endFreq: fanfare[i] * 1.015,
          duration: 0.38,
          type: 'triangle',
          gain: 0.12,
          delay: i * 0.075
        });
      }
    }
  }

  function attackHit(heavy) {
    var isHeavy = Boolean(heavy);
    playNoise({
      duration: isHeavy ? 0.25 : 0.15,
      gain: isHeavy ? 0.22 : 0.15,
      filterType: 'bandpass',
      filterFreq: isHeavy ? 280 : 540,
      Q: 1.4
    });
    playTone({
      freq: isHeavy ? 132 : 210,
      endFreq: 44,
      duration: isHeavy ? 0.26 : 0.16,
      type: 'square',
      filterFreq: isHeavy ? 520 : 880,
      gain: 0.15
    });
  }

  function spellFire() {
    playNoise({ duration: 0.26, gain: 0.17, filterType: 'bandpass', filterFreq: 520, filterEndFreq: 1150, Q: 1.1 });
    playTone({ freq: 510, endFreq: 125, duration: 0.26, type: 'sawtooth', filterFreq: 1200, filterEndFreq: 280, gain: 0.13 });
  }

  function spellFrost() {
    playTone({ freq: 1240, endFreq: 1980, duration: 0.18, type: 'sine', gain: 0.11 });
    playTone({ freq: 1640, endFreq: 920, duration: 0.22, type: 'triangle', gain: 0.095, delay: 0.055 });
    playNoise({ duration: 0.18, gain: 0.07, filterType: 'highpass', filterFreq: 3200, delay: 0.03 });
  }

  function heal() {
    playTone({ freq: 523.25, endFreq: 659.25, duration: 0.20, type: 'sine', gain: 0.11 });
    playTone({ freq: 659.25, endFreq: 783.99, duration: 0.24, type: 'sine', gain: 0.11, delay: 0.08 });
    playTone({ freq: 1046.5, endFreq: 1046.5, duration: 0.24, type: 'triangle', gain: 0.055, delay: 0.12 });
  }

  function shieldBreak() {
    playTone({ freq: 1480, endFreq: 620, duration: 0.22, type: 'triangle', gain: 0.15 });
    playTone({ freq: 2120, endFreq: 860, duration: 0.18, type: 'sine', gain: 0.09, delay: 0.02 });
    playNoise({ duration: 0.15, gain: 0.12, filterType: 'bandpass', filterFreq: 2700, Q: 2.0 });
  }

  function errorWarn() {
    playTone({ freq: 215, endFreq: 165, duration: 0.14, type: 'sawtooth', filterFreq: 680, gain: 0.11 });
    playTone({ freq: 175, endFreq: 145, duration: 0.14, type: 'triangle', gain: 0.08, delay: 0.07 });
  }

  function turnStart() {
    playTone({ freq: 440, endFreq: 554.37, duration: 0.18, type: 'triangle', gain: 0.12 });
    playTone({ freq: 554.37, endFreq: 659.25, duration: 0.25, type: 'triangle', gain: 0.13, delay: 0.10 });
  }

  function victory() {
    var notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    for (var i = 0; i < notes.length; i++) {
      playTone({ freq: notes[i], endFreq: notes[i], duration: 0.38, type: 'triangle', gain: 0.14, delay: i * 0.105 });
    }
    playTone({ freq: 261.63, endFreq: 261.63, duration: 0.55, type: 'sine', gain: 0.11, delay: 0.42 });
  }

  function defeat() {
    var notes = [392.0, 349.23, 311.13, 261.63];
    for (var i = 0; i < notes.length; i++) {
      playTone({
        freq: notes[i],
        endFreq: notes[i] * 0.96,
        duration: 0.40,
        type: 'sawtooth',
        filterFreq: 780,
        gain: 0.11,
        delay: i * 0.145
      });
    }
  }

  // --- 6 New SFX Cues ---
  function cardHover() {
    var nowMs = Date.now();
    if (nowMs - lastHoverMs < 60) return;
    lastHoverMs = nowMs;
    playNoise({ duration: 0.048, gain: 0.045, filterType: 'bandpass', filterFreq: 2200, Q: 1.8 });
    playTone({ freq: 580, endFreq: 660, duration: 0.04, type: 'sine', gain: 0.018 });
  }

  function weaponEquip() {
    playNoise({ duration: 0.16, gain: 0.10, filterType: 'bandpass', filterFreq: 1800, filterEndFreq: 4200, Q: 3.0 });
    playTone({ freq: 980, endFreq: 1020, duration: 0.24, type: 'triangle', gain: 0.09, delay: 0.03 });
    playTone({ freq: 1470, endFreq: 1460, duration: 0.26, type: 'sine', gain: 0.075, delay: 0.04 });
    playTone({ freq: 190, endFreq: 85, duration: 0.11, type: 'sine', gain: 0.12 });
  }

  function minionDeath() {
    playTone({ freq: 145, endFreq: 42, duration: 0.24, type: 'sine', gain: 0.15 });
    playNoise({ duration: 0.26, gain: 0.12, filterType: 'lowpass', filterFreq: 720, filterEndFreq: 190 });
  }

  function poisonTrigger() {
    playNoise({ duration: 0.22, gain: 0.11, filterType: 'bandpass', filterFreq: 3200, filterEndFreq: 1800, Q: 2.2 });
    playTone({ freq: 620, endFreq: 1180, duration: 0.08, type: 'sine', gain: 0.08, delay: 0.02 });
    playTone({ freq: 780, endFreq: 1420, duration: 0.09, type: 'sine', gain: 0.075, delay: 0.09 });
  }

  function turnBanner(isPlayer) {
    var playerTurn = isPlayer === undefined ? true : Boolean(isPlayer);
    if (playerTurn) {
      playTone({ freq: 392.0, endFreq: 392.0, duration: 0.16, type: 'triangle', gain: 0.11 });
      playTone({ freq: 523.25, endFreq: 523.25, duration: 0.20, type: 'triangle', gain: 0.12, delay: 0.07 });
      playTone({ freq: 659.25, endFreq: 659.25, duration: 0.32, type: 'sawtooth', filterFreq: 1400, gain: 0.09, delay: 0.14 });
    } else {
      playTone({ freq: 196.0, endFreq: 174.61, duration: 0.26, type: 'sawtooth', filterFreq: 620, gain: 0.10 });
      playTone({ freq: 146.83, endFreq: 130.81, duration: 0.34, type: 'triangle', gain: 0.12, delay: 0.11 });
    }
  }

  function aiReveal() {
    playNoise({ duration: 0.07, gain: 0.06, filterType: 'bandpass', filterFreq: 1750, Q: 1.6 });
    playTone({ freq: 783.99, endFreq: 783.99, duration: 0.14, type: 'sine', gain: 0.08, delay: 0.015 });
    playTone({ freq: 987.77, endFreq: 987.77, duration: 0.18, type: 'triangle', gain: 0.065, delay: 0.06 });
  }

  var TavernAudio = {
    STORAGE_KEY: STORAGE_KEY,
    MOODS: MOODS.slice(),
    getSettings: getSettings,
    getMood: getMood,
    setMood: setMood,
    playVoice, stopVoice, setVoiceVolume,
    setBgmVolume: setBgmVolume,
    setSfxVolume: setSfxVolume,
    setHearthEnabled: setHearthEnabled,
    setMuted: setMuted,
    toggleMute: toggleMute,
    unlock: unlock,
    // 15 existing SoundFX cues
    cardDraw: cardDraw,
    manaGem: manaGem,
    secretPlay: secretPlay,
    secretTrigger: secretTrigger,
    discoverOpen: discoverOpen,
    summon: summon,
    attackHit: attackHit,
    spellFire: spellFire,
    spellFrost: spellFrost,
    heal: heal,
    shieldBreak: shieldBreak,
    errorWarn: errorWarn,
    turnStart: turnStart,
    victory: victory,
    defeat: defeat,
    // 6 new cues
    cardHover: cardHover,
    weaponEquip: weaponEquip,
    minionDeath: minionDeath,
    poisonTrigger: poisonTrigger,
    turnBanner: turnBanner,
    aiReveal: aiReveal
  };

  root.TavernAudio = TavernAudio;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TavernAudio;
  }
})(typeof window !== 'undefined' ? window : globalThis);
