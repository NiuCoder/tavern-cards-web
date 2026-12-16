import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const audioSource = fs.readFileSync(path.join(root, 'public/js/audio.js'), 'utf8');
const gameSource = fs.readFileSync(path.join(root, 'public/js/game.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const standaloneHtml = fs.readFileSync(path.join(root, 'public/standalone.html'), 'utf8');

const ALL_21_SFX = [
  'cardDraw',
  'manaGem',
  'secretPlay',
  'secretTrigger',
  'discoverOpen',
  'summon',
  'attackHit',
  'spellFire',
  'spellFrost',
  'heal',
  'shieldBreak',
  'errorWarn',
  'turnStart',
  'victory',
  'defeat',
  'cardHover',
  'weaponEquip',
  'minionDeath',
  'poisonTrigger',
  'turnBanner',
  'aiReveal'
];

const RESERVED_KEYS = [
  'hs_tavern_wins',
  'hs_tavern_decks_v2',
  'hs_tavern_guide_v1',
  'hs_tavern_lang'
];

function createSpyStorage(initial = [], throwsOn = new Set()) {
  const store = new Map(initial);
  const reads = [];
  const writes = [];
  const removes = [];
  return {
    store,
    reads,
    writes,
    removes,
    api: {
      getItem(key) {
        reads.push(String(key));
        if (throwsOn.has('get')) throw new Error('storage get blocked');
        return store.has(key) ? store.get(key) : null;
      },
      setItem(key, value) {
        writes.push([String(key), String(value)]);
        if (throwsOn.has('set')) throw new Error('storage set blocked');
        store.set(String(key), String(value));
      },
      removeItem(key) {
        removes.push(String(key));
        if (throwsOn.has('remove')) throw new Error('storage remove blocked');
        store.delete(key);
      }
    }
  };
}

function createFakeDocument() {
  const listeners = new Map();
  return {
    hidden: false,
    listeners,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (listeners.has(type)) listeners.get(type).delete(fn);
    },
    dispatch(type) {
      const set = listeners.get(type);
      if (!set) return;
      for (const fn of [...set]) {
        fn({ type });
      }
    }
  };
}

function createMockAudioEnv() {
  const stats = {
    createdContexts: 0,
    resumeCalls: 0,
    suspendCalls: 0,
    oscillatorsCreated: 0,
    bufferSourcesCreated: 0,
    gainsCreated: 0,
    convolversCreated: 0,
    compressorsCreated: 0
  };
  let lastInstance = null;

  function makeParam(initial = 0) {
    return {
      value: initial,
      setValueAtTime(v) { this.value = v; },
      linearRampToValueAtTime(v) { this.value = v; },
      setTargetAtTime(v) { this.value = v; },
      cancelScheduledValues() {}
    };
  }

  class MockAudioContext {
    constructor() {
      stats.createdContexts += 1;
      this.sampleRate = 44100;
      this.currentTime = 1.0;
      this.state = 'suspended';
      this.destination = { kind: 'destination' };
      lastInstance = this;
    }
    resume() {
      stats.resumeCalls += 1;
      this.state = 'running';
      return Promise.resolve();
    }
    suspend() {
      stats.suspendCalls += 1;
      this.state = 'suspended';
      return Promise.resolve();
    }
    createGain() {
      stats.gainsCreated += 1;
      const gain = makeParam(1);
      (this.gains ??= []).push(gain);
      return { gain, connect() {}, disconnect() {} };
    }
    createDynamicsCompressor() {
      stats.compressorsCreated += 1;
      return {
        threshold: makeParam(-14),
        knee: makeParam(18),
        ratio: makeParam(4),
        attack: makeParam(0.004),
        release: makeParam(0.18),
        connect() {},
        disconnect() {}
      };
    }
    createConvolver() {
      stats.convolversCreated += 1;
      return { buffer: null, connect() {}, disconnect() {} };
    }
    createBuffer(channels, length, sampleRate) {
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        getChannelData() { return new Float32Array(length); }
      };
    }
    createOscillator() {
      stats.oscillatorsCreated += 1;
      return {
        type: 'sine',
        frequency: makeParam(440),
        detune: makeParam(0),
        connect() {},
        disconnect() {},
        start() {},
        stop() {}
      };
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: makeParam(350),
        Q: makeParam(1),
        connect() {},
        disconnect() {}
      };
    }
    createBufferSource() {
      stats.bufferSourcesCreated += 1;
      return {
        buffer: null,
        loop: false,
        connect() {},
        disconnect() {},
        start() {},
        stop() {}
      };
    }
  }

  return {
    MockAudioContext,
    stats,
    getInstance: () => lastInstance
  };
}

