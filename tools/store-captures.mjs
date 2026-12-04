/* Real captures of the game for the App Store screenshots: each screen exactly as the app shows it on an
 * iPhone 17 Pro Max (440 x 956 points), saved at 3x (1320 x 2868) in docs/screenshots/captures/.
 * tools/screenshots.html then lays these captures into the six App Store pictures.
 *
 *   node tools/store-captures.mjs                 every capture
 *   node tools/store-captures.mjs --only help     only the captures whose names contain these words (comma separated)
 *   node tools/store-captures.mjs --ipad          the iPad 13-inch captures instead (docs/screenshots/captures/ipad/)
 *   node tools/store-captures.mjs --out <folder>  save somewhere else (for trying things out)
 *
 * Each page is told it is inside the app (the same pretend window.Capacitor as tools/phone-check.mjs), with the
 * made-up player Sam. Nothing in the game is changed. Needs Google Chrome on the Mac.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, PRELUDE, MAKE_SAM, serve, startChrome, connect, sleep } from './phone-lib.mjs';

const PORT = 8797, DEBUG_PORT = 9337;
const args = process.argv.slice(2), arg = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
// --ipad: the iPad 13-inch screen (1032 x 1376 points, saved at 2x as 2064 x 2752) in docs/screenshots/captures/ipad/
const IPAD = args.includes('--ipad'), W = IPAD ? 1032 : 440, H = IPAD ? 1376 : 956, SCALE = IPAD ? 2 : 3;
const OUT = path.resolve(ROOT, arg('--out') || ('docs/screenshots/captures' + (IPAD ? '/ipad' : '')));
const ONLY = (arg('--only') || '').split(',').filter(Boolean);

const level = (world, n = 0) => `Meadow.boss && (Meadow.boss.intro = false); Meadow.startLevel('${world}', Meadow.world('${world}').levels[${n}].id)`;
const ask = `(document.querySelector('#mmAsk') || document.querySelector('#askBtn') || {click(){}}).click()`;
// scroll the page so the element is at the bottom of the screen (with a little room under it)
const bottomOf = (sel, room = 16) => `(() => { const el = document.querySelector('${sel}'); if (el) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().bottom - innerHeight + ${room}, behavior: 'instant' }); })()`;

// a few of Sam's walks in the last three weeks (days back from today), so the journal's calendar isn't empty
const WALKS = `(() => { const p = n => String(n).padStart(2, '0'), day = b => { const d = new Date(); d.setDate(d.getDate() - b); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  Meadow.save.mutate(s => { [1, 2, 3, 6, 8, 9, 13, 15, 16].forEach(b => { s.walks.days[day(b)] = 1; }); s.walks.last = day(1); s.walks.streak = 3; }); })()`;

/* The captures tools/screenshots.html uses. look: Bonnie's outfit. treasures: what's in her Treasure Chest. */
const SCENES = [
  { name: 'clubhouse', page: 'index.html' },
  { name: 'help', page: 'meadow-maths.html', steps: [level('y2-maths-number-bonds', 0), ask, ask], wait: 2500 },
  { name: 'maths-map', page: 'meadow-maths.html', steps: [`document.querySelector('#pmWhole').click()`], wait: 2500 },
  { name: 'maths-clock', page: 'meadow-maths.html', steps: [level('y2-maths-time', 0)], wait: 2500 },
  { name: 'words-map', page: 'meadow-words.html', steps: [`document.querySelector('#pmWhole').click()`], wait: 2500 },
  { name: 'words-story', page: 'meadow-words.html', steps: [level('y2-english-stories', 0)], wait: 2500 },
  { name: 'shop', page: 'meadow-words.html#shop', look: { hat: 'ninja', face: 'sunglasses', neck: 'jetpack' } },
  { name: 'chest', page: 'index.html?journal=walks', walks: true, treasures: { 'golden-bone': 2, 'lost-ball': 1, 'teddy-bear': 1, 'shiny-jewel': 1 } },
  { name: 'free-levels', page: 'meadow-maths.html', steps: [`Meadow.worldMap('y2-maths-number-bonds')`], wait: 2000 },
];

const server = await serve(PORT);
const chrome = await startChrome(DEBUG_PORT);
const cdp = await connect(chrome.ws);
fs.mkdirSync(OUT, { recursive: true });
try {
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: true });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: PRELUDE });
  const run = async js => (await cdp.send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true })).result.value;
  const go = async url => { const loaded = cdp.once('Page.loadEventFired'); await cdp.send('Page.navigate', { url }); await loaded; await sleep(900); };
  for (const sc of SCENES) {
    if (ONLY.length && !ONLY.some(o => sc.name.includes(o))) continue;
    await go(`http://127.0.0.1:${PORT}/index.html`);
    await run(MAKE_SAM);
    if (sc.look) await run(`Meadow.save.mutate(s => { Object.assign(s, ${JSON.stringify(sc.look)}); s.owned.hats.push(...Object.values(${JSON.stringify(sc.look)})); })`);
    if (sc.walks) await run(WALKS);
    if (sc.treasures) await run(`Meadow.save.mutate(s => { s.treasures = ${JSON.stringify(sc.treasures)}; })`);
    await go(`http://127.0.0.1:${PORT}/${sc.page}`);
    for (const s of sc.steps || []) { await run(s); await sleep(1200); }
    await sleep(sc.wait || 1500);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(OUT, sc.name + '.png'), Buffer.from(shot.data, 'base64'));
    console.log(sc.name);
  }
} finally { cdp.close(); chrome.proc.kill(); server.close(); }
