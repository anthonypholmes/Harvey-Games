/* Background music: the Clubhouse, the Maths and Words maps and their level maps (added 4 December 2026).
 *
 * The rules (docs/UPDATE_PLAN.md, 1.2 "Background music"):
 * - It plays on the Clubhouse meadow, the two maps and the stepping-stone level maps. Everywhere else is quiet: every ordinary
 *   level, Bonnie's Walk, the grown-ups area, the Bone Shop, the journal and the full-game screen.
 * - The one exception is a showdown with Captain Croak (the 'boss' screen, 2 January 2027): it has its own track, a little
 *   softer than the maps' because a child is thinking. It starts from the top each time, once the map's track has faded
 *   out (two tunes never overlap), and fades out as he's beaten, so the fanfare has the moment to itself.
 * - Bonnie comes first: the music dips well under her whenever she talks and comes back after. Captain Croak speaks
 *   through the same player (bonnie-voice.js), so it dips under him too.
 * - A gentle fade in when it starts, a fade out when a level starts or a page is left. Between a map and its level maps the
 *   track carries on. Coming back to a page picks the track up where it left off, so the same opening isn't heard every time.
 * - It loops without a gap: each file's loop ends with a crossfade into its loop start (made by tools/make-music-loops.py),
 *   so the player just loops from loopStart to loopEnd.
 * - It follows the iPhone's silent switch: in the App Store app the music screens put iOS's sound setting on "ambient"
 *   (follows the switch, lets a parent's own music keep playing) and every other screen puts it back on "playback" (Bonnie is
 *   always heard). That's the MeadowAudio plugin in ios/App/App/AppDelegate.swift. A showdown is a question
 *   screen, so it's on "playback": iOS has one setting for the whole app, so there the music is heard with the switch on too.
 * - The grown-ups' Music switch (s.music) and the Clubhouse's own sound button (s.clubSound) both turn it off.
 *
 * Each page sets it up once:  MeadowMusic.setup({ track: 'clubhouse', getAudio: ac, enabled: () => … })
 * and says which screen is showing:  MeadowMusic.screen('club' | 'map' | 'levels' | 'level' | 'boss' | 'shop' | 'journal' | …)
 * The engine (js/meadow-core.js) does the second for the game pages; index.html and the journal do it for the Clubhouse.
 */