function loadAudioInVm(options = {}) {
  const storage = createSpyStorage(options.initialStorage, options.throwsOn);
  const document = options.document === undefined ? createFakeDocument() : options.document;
  const activeIntervals = new Set();
  const activeTimeouts = new Set();
  const timerCounts = { intervalsStarted: 0, timeoutsStarted: 0 };
  let nextTimerId = 1;
  let nowMs = options.nowMs ?? 10_000;

  const windowObj = {
    localStorage: storage.api,
    fetch: options.fetch,
    document,
    setInterval(fn, ms) {
      timerCounts.intervalsStarted += 1;
      const id = nextTimerId++;
      activeIntervals.add({ id, fn, ms });
      return id;
    },
    clearInterval(id) {
      for (const entry of activeIntervals) {
        if (entry.id === id) activeIntervals.delete(entry);
      }
    },
    setTimeout(fn, ms) {
      timerCounts.timeoutsStarted += 1;
      const id = nextTimerId++;
      activeTimeouts.add({ id, fn, ms });
      return id;
    },
    clearTimeout(id) {
      for (const entry of activeTimeouts) {
        if (entry.id === id) activeTimeouts.delete(entry);
      }
    }
  };
  if (options.AudioContext) {
    windowObj.AudioContext = options.AudioContext;
  }
  windowObj.window = windowObj;
  windowObj.globalThis = windowObj;
  windowObj.__getNow = () => nowMs;

  const ctx = vm.createContext(windowObj);
  vm.runInContext('Date.now = __getNow;', ctx);
  vm.runInContext(audioSource, ctx);

  return {
    TavernAudio: ctx.TavernAudio,
    storage,
    document,
    activeIntervals,
    activeTimeouts,
    timerCounts,
    setNow(ms) { nowMs = ms; }
  };
}

function extractConstObject(source, constName) {
  const marker = `const ${constName} = `;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Could not find ${marker}`);
  const braceStart = source.indexOf('{', start);
  assert.notEqual(braceStart, -1, `Could not find opening brace for ${constName}`);

  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let escaped = false;

  for (let i = braceStart; i < source.length; i++) {
    const ch = source[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (inSingle) {
      if (ch === '\'') inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '`') inTemplate = false;
      continue;
    }
    if (ch === '\'') { inSingle = true; continue; }
    if (ch === '"') { inDouble = true; continue; }
    if (ch === '`') { inTemplate = true; continue; }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        const literal = source.slice(braceStart, i + 1);
        const sandbox = { makeCardArt: () => '' };
        return vm.runInNewContext(`(${literal})`, sandbox);
      }
    }
  }
  throw new Error(`Unterminated object literal for ${constName}`);
}

