/* Background music: the Clubhouse, the Maths and Words maps and their level maps (added 4 December 2026).
 *
 * The rules (docs/UPDATE_PLAN.md, 1.2 "Background music"):
 * - It plays on the Clubhouse meadow, the two maps and the stepping-stone level maps. Everywhere else is quiet: every level,
 *   Bonnie's Walk, the grown-ups area, the Bone Shop, the journal and the full-game screen.
 * - Bonnie comes first: the music dips well under her whenever she talks and comes back after.
 * - A gentle fade in when it starts, a fade out when a level starts or a page is left. Between a map and its level maps the
 *   track carries on. Coming back to a page picks the track up where it left off, so the same opening isn't heard every time.
 * - It loops without a gap: each file's loop ends with a crossfade into its loop start (made by tools/make-music-loops.py),
 *   so the player just loops from loopStart to loopEnd.
 * - It follows the iPhone's silent switch: in the App Store app the music screens put iOS's sound setting on "ambient"
 *   (follows the switch, lets a parent's own music keep playing) and every other screen puts it back on "playback" (Bonnie is
 *   always heard). That's the MeadowAudio plugin in ios/App/App/AppDelegate.swift.
 * - The grown-ups' Music switch (s.music) and the Clubhouse's own sound button (s.clubSound) both turn it off.
 *
 * Each page sets it up once:  MeadowMusic.setup({ track: 'clubhouse', getAudio: ac, enabled: () => … })
 * and says which screen is showing:  MeadowMusic.screen('club' | 'map' | 'levels' | 'level' | 'shop' | 'journal' | …)
 * The engine (js/meadow-core.js) does the second for the game pages; index.html and the journal do it for the Clubhouse.
 */
(function () {
  const TRACKS = {
    // the loop, in seconds: at loopEnd it goes back to loopStart. Each file carries on for a second after loopEnd, so the
    // padding an encoder adds to the end of a file is never heard. Made by tools/make-music-loops.py, which prints these.
    clubhouse: { file: 'audio/music/clubhouse.m4a', loopStart: 7.84, loopEnd: 75.64161 },
    'maths-map': { file: 'audio/music/maths-map.m4a', loopStart: 4.74, loopEnd: 74.74644 },
    'words-map': { file: 'audio/music/words-map.m4a', loopStart: 14.73, loopEnd: 103.407732 },
  };
  const PLAYS_ON = ['club', 'map', 'levels'];     // the screens with music
  const QUESTIONS = ['level', 'walk', 'grownups'];  // the screens where Bonnie must be heard even with the silent switch on
  const LEVEL = { normal: 0.2, underBonnie: 0.07 }; // the files are all -18 LUFS; Bonnie's clips are about -25 LUFS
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
  let buffer = null, loading = null, src = null, gain = null, startedAt = 0, offset = 0, ducked = false, duckTimer = null, waitingForTap = false;

  const note = what => { M.log.push(what); if (M.log.length > 50) M.log.shift(); };
  const ctx = () => { try { return M.getAudio(); } catch (e) { return null; } };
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
    if (buffer || loading || !M.track) return loading;
    const a = ctx(); if (!a) return null;
    const t = TRACKS[M.track];
    loading = fetch(M.base + t.file)
      // inside the app, Capacitor serves files with status 0 (see clipBuffer in bonnie-voice.js)
      .then(r => { if (!r.ok && r.status !== 0) throw new Error('music ' + r.status); return r.arrayBuffer(); })
      .then(data => { if (!data.byteLength) throw new Error('music empty'); return new Promise((ok, no) => a.decodeAudioData(data, ok, no)); })
      .then(b => { buffer = b; note('loaded ' + M.track); update(); return b; })
      .catch(e => { note('load failed: ' + (e && e.message)); loading = null; });
    return loading;
  }

  /* ---------- playing ---------- */
  function where() { // seconds into the file now
    if (!buffer) return 0;
    const a = ctx(); let p = offset + (src && a ? a.currentTime - startedAt : 0);
    const { ls, le } = loop(), len = le - ls;
    if (p >= le) p = ls + ((p - ls) % len);
    return p;
  }
  function remember() {
    if (!M.track || !buffer) return;
    try { sessionStorage.setItem(POS_KEY, JSON.stringify({ track: M.track, pos: where(), at: Date.now() })); } catch (e) {}
  }
  function remembered() {
    try {
      const r = JSON.parse(sessionStorage.getItem(POS_KEY) || 'null');
      // within half an hour: after that, a fresh start is nicer than the middle of a phrase from long ago
      if (r && r.track === M.track && Date.now() - r.at < 30 * 60 * 1000 && r.pos >= 0) return r.pos;
    } catch (e) {}
    return 0;
  }
  function loop() { const t = TRACKS[M.track], le = Math.min(t.loopEnd, buffer.duration); return { ls: Math.min(t.loopStart, le - 1), le }; }
  function level() { return ducked ? LEVEL.underBonnie : LEVEL.normal; }
  function start() {
    const a = ctx(); if (!a || !buffer || src) return;
    if (a.state !== 'running') { waitForTap(); return; }
    gain = a.createGain(); gain.gain.setValueAtTime(0, a.currentTime);
    gain.gain.linearRampToValueAtTime(level(), a.currentTime + FADE_IN);
    gain.connect(a.destination);
    src = a.createBufferSource(); src.buffer = buffer; src.loop = true;
    const { ls, le } = loop(); src.loopStart = ls; src.loopEnd = le;
    src.connect(gain);
    offset = Math.min(offset || remembered(), le - 0.05); startedAt = a.currentTime;
    src.start(0, offset);
    M.playing = true; note('play ' + M.track + ' from ' + offset.toFixed(1));
  }
  function stop(fade = FADE_OUT) {
    if (!src) return;
    const a = ctx(), s = src, g = gain;
    offset = where(); src = null; gain = null; M.playing = false; remember(); note('stop ' + M.track);
    if (!a) return;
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
    if (wanted()) { if (!buffer) load(); else start(); }
    else stop();
  }

  /* ---------- under Bonnie ---------- */
  function watchBonnie() {
    setInterval(() => {
      const V = window.BonnieVoice, talking = !!(V && V.isSpeaking && V.isSpeaking());
      if (talking) { clearTimeout(duckTimer); duckTimer = null; if (!ducked) { ducked = true; ramp(LEVEL.underBonnie, DUCK_DOWN); } }
      // a short wait before coming back up, so the gaps between the pieces of one line don't make it pump
      else if (ducked && !duckTimer) duckTimer = setTimeout(() => { duckTimer = null; ducked = false; ramp(LEVEL.normal, DUCK_UP); }, 450);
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
  M.screen = name => { if (M.now === name) return; M.now = name; note('screen ' + name); update(); };
  M.refresh = () => update();     // a setting changed
  M.leave = () => stop();         // a page change is coming: fade now
  M.sleep = () => stop(0.05);     // locked or put away (AppDelegate calls this too)
  M.position = where;

  document.addEventListener('visibilitychange', () => { if (document.hidden) M.sleep(); else update(); });
  window.addEventListener('pagehide', () => { if (src) { offset = where(); remember(); } });
  window.addEventListener('pageshow', e => { if (e.persisted) update(); });
  // a link to another page: start the fade now (the page usually changes before it ends, which is fine)
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (a && !e.defaultPrevented && !/^#/.test(a.getAttribute('href'))) M.leave();
  });
})();