(function () {
  const TRACKS = {
    // the loop, in seconds: at loopEnd it goes back to loopStart. Each file carries on for a second after loopEnd, so the
    // padding an encoder adds to the end of a file is never heard. Made by tools/make-music-loops.py, which prints these.
    clubhouse: { file: 'audio/music/clubhouse.m4a', loopStart: 7.84, loopEnd: 75.64161 },
    'maths-map': { file: 'audio/music/maths-map.m4a', loopStart: 4.74, loopEnd: 74.74644 },
    'words-map': { file: 'audio/music/words-map.m4a', loopStart: 14.73, loopEnd: 103.407732 },
    showdown: { file: 'audio/music/showdown.m4a', loopStart: 39.42, loopEnd: 104.053129 },
  };
  const BOSS = 'showdown';                                // the track for the 'boss' screen, on any page with music
  const PLAYS_ON = ['club', 'map', 'levels', 'boss'];     // the screens with music
  const QUESTIONS = ['level', 'boss', 'walk', 'grownups'];  // the screens where Bonnie must be heard even with the silent switch on
  const LEVEL = { normal: 0.2, underBonnie: 0.07, boss: 0.15, bossUnderVoice: 0.06 }; // the files are all -18 LUFS; Bonnie's clips are about -25 LUFS
  const FADE_IN = 1.5, FADE_OUT = 1, DUCK_DOWN = 0.25, DUCK_UP = 0.9; // seconds
  const POS_KEY = 'meadow-music-pos'; // sessionStorage: { track, pos, at } so the next page with the same track carries on

  const M = window.MeadowMusic = {
    TRACKS, PLAYS_ON, LEVEL,
    track: null, base: '', getAudio: () => null, enabled: () => true,
    now: null,          // the screen showing
    playing: false,     // a track is sounding (or fading in)
    mode: null,         // the iOS sound setting last asked for: 'ambient' or 'playback'
    log: [],            // what happened, for the test page
  };
  const buffers = {}, loading = {}, offsets = {}; // for each track: the decoded file, its loading, and where it got to
  let src = null, srcTrack = null, gain = null, startedAt = 0, fadedAt = 0, lastTrack = null, ducked = false, duckTimer = null, waitingForTap = false;

  const note = what => { M.log.push(what); if (M.log.length > 50) M.log.shift(); };
  const ctx = () => { try { return M.getAudio(); } catch (e) { return null; } };
  const trackNow = () => (M.track && M.now === 'boss' ? BOSS : M.track); // the track for the screen showing
  const wanted = () => !!M.track && PLAYS_ON.includes(M.now) && !document.hidden && musicOn();
  const musicOn = () => { try { return !!M.enabled(); } catch (e) { return false; } };

  /* ---------- iOS's sound setting (the App Store app only) ---------- */
  function audioPlugin() {
    if (window.MeadowAudioTest) return window.MeadowAudioTest; // the test page's pretend plugin
    const cap = window.Capacitor; if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
    return (cap.Plugins && cap.Plugins.MeadowAudio) || (cap.registerPlugin ? cap.registerPlugin('MeadowAudio') : null);
  }
  function setMode() {
    // "ambient" on a page with music (unless the grown-ups or the sound button turned it off: then nothing changes from
    // before music came in), and "playback" on the question screens and every page without music
    if (!M.now && M.track) return; // a page with music waits until it knows its first screen
    const m = !QUESTIONS.includes(M.now) && M.track && musicOn() ? 'ambient' : 'playback';
    if (m === M.mode) return;
    M.mode = m; note('mode ' + m);
    const p = audioPlugin(); if (!p || !p.setMode) return;
    Promise.resolve(p.setMode({ mode: m })).then(() => { const a = ctx(); if (a && a.state !== 'running' && a.resume) a.resume().catch(() => {}); }).catch(() => {});
  }

  /* ---------- the file ---------- */
  function load() {
    const id = trackNow();
    if (!id || buffers[id] || loading[id]) return loading[id];
    const a = ctx(); if (!a) return null;
    const t = TRACKS[id];
    loading[id] = fetch(M.base + t.file)
      // inside the app, Capacitor serves files with status 0 (see clipBuffer in bonnie-voice.js)
      .then(r => { if (!r.ok && r.status !== 0) throw new Error('music ' + r.status); return r.arrayBuffer(); })
      .then(data => { if (!data.byteLength) throw new Error('music empty'); return new Promise((ok, no) => a.decodeAudioData(data, ok, no)); })
      .then(b => { delete loading[id]; buffers[id] = b; note('loaded ' + id); update(); return b; })
      .catch(e => { note('load failed: ' + (e && e.message)); delete loading[id]; });
    return loading[id];
  }

  /* ---------- playing ---------- */
  function where() { // seconds into the file now
    const id = srcTrack || trackNow(); if (!buffers[id]) return offsets[id] || 0;
    const a = ctx(); let p = (offsets[id] || 0) + (src && a ? Math.max(0, a.currentTime - startedAt) : 0);
    const { ls, le } = loop(id), len = le - ls;
    if (p >= le) p = ls + ((p - ls) % len);
    return p;
  }
  function remember() {
    if (!srcTrack || srcTrack === BOSS) return; // a showdown always starts from the top
    try { sessionStorage.setItem(POS_KEY, JSON.stringify({ track: srcTrack, pos: where(), at: Date.now() })); } catch (e) {}
  }
  function remembered() {
    try {
      const r = JSON.parse(sessionStorage.getItem(POS_KEY) || 'null');
      // within half an hour: after that, a fresh start is nicer than the middle of a phrase from long ago
      if (r && r.track === M.track && Date.now() - r.at < 30 * 60 * 1000 && r.pos >= 0) return r.pos;
    } catch (e) {}
    return 0;
  }
  function loop(id) { const t = TRACKS[id], le = Math.min(t.loopEnd, buffers[id].duration); return { ls: Math.min(t.loopStart, le - 1), le }; }
  function level() { return srcTrack === BOSS ? (ducked ? LEVEL.bossUnderVoice : LEVEL.boss) : ducked ? LEVEL.underBonnie : LEVEL.normal; }
  function start() {
    const a = ctx(), id = trackNow(); if (!a || !buffers[id] || src) return;
    if (a.state !== 'running') { waitForTap(); return; }
    const at = id === lastTrack ? a.currentTime : Math.max(a.currentTime, fadedAt); // a different tune waits for the last one to fade
    srcTrack = lastTrack = id;
    gain = a.createGain(); gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level(), at + FADE_IN);
    gain.connect(a.destination);
    src = a.createBufferSource(); src.buffer = buffers[id]; src.loop = true;
    const { ls, le } = loop(id); src.loopStart = ls; src.loopEnd = le;
    src.connect(gain);
    offsets[id] = Math.min(offsets[id] || (id === BOSS ? 0 : remembered()), le - 0.05); startedAt = at;
    src.start(at, offsets[id]);
    M.playing = true; note('play ' + id + ' from ' + offsets[id].toFixed(1));
  }
  function stop(fade = FADE_OUT) {
    if (!src) return;
    const a = ctx(), s = src, g = gain;
    offsets[srcTrack] = where(); src = null; remember(); note('stop ' + srcTrack); srcTrack = null; gain = null; M.playing = false;
    if (!a) return;
    fadedAt = a.currentTime + fade;
    try {
      g.gain.cancelScheduledValues(a.currentTime); g.gain.setValueAtTime(g.gain.value, a.currentTime);
      g.gain.linearRampToValueAtTime(0, a.currentTime + fade);
      s.stop(a.currentTime + fade + 0.05);
    } catch (e) { try { s.stop(); } catch (x) {} }
  }
  function waitForTap() {
    if (waitingForTap) return; waitingForTap = true;
    // browsers (and iOS without the app) only let sound start after a tap
    const go = () => { waitingForTap = false; ['pointerdown', 'keydown', 'touchend'].forEach(t => document.removeEventListener(t, go, true));
      const a = ctx(); if (a && a.resume) Promise.resolve(a.resume()).then(update, update); else update(); };
    ['pointerdown', 'keydown', 'touchend'].forEach(t => document.addEventListener(t, go, true));
  }
  function update() {
    setMode();
    const id = trackNow();
    if (src && srcTrack !== id) stop();
    if (wanted()) { if (!buffers[id]) load(); else start(); }
    else stop();
    if (M.now !== 'boss') delete buffers[BOSS]; // about 40 MB once decoded: only kept during a showdown
  }

  /* ---------- under Bonnie ---------- */
  function watchBonnie() {
    setInterval(() => {
      const V = window.BonnieVoice, talking = !!(V && V.isSpeaking && V.isSpeaking());
      if (talking) { clearTimeout(duckTimer); duckTimer = null; if (!ducked) { ducked = true; ramp(level(), DUCK_DOWN); } }
      // a short wait before coming back up, so the gaps between the pieces of one line don't make it pump
      else if (ducked && !duckTimer) duckTimer = setTimeout(() => { duckTimer = null; ducked = false; ramp(level(), DUCK_UP); }, 450);
    }, 80);
  }
  function ramp(to, secs) {
    const a = ctx(); if (!a || !gain) return;
    const g = gain.gain; g.cancelScheduledValues(a.currentTime); g.setValueAtTime(g.value, a.currentTime); g.linearRampToValueAtTime(to, a.currentTime + secs);
  }

  /* ---------- what the pages call ---------- */
  M.setup = (opts = {}) => {
    Object.assign(M, { track: TRACKS[opts.track] ? opts.track : null, base: opts.base || '' },
      opts.getAudio ? { getAudio: opts.getAudio } : {}, opts.enabled ? { enabled: opts.enabled } : {});
    if (M.track) watchBonnie();
    if (opts.screen) M.screen(opts.screen); else update();
  };
  M.screen = name => { if (M.now === name) return; M.now = name; if (name === 'boss') offsets[BOSS] = 0; note('screen ' + name); update(); };
  M.refresh = () => update();     // a setting changed
  M.leave = () => stop();         // a page change is coming: fade now
  M.sleep = () => stop(0.05);     // locked or put away (AppDelegate calls this too)
  M.position = where;

  document.addEventListener('visibilitychange', () => { if (document.hidden) M.sleep(); else update(); });
  window.addEventListener('pagehide', () => { if (src) remember(); });
  window.addEventListener('pageshow', e => { if (e.persisted) update(); });
  // a link to another page: start the fade now (the page usually changes before it ends, which is fine)
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && !e.defaultPrevented && !/^#/.test(a.getAttribute('href'))) M.leave();
  });
})();