function parseJpegDimensions(buf) {
  assert.ok(buf.length >= 4, 'JPEG buffer too short');
  assert.equal(buf[0], 0xff, 'Missing JPEG SOI byte 0');
  assert.equal(buf[1], 0xd8, 'Missing JPEG SOI byte 1');
  assert.equal(buf[2], 0xff, 'Missing JPEG marker prefix');

  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (offset < buf.length && buf[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= buf.length) break;
    const marker = buf[offset++];
    if (marker === 0xd9 || marker === 0xda) break; // EOI / SOS
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > buf.length) break;

    const segLen = buf.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buf.length) break;

    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof) {
      assert.ok(segLen >= 7, 'Malformed JPEG SOF segment');
      const height = buf.readUInt16BE(offset + 3);
      const width = buf.readUInt16BE(offset + 5);
      return { marker, width, height };
    }
    offset += segLen;
  }
  throw new Error('Could not locate JPEG SOF marker');
}

describe('TavernAudio Node VM (no Web Audio)', () => {
  it('loads cleanly without AudioContext, exposes full API, and starts no hanging timers', () => {
    const { TavernAudio, activeIntervals, activeTimeouts, timerCounts } = loadAudioInVm();
    assert.ok(TavernAudio, 'window.TavernAudio must be defined');
    assert.equal(TavernAudio.STORAGE_KEY, 'hs_tavern_audio_v1');
    assert.deepEqual(Array.from(TavernAudio.MOODS), ['calm', 'battle', 'boss', 'danger']);

    for (const method of [
      'getSettings', 'getMood', 'setMood', 'setBgmVolume', 'setSfxVolume',
      'setHearthEnabled', 'setMuted', 'toggleMute', 'unlock',
      ...ALL_21_SFX
    ]) {
      assert.equal(typeof TavernAudio[method], 'function', `missing method ${method}`);
    }

    assert.deepEqual({ ...TavernAudio.getSettings() }, {
      bgmVol: 0.35,
      sfxVol: 0.75,
      voiceVol: 0.8,
      hearth: true,
      muted: false
    });
    assert.equal(TavernAudio.getMood(), 'calm');

    assert.equal(TavernAudio.unlock(), false);
    for (const mood of ['battle', 'boss', 'danger', 'danger', 'invalid_mood', 'calm']) {
      TavernAudio.setMood(mood);
    }
    assert.equal(TavernAudio.getMood(), 'calm');

    for (const cue of ALL_21_SFX) {
      assert.doesNotThrow(() => TavernAudio[cue](), `cue ${cue} threw without AudioContext`);
    }
    TavernAudio.summon(true);
    TavernAudio.attackHit(true);
    TavernAudio.turnBanner(true);
    TavernAudio.turnBanner(false);

    assert.equal(timerCounts.intervalsStarted, 0);
    assert.equal(timerCounts.timeoutsStarted, 0);
    assert.equal(activeIntervals.size, 0);
    assert.equal(activeTimeouts.size, 0);
  });

  it('clamps volumes, coerces booleans, handles corrupt JSON, and survives throwing localStorage', () => {
    const { TavernAudio, storage } = loadAudioInVm();

    assert.equal(TavernAudio.setBgmVolume(-0.4), 0);
    assert.equal(TavernAudio.setBgmVolume(1.8), 1);
    assert.equal(TavernAudio.setBgmVolume(Number.NaN), 1);
    assert.equal(TavernAudio.setSfxVolume(-2), 0);
    assert.equal(TavernAudio.setSfxVolume(4.2), 1);
    assert.equal(TavernAudio.setSfxVolume('not-a-number'), 1);

    assert.equal(TavernAudio.setHearthEnabled(0), false);
    assert.equal(TavernAudio.setHearthEnabled('yes'), true);
    assert.equal(TavernAudio.setMuted(1), true);
    assert.equal(TavernAudio.toggleMute(), false);
    assert.equal(TavernAudio.toggleMute(), true);

    const persisted = JSON.parse(storage.store.get('hs_tavern_audio_v1'));
    assert.deepEqual(persisted, { bgmVol: 1, sfxVol: 1, voiceVol: 0.8, hearth: true, muted: true });

    // Corrupt JSON and out-of-range stored values fall back/clamp safely
    for (const bad of ['{broken-json', '[]', 'null']) {
      const env = loadAudioInVm({ initialStorage: [['hs_tavern_audio_v1', bad]] });
      assert.deepEqual({ ...env.TavernAudio.getSettings() }, {
        bgmVol: 0.35,
        sfxVol: 0.75,
        voiceVol: 0.8,
        hearth: true,
        muted: false
      });
    }

    const clampedOnLoad = loadAudioInVm({
      initialStorage: [[
        'hs_tavern_audio_v1',
        JSON.stringify({ bgmVol: 99, sfxVol: -5, hearth: 'false', muted: '0' })
      ]]
    });
    assert.deepEqual({ ...clampedOnLoad.TavernAudio.getSettings() }, {
      bgmVol: 1,
      sfxVol: 0,
      voiceVol: 0.8,
      hearth: false,
      muted: false
    });

    // Throwing localStorage resilience
    const throwing = loadAudioInVm({ throwsOn: new Set(['get', 'set', 'remove']) });
    assert.deepEqual({ ...throwing.TavernAudio.getSettings() }, {
      bgmVol: 0.35,
      sfxVol: 0.75,
      voiceVol: 0.8,
      hearth: true,
      muted: false
    });
    assert.doesNotThrow(() => throwing.TavernAudio.setBgmVolume(0.6));
    assert.doesNotThrow(() => throwing.TavernAudio.setSfxVolume(0.4));
    assert.doesNotThrow(() => throwing.TavernAudio.setHearthEnabled(false));
    assert.doesNotThrow(() => throwing.TavernAudio.toggleMute());
    assert.deepEqual({ ...throwing.TavernAudio.getSettings() }, {
      bgmVol: 0.6,
      sfxVol: 0.4,
      voiceVol: 0.8,
      hearth: false,
      muted: true
    });
  });

  it('strictly isolates storage to hs_tavern_audio_v1 and never reads or writes reserved keys', () => {
    const { TavernAudio, storage } = loadAudioInVm({
      initialStorage: [
        ['hs_tavern_wins', '12'],
        ['hs_tavern_decks_v2', '{"mage":["fireball"]}'],
        ['hs_tavern_guide_v1', '1'],
        ['hs_tavern_lang', 'en']
      ]
    });

    TavernAudio.setMood('battle');
    TavernAudio.setBgmVolume(0.5);
    TavernAudio.setSfxVolume(0.8);
    TavernAudio.setHearthEnabled(false);
    TavernAudio.toggleMute();
    TavernAudio.toggleMute();
    for (const cue of ALL_21_SFX) TavernAudio[cue]();

    assert.ok(storage.reads.every((k) => k === 'hs_tavern_audio_v1'));
    assert.ok(storage.writes.every(([k]) => k === 'hs_tavern_audio_v1'));
    assert.equal(storage.removes.length, 0);

    assert.equal(storage.store.get('hs_tavern_wins'), '12');
    assert.equal(storage.store.get('hs_tavern_decks_v2'), '{"mage":["fireball"]}');
    assert.equal(storage.store.get('hs_tavern_guide_v1'), '1');
    assert.equal(storage.store.get('hs_tavern_lang'), 'en');

    for (const reserved of RESERVED_KEYS) {
      assert.equal(audioSource.includes(reserved), false, `audio.js must not reference ${reserved}`);
    }
  });
});

describe('TavernAudio mocked AudioContext lifecycle & throttling', () => {
  it('auto-unlocks on pointerdown/keydown, handles visibilitychange suspend/resume, unmute unlock, and cardHover cooldown', () => {
    const mock = createMockAudioEnv();
    const env = loadAudioInVm({ AudioContext: mock.MockAudioContext, nowMs: 1000 });
    const { TavernAudio, document, activeIntervals, activeTimeouts } = env;

    assert.equal(mock.stats.createdContexts, 0);
    assert.equal(activeIntervals.size, 0);
    assert.equal(activeTimeouts.size, 0);

    // visibilitychange before unlock must not bypass the autoplay gate
    document.hidden = true;
    document.dispatch('visibilitychange');
    document.hidden = false;
    document.dispatch('visibilitychange');
    assert.equal(mock.stats.createdContexts, 0);

    // First pointerdown unlocks AudioContext, creates reverb/compressor bus, starts BGM & hearth
    document.dispatch('pointerdown');
    assert.equal(mock.stats.createdContexts, 1);
    assert.equal(mock.stats.compressorsCreated, 1);
    assert.equal(mock.stats.convolversCreated, 1);
    assert.equal(mock.stats.resumeCalls, 1);
    assert.equal(activeIntervals.size, 1);
    assert.equal(activeTimeouts.size, 1);
    assert.equal(document.listeners.get('pointerdown').size, 0);
    assert.equal(document.listeners.get('keydown').size, 0);

    // visibilitychange hidden pauses scheduler/hearth and suspends AudioContext
    document.hidden = true;
    document.dispatch('visibilitychange');
    assert.equal(mock.stats.suspendCalls, 1);
    assert.equal(mock.getInstance().state, 'suspended');
    assert.equal(activeIntervals.size, 0);
    assert.equal(activeTimeouts.size, 0);

    // visibilitychange visible resumes AudioContext and restarts BGM & hearth
    document.hidden = false;
    document.dispatch('visibilitychange');
    assert.equal(mock.stats.resumeCalls, 2);
    assert.equal(mock.getInstance().state, 'running');
    assert.equal(activeIntervals.size, 1);
    assert.equal(activeTimeouts.size, 1);

    // keydown gesture path + unmute triggers unlock
    const mock2 = createMockAudioEnv();
    const env2 = loadAudioInVm({
      AudioContext: mock2.MockAudioContext,
      initialStorage: [['hs_tavern_audio_v1', JSON.stringify({ bgmVol: 0.4, sfxVol: 0.8, hearth: true, muted: true })]]
    });
    env2.document.dispatch('keydown');
    assert.equal(mock2.stats.createdContexts, 1);
    assert.equal(env2.activeIntervals.size, 0, 'muted state must keep BGM stopped after keydown');
    assert.equal(env2.TavernAudio.toggleMute(), false);
    assert.equal(env2.activeIntervals.size, 1, 'unmuting must unlock and start BGM');
    assert.equal(env2.activeTimeouts.size, 1, 'unmuting must start hearth loop');

    // Fresh unmute without prior gesture also triggers unlock
    const mock3 = createMockAudioEnv();
    const env3 = loadAudioInVm({
      AudioContext: mock3.MockAudioContext,
      initialStorage: [['hs_tavern_audio_v1', JSON.stringify({ bgmVol: 0.5, sfxVol: 0.8, hearth: false, muted: true })]]
    });
    assert.equal(mock3.stats.createdContexts, 0);
    assert.equal(env3.TavernAudio.setMuted(false), false);
    assert.equal(mock3.stats.createdContexts, 1);
    assert.equal(env3.activeIntervals.size, 1);
    assert.equal(env3.activeTimeouts.size, 0);

    // cardHover cooldown (>= 60ms)
    const oscBefore = mock.stats.oscillatorsCreated;
    const bufBefore = mock.stats.bufferSourcesCreated;
    env.setNow(2000);
    TavernAudio.cardHover();
    assert.equal(mock.stats.oscillatorsCreated - oscBefore, 1);
    assert.equal(mock.stats.bufferSourcesCreated - bufBefore, 1);

    env.setNow(2040); // < 60ms cooldown
    TavernAudio.cardHover();
    assert.equal(mock.stats.oscillatorsCreated - oscBefore, 1);
    assert.equal(mock.stats.bufferSourcesCreated - bufBefore, 1);

    env.setNow(2065); // >= 60ms cooldown elapsed
    TavernAudio.cardHover();
    assert.equal(mock.stats.oscillatorsCreated - oscBefore, 2);
    assert.equal(mock.stats.bufferSourcesCreated - bufBefore, 2);
  });
});

describe('Card art manifest and 256x256 JPEG assets', () => {
  it('covers all 47 CARD_DB IDs in CARD_ARTS and validates all 47 JPEG files', () => {
    const cardDb = extractConstObject(gameSource, 'CARD_DB');
    const cardArts = extractConstObject(gameSource, 'CARD_ARTS');

    const dbIds = Object.keys(cardDb);
    const artIds = Object.keys(cardArts);

    assert.equal(dbIds.length, 47, `Expected 47 CARD_DB entries, got ${dbIds.length}`);
    assert.deepEqual(artIds.slice().sort(), dbIds.slice().sort(), 'CARD_ARTS keys must match CARD_DB keys');

    for (const id of dbIds) {

      const filePath = path.join(root, 'public/assets/cards', `${id}.jpg`);
      assert.ok(fs.existsSync(filePath), `Missing card art file: ${filePath}`);

      const buf = fs.readFileSync(filePath);
      assert.ok(
        buf.length >= 4096 && buf.length <= 65536,
        `Card art ${id}.jpg size ${buf.length} outside 4096..65536 bytes`
      );
      const dims = parseJpegDimensions(buf);
      assert.equal(dims.width, 256, `Card art ${id}.jpg width must be 256, got ${dims.width}`);
      assert.equal(dims.height, 256, `Card art ${id}.jpg height must be 256, got ${dims.height}`);
    }
  });
});

describe('Web loading', () => {
  it('ships local styles without external startup scripts or fonts', () => {
    assert.doesNotMatch(indexHtml, /<(script|link)\b[^>]*(src|href)="https?:/i);
    assert.ok(indexHtml.includes('href="css/tailwind.css"'));
    assert.ok(fs.existsSync(path.join(root, 'public/css/tailwind.css')));
  });

  it('uses content-addressed WebP art with original dimensions and smaller total size', () => {
    let webBytes = 0;
    let originalBytes = 0;
    for (const [group, manifest] of [['cards', 'CARD_ARTS'], ['portraits', 'PORTRAITS']]) {
      for (const [id, file] of Object.entries(extractConstObject(gameSource, manifest))) {
        const web = fs.readFileSync(path.join(root, 'public', file));
        const original = fs.readFileSync(path.join(root, 'public/assets', group, id + '.jpg'));
        const hash = createHash('sha256').update(web).digest('hex').slice(0, 10);
        assert.equal(file, `assets/art/${group}/${id}.${hash}.webp`);
        assert.equal(web.toString('ascii', 8, 16), 'WEBPVP8 ');
        const dims = parseJpegDimensions(original);
        assert.equal(web.readUInt16LE(26) & 0x3fff, dims.width);
        assert.equal(web.readUInt16LE(28) & 0x3fff, dims.height);
        webBytes += web.length;
        originalBytes += original.length;
      }
    }
    assert.ok(webBytes < originalBytes * 0.8);
  });
});

describe('HTML & standalone bundle integrity', () => {
  it('loads scripts in order and exposes required audio popover & combat overlays in index.html', () => {
    const audioPos = indexHtml.indexOf('<script src="js/audio.js"></script>');
    const tutorialPos = indexHtml.indexOf('<script src="js/tutorial.js"></script>');
    const gamePos = indexHtml.indexOf('<script src="js/game.js"></script>');

    assert.ok(audioPos !== -1, 'index.html missing js/audio.js');
    assert.ok(tutorialPos !== -1, 'index.html missing js/tutorial.js');
    assert.ok(gamePos !== -1, 'index.html missing js/game.js');
    assert.ok(audioPos < tutorialPos && tutorialPos < gamePos, 'script load order must be audio < tutorial < game');

    for (const id of [
      'btn-sound-toggle',
      'audio-popover',
      'audio-popover-title',
      'audio-bgm-slider',
      'audio-bgm-val',
      'audio-sfx-slider',
      'audio-sfx-val',
      'audio-hearth-toggle',
      'audio-mute-btn',
      'audio-mute-label',
      'turn-banner',
      'turn-banner-title',
      'turn-banner-sub',
      'ai-card-reveal',
      'ai-reveal-label',
      'ai-reveal-card'
    ]) {
      assert.ok(indexHtml.includes(`id="${id}"`), `index.html missing #${id}`);
    }

    assert.match(indexHtml, /data-menu-action="sound"/);
    assert.match(indexHtml, /id="turn-banner"[^>]*pointer-events-none/);
    assert.match(indexHtml, /id="ai-card-reveal"[^>]*pointer-events-none/);
  });

  it('inlines TavernAudio, TutorialGuide, CARD_DB, and all 52 JPEG Data URIs in standalone.html with zero external refs', () => {
    const cardDb = extractConstObject(gameSource, 'CARD_DB');
    const dbIds = Object.keys(cardDb);
    assert.equal(dbIds.length, 47);

    assert.ok(standaloneHtml.includes('TavernAudio'), 'standalone.html must inline TavernAudio');
    assert.ok(standaloneHtml.includes('TutorialGuide'), 'standalone.html must inline TutorialGuide');
    assert.ok(standaloneHtml.includes('const CARD_DB ='), 'standalone.html must inline CARD_DB');

    const audioInlineIdx = standaloneHtml.indexOf('root.TavernAudio = TavernAudio');
    const tutorialInlineIdx = standaloneHtml.indexOf('root.TutorialGuide = TutorialGuide');
    const gameInlineIdx = standaloneHtml.indexOf('const CARD_DB =');
    assert.ok(
      audioInlineIdx !== -1 && tutorialInlineIdx !== -1 && gameInlineIdx !== -1 &&
      audioInlineIdx < tutorialInlineIdx && tutorialInlineIdx < gameInlineIdx,
      'standalone.html inline script order must be audio < tutorial < game'
    );

    const jpegDataUris = standaloneHtml.match(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g) || [];
    assert.equal(
      jpegDataUris.length,
      52,
      `Expected 52 inline JPEG Data URIs (47 cards + 5 portraits), found ${jpegDataUris.length}`
    );

    for (const id of dbIds) {
      const b64 = fs.readFileSync(path.join(root, 'public/assets/cards', `${id}.jpg`)).toString('base64');
      assert.ok(
        standaloneHtml.includes(`"data:image/jpeg;base64,${b64}"`),
        `standalone.html missing inline Data URI for card ${id}`
      );
    }

    const portraitFiles = fs.readdirSync(path.join(root, 'public/assets/portraits')).filter((f) => /\.jpg$/i.test(f));
    assert.equal(portraitFiles.length, 5);
    for (const file of portraitFiles) {
      const b64 = fs.readFileSync(path.join(root, 'public/assets/portraits', file)).toString('base64');
      assert.ok(
        standaloneHtml.includes(`"data:image/jpeg;base64,${b64}"`),
        `standalone.html missing inline Data URI for portrait ${file}`
      );
    }

    assert.ok(standaloneHtml.includes('<style data-tailwind-standalone>'), 'standalone.html must inline <style data-tailwind-standalone>');
    assert.ok(standaloneHtml.includes('.hidden{display:none}'), 'standalone.html must include .hidden{display:none}');
    assert.equal(
      /<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*["']https?:\/\//i.test(standaloneHtml),
      false,
      'standalone.html must not contain external http(s) <script> or <link> references'
    );
    assert.equal(
      /cdn\.tailwindcss\.com|fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(standaloneHtml),
      false,
      'standalone.html must not reference cdn.tailwindcss.com or Google Fonts domains'
    );

    assert.equal(standaloneHtml.includes('css/style.css'), false, 'standalone.html must not reference css/style.css');
    assert.equal(standaloneHtml.includes('src="js/'), false, 'standalone.html must not reference src="js/');
    assert.equal(standaloneHtml.includes('assets/cards/'), false, 'standalone.html must not reference assets/cards/');
    assert.equal(standaloneHtml.includes('assets/portraits/'), false, 'standalone.html must not reference assets/portraits/');
  });
});

describe('Mandarin character voices', () => {
  const response = { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };

  function setup(fetch) {
    const { MockAudioContext, getInstance } = createMockAudioEnv();
    const env = loadAudioInVm({ AudioContext: MockAudioContext, fetch });
    const api = env.TavernAudio;
    api.unlock();
    const ctx = getInstance();
    ctx.decodeAudioData = async () => ({ duration: 1 });
    const sources = [];
    const createSource = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => {
      const source = createSource();
      source.stop = () => { source.stopped = true; };
      sources.push(source);
      return source;
    };
    return { ...env, api, sources, ctx };
  }

  it('uses only shipped clips and embeds all 100 for offline play', () => {
    const clips = Object.values(extractConstObject(audioSource, 'VOICES')).flat();
    assert.equal(new Set(clips).size, 100);
    assert.equal(clips.length, 100);
    for (const clip of clips) {
      const data = fs.readFileSync(path.join(root, 'public', clip));
      assert.ok(data.length > 1000 && standaloneHtml.includes('data:audio/mpeg;base64,' + data.toString('base64')), clip);
    }
    assert.ok(!standaloneHtml.includes('assets/voices/'));
  });

  it('alternates clips, throttles repeats and reserves interruption for higher priorities', async () => {
    const requests = [];
    const { api, sources, setNow } = setup(async url => { requests.push(url); return response; });
    assert.equal(await api.playVoice('unknown'), false);
    assert.equal(await api.playVoice('host'), true);
    assert.equal(await api.playVoice('mana', 0), false);
    assert.equal(await api.playVoice('mage-win', 3), true);
    assert.ok(sources[0].stopped);
    sources[1].onended();
    assert.equal(await api.playVoice('host'), false);
    setNow(20000);
    assert.equal(await api.playVoice('host'), true);
    assert.notEqual(requests[0], requests[2]);
  });

  it('ducks the current music volume and restores the latest slider setting', async () => {
    const { api, sources, ctx } = setup(async () => response);
    api.setBgmVolume(0.37);
    const music = ctx.gains.find(g => g.value === 0.37);
    assert.ok(music);
    await api.playVoice('mage-skill');
    assert.equal(music.value, 0.37 * 0.4);
    api.setBgmVolume(0.25);
    assert.equal(music.value, 0.1);
    sources[0].onended();
    assert.equal(music.value, 0.25);
  });

  it('drops delayed or failed downloads, respects mute, volume and visibility', async () => {
    let resolve;
    const { api, sources, document, storage } = setup(url => {
      if (url.includes('host')) return new Promise(done => { resolve = done; });
      return url.includes('mana') ? { ok: false } : response;
    });
    const pending = api.playVoice('host');
    api.setMuted(true);
    resolve(response);
    assert.equal(await pending, false);
    assert.equal(await api.playVoice('mage-open'), false);
    api.setMuted(false);
    assert.equal(await api.playVoice('mana'), false);
    assert.equal(await api.playVoice('mage-open'), true);
    document.hidden = true;
    document.dispatch('visibilitychange');
    assert.ok(sources.at(-1).stopped);
    assert.equal(await api.playVoice('mage-skill'), false);
    document.hidden = false;
    document.dispatch('visibilitychange');
    assert.equal(api.setVoiceVolume(-1), 0);
    assert.equal(await api.playVoice('mage-skill'), false);
    assert.equal(api.setVoiceVolume(1.5), 1);
    const restored = loadAudioInVm({ initialStorage: [...storage.store] });
    assert.equal(restored.TavernAudio.getSettings().voiceVol, 1);
  });
});
