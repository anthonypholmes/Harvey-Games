/* Beat your time (1.3): an optional timed run of 10 quick facts, on the times tables (The Array Orchard) and number
 * bonds (Number Bonds Burrow) level maps.
 *
 * It only ever starts when the child taps its button, and nothing in it can be lost: the clock counts up, a wrong answer
 * just clears (after two the answer is shown to tap in), and the only thing to beat is their own best time. It gives no
 * stars and changes no level. The clock stops while the app is in the background or the "Leave?" box is open.
 * A grown-up can hide the button for a player: Grown-ups, General, "Beat your time".
 *
 * Saved per player as s.times = { runId: { best: whole seconds, day, runs, last } }.
 * Bones: BONES.FINISH for the first finish of each run each day, and BONES.BEST for beating an older best time.
 * Bonnie's lines are Meadow.LINES.race (the engine lists them for the recorder). Nothing is read out during a run.
 */
(() => {
'use strict';
const M = window.Meadow, U = M.ui, { $, $$, esc } = U, L = M.LINES.race;
const N = 10, BONES = { FINISH: 3, BEST: 2 };
const seq = (a, b, step = 1) => { const r = []; for (let v = a; v <= b; v += step) r.push(v); return r; };
const table = t => () => U.shuffle(seq(1, 10)).map(m => tableQ(t, m));
const tableQ = (t, m) => ({ q: Math.random() < .5 ? [t, '×', m, '=', null] : [m, '×', t, '=', null], a: t * m });
const bondQ = (T, a) => ({ q: Math.random() < .5 ? [a, '+', null, '=', T] : [null, '+', a, '=', T], a: T - a });
const RUNS = {
  'y2-maths-arrays': [
    { id: 'times-2', name: '2 times table', make: table(2) },
    { id: 'times-5', name: '5 times table', make: table(5) },
    { id: 'times-10', name: '10 times table', make: table(10) },
    // (2 × 5 and 5 × 2 are one fact, so only one of them is in the mix)
    { id: 'times-mix', name: 'Mixed tables', make: () => U.shuffle([2, 5, 10].flatMap(t => seq(2, 10).map(m => [t, m])).filter(([t, m]) => !([2, 5].includes(m) && t > m))).slice(0, N).map(([t, m]) => tableQ(t, m)) },
  ],
  'y2-maths-number-bonds': [
    { id: 'bonds-10', name: 'Bonds to 10', make: () => U.shuffle(seq(0, 10)).slice(0, N).map(a => bondQ(10, a)) },
    { id: 'bonds-20', name: 'Bonds to 20', make: () => U.shuffle(seq(1, 19)).slice(0, N).map(a => bondQ(20, a)) },
    { id: 'bonds-100', name: 'Tens to 100', make: () => U.shuffle(seq(0, 100, 10)).slice(0, N).map(a => bondQ(100, a)) },
  ],
};
const save = () => M.save.get() || M.save.load();
const bestOf = id => (save().times[id] || {}).best || 0;
const nice = s => s < 60 ? `${s} second${s === 1 ? '' : 's'}` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} sec` : ''}`;
const has = w => !!(w && RUNS[w.id]) && save().settings.race !== false;
const WATCH = '<svg viewBox="-14 -16 28 30" aria-hidden="true"><path d="M-3 -14 h6 M0 -14 v4 M8 -8 l3 -3" stroke="#5C3D1E" stroke-width="3" stroke-linecap="round" fill="none"/><circle r="10.5" cy="2" fill="#FFFDF6" stroke="#5C3D1E" stroke-width="2.6"/><path d="M0 2 V-4 M0 2 L4 4" stroke="#C9532B" stroke-width="2.6" stroke-linecap="round" fill="none"/></svg>';

const CSS = `
.rc-open{display:flex;align-items:center;justify-content:center;gap:10px;margin:10px auto 14px;padding:10px 20px;min-height:56px;border:3px solid #B98A12;border-radius:18px;background:#FFE7A8;color:#5C3D1E;font:700 1.2rem Fredoka,system-ui,sans-serif;box-shadow:0 4px 0 #B98A12;position:relative;z-index:2}
.rc-open:active{transform:translateY(3px);box-shadow:0 1px 0 #B98A12}.rc-open svg{width:32px;height:34px}
.rc-card{max-width:640px;margin:0 auto;text-align:center;padding:22px 18px}
.rc-card h2{font-size:1.8rem}.rc-card p{font-family:var(--font-read);font-size:1.15rem;margin:6px auto 14px;max-width:26em}
.rc-runs{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
.rc-run{display:grid;gap:4px;justify-items:center;min-height:84px;padding:12px;border:3px solid var(--card-edge);border-radius:18px;background:#fff;color:#3E2F27;font:700 1.3rem Fredoka,system-ui,sans-serif;box-shadow:0 4px 0 var(--card-edge)}
.rc-run:active{transform:translateY(3px);box-shadow:0 1px 0 var(--card-edge)}
.rc-run small{font-size:1.05rem;font-weight:600;color:#6B5648}.rc-run.has small{color:#2F6B2C}
.rc-go{font:700 clamp(3rem,16vw,6rem) Fredoka,system-ui,sans-serif;color:var(--accent-dark,#2F6B2C);min-height:2.2em;display:grid;place-items:center}
.rc-play{max-width:520px;margin:0 auto;padding:14px 14px 18px;text-align:center}
.rc-track{position:relative;height:74px;margin:0 26px 4px}
.rc-track::before{content:"";position:absolute;left:-14px;right:-14px;bottom:6px;height:14px;border-radius:9px;background:#D9B98A;border:2px solid #A98452}
.rc-dog{position:absolute;bottom:12px;width:50px;margin-left:-25px;left:0;transition:left .35s ease-out}.rc-dog svg{width:50px;display:block}
.rc-best{position:absolute;bottom:3px;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:#FFE07A;border:3px solid #B98A12;transition:left .25s linear}
.rc-flag{position:absolute;right:-16px;bottom:14px;width:26px}
.rc-top{display:flex;justify-content:space-between;align-items:center;font:600 1.1rem Fredoka,system-ui,sans-serif;color:#6B5648;gap:8px}
.rc-top b{color:#3E2F27;font-size:1.25rem;font-variant-numeric:tabular-nums}
.rc-sum{display:flex;align-items:center;justify-content:center;gap:.28em;font:700 clamp(2.2rem,11vw,3.4rem) Fredoka,system-ui,sans-serif;margin:4px 0;color:#3E2F27}
.rc-box{min-width:1.9em;min-height:1.3em;padding:0 .15em;border:4px solid var(--accent,#5FA35A);border-radius:16px;background:#fff;display:inline-grid;place-items:center}
.rc-box.no{border-color:#D9772F;background:#FFF1DE}.rc-box.yes{background:#DDF2D4}
.rc-msg{min-height:1.6em;font-family:var(--font-read);font-size:1.15rem;font-weight:700;color:#8A4A14;margin:0 0 6px}
.rc-pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:360px;margin:0 auto}
.rc-pad button{min-height:56px;border:2px solid var(--card-edge);border-radius:14px;background:#fff;color:#3E2F27;font:700 1.7rem Fredoka,system-ui,sans-serif;box-shadow:0 3px 0 var(--card-edge)}
.rc-pad button:active{transform:translateY(2px);box-shadow:0 1px 0 var(--card-edge)}.rc-pad .del{font-size:1.05rem}.rc-pad .zero{grid-column:2}
.rc-time{font:700 2.4rem Fredoka,system-ui,sans-serif;margin:4px 0;color:#3E2F27}
@media (max-width:400px) and (max-height:700px){.rc-track{height:62px}.rc-pad button{min-height:50px}.rc-play{padding:8px 10px 12px}}
@media (prefers-reduced-motion:reduce){.rc-dog,.rc-best{transition:none}}`;

let R = null; // the run being played

/* the frame a level has too: Map on the left, the bones on the right */
function frame(w, title, inner, onBack, label = 'Map') {
  if (!$('style#rc-css')) document.head.insertAdjacentHTML('beforeend', `<style id="rc-css">${CSS}</style>`);
  U.show(`<div class="game-top"><button class="icon-btn wood-tag" id="rcBack" aria-label="Back to the ${label === 'Map' ? 'map' : 'choices'}"><svg viewBox="-12 -12 24 24" width="20" height="20" aria-hidden="true"><path d="M5 -8 L-5 0 L5 8" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${label}</span></button>
    <div class="gt">${title}</div><div class="wood-chips" id="levelChips"></div></div>${inner}`);
  document.body.classList.add('in-level'); document.body.dataset.place = w.id;
  if ($('#boneChip')) $('#levelChips').appendChild($('#boneChip'));
  $('#rcBack').onclick = onBack;
}
function open(wid) {
  const w = M.world(wid); if (!has(w)) return;
  R = null; if (window.MeadowMusic) window.MeadowMusic.screen('level');
  const lock = M.fullGame.paid(w, 1);
  frame(w, 'Beat your time', `<section class="card rc-card"><h2>Beat your time</h2>
    <p>Answer 10 quick questions, then try to beat your own best time. You can’t lose!</p>
    <div class="rc-runs">${RUNS[wid].map((r, i) => { const b = bestOf(r.id), paid = lock && i > 0;
      return `<button class="rc-run ${b ? 'has' : ''}" data-run="${r.id}">${esc(r.name)}<small>${paid ? 'In the full game' : b ? `Your best: ${nice(b)}` : 'No time yet'}</small></button>`; }).join('')}</div></section>`,
    () => M.worldMap(wid));
  $$('.rc-run').forEach((b, i) => { b.onclick = () => {
    if (lock && i > 0) { U.sfx.wrong(); M.fullGame.box(w); return; }
    U.sfx.pop(); start(wid, b.dataset.run); }; });
  U.say(L.hello);
}
function start(wid, id) {
  const w = M.world(wid), run = RUNS[wid].find(r => r.id === id);
  R = { w, run, qs: run.make(), i: 0, typed: '', tries: 0, wrongs: 0, ms: 0, since: 0, on: false, busy: true, best: bestOf(id) };
  const mine = R;
  frame(w, esc(run.name), `<section class="card rc-card"><div class="rc-go" id="rcGo" role="status">Ready…</div></section>`, leave, 'Stop');
  U.say(L.go);
  const step = (t, ms) => setTimeout(() => { if (R === mine && $('#rcGo')) { $('#rcGo').textContent = t; U.tone(t === 'Go!' ? 880 : 520, .14, 'sine', .12); } }, ms);
  step('Steady…', M.race.wait); step('Go!', M.race.wait * 2);
  setTimeout(() => { if (R === mine && $('#rcGo')) begin(); }, M.race.wait * 3);
}
const elapsed = () => R ? R.ms + (R.on ? performance.now() - R.since : 0) : 0;
const pause = () => { if (R && R.on) { R.ms = elapsed(); R.on = false; } };
const resume = () => { if (R && !R.on && !R.busy && !document.hidden && !$('.modal-bg')) { R.since = performance.now(); R.on = true; } };
function begin() {
  const mine = R;
  frame(R.w, esc(R.run.name), `<section class="card rc-play">
    <div class="rc-top"><span id="rcCount"></span><span>${R.best ? `Best: ${nice(R.best)}` : 'Your first time!'}</span><b id="rcClock" aria-hidden="true">0</b></div>
    <div class="rc-track" aria-hidden="true"><svg class="rc-flag" viewBox="0 0 26 44"><path d="M4 2 V43" stroke="#5C3D1E" stroke-width="4" stroke-linecap="round"/><path d="M5 3 L25 10 L5 18 Z" fill="#E2574C"/></svg>
      ${R.best ? '<span class="rc-best" id="rcBest"></span>' : ''}<div class="rc-dog" id="rcDog">${U.bonnieSVG()}</div></div>
    <div class="rc-sum" id="rcSum"></div><p class="rc-msg" id="rcMsg" role="status"></p>
    <div class="rc-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}<button class="zero" data-n="0">0</button><button class="del" data-n="del" aria-label="Rub out">Rub out</button></div></section>`, leave, 'Stop');
  $$('.rc-pad button').forEach(b => { b.onclick = () => key(b.dataset.n); });
  R.busy = false; resume(); ask();
  const tick = setInterval(() => {
    if (R !== mine || !$('#rcClock')) { clearInterval(tick); if (R === mine) R = null; return; }
    const s = elapsed() / 1000; $('#rcClock').textContent = Math.floor(s);
    if ($('#rcBest')) $('#rcBest').style.left = Math.min(100, 100 * s / R.best) + '%';
  }, 200);
}
function ask() {
  const { q } = R.qs[R.i]; R.typed = ''; R.tries = 0;
  $('#rcCount').textContent = `${R.i + 1} of ${N}`;
  $('#rcDog').style.left = (100 * R.i / N) + '%';
  $('#rcMsg').textContent = '';
  $('#rcSum').innerHTML = q.map(p => p === null ? '<span class="rc-box" id="rcBox"></span>' : `<span>${p}</span>`).join('');
  $('#rcSum').setAttribute('aria-label', q.map(p => p === null ? 'what' : p === '×' ? 'times' : p === '+' ? 'plus' : p === '=' ? 'equals' : p).join(' '));
}
function key(n) {
  if (!R || R.busy || !$('#rcBox')) return;
  const want = String(R.qs[R.i].a), box = $('#rcBox');
  if (n === 'del') { R.typed = R.typed.slice(0, -1); box.textContent = R.typed; return; }
  U.sfx.tap(); box.classList.remove('no');
  R.typed = R.typed === '0' ? n : R.typed + n; box.textContent = R.typed;
  if (R.typed.length < want.length) return; // checked as soon as there are enough digits, so there's no tick to press
  if (R.typed === want) {
    box.classList.add('yes'); U.tone(660 + R.i * 40, .1, 'triangle', .12);
    R.i++; R.busy = true;
    if (R.i >= N) { pause(); $('#rcDog').style.left = '100%'; const mine = R; setTimeout(() => { if (R === mine) finish(); }, 450); return; }
    const mine = R; setTimeout(() => { if (R === mine && $('#rcSum')) { R.busy = false; ask(); } }, 220);
  } else {
    R.tries++; R.wrongs++; R.typed = ''; box.classList.add('no'); box.textContent = '';
    U.tone(300, .1, 'sine', .07);
    $('#rcMsg').textContent = R.tries > 1 ? `It’s ${want}. Tap it in!` : 'Nearly! Try again.';
  }
}
function finish() {
  const { w, run, best } = R, secs = Math.max(1, Math.round(R.ms / 1000)), today = M.today();
  R = null;
  const old = save().times[run.id] || {}, first = !best, beat = !first && secs < best;
  const bones = (old.last === today ? 0 : BONES.FINISH) + (beat ? BONES.BEST : 0);
  const keep = s => { const t = s.times[run.id] || { runs: 0 };
    s.times[run.id] = { best: first || beat ? secs : best, day: first || beat ? today : t.day, runs: t.runs + 1, last: today }; };
  if (bones) U.addBones(bones, $('.rc-play'), beat ? 'best time!' : '', keep); else M.save.mutate(keep);
  U.sfx.fanfare(); if (first || beat) U.confetti(40);
  const line = first ? L.first : beat ? L.best : secs === best ? L.same : L.done;
  U.modal(`${U.bonnieHTML('', 'rcEnd')}<h2>${first ? 'You did it!' : beat ? 'New best time!' : 'You finished!'}</h2>
    <div class="rc-time">${nice(secs)}</div>
    <p>${esc(U.fmt(line))}</p>
    ${first ? '' : `<p class="note">${beat ? `Your best was ${nice(best)}` : `Your best is ${nice(best)}`}</p>`}
    ${bones ? `<p class="earned"><b>${U.boneSVG()} ${bones} bones</b></p>` : ''}
    <div class="btns"><button class="btn green" data-a="again">Go again</button><button class="btn ghost" data-a="pick">Choose another</button><button class="btn ghost" data-a="map">Map</button></div>`,
    a => { if (a === 'again') start(w.id, run.id); else if (a === 'pick') open(w.id); else M.worldMap(w.id); });
  const b = $('#rcEnd'); if (b) { b.style.margin = '0 auto'; U.animate(b, 'happy', 600); }
  U.say(line); M.ranks.check();
}
function leave() {
  const wid = R && R.w.id; if (!wid) return;
  if (!$('#rcSum') || (!R.i && !R.typed && !R.wrongs)) { R = null; open(wid); return; }
  pause();
  U.modal('<h2>Stop this run?</h2><p>The clock is waiting for you.</p><div class="btns"><button class="btn green" data-a="stay">Keep going</button><button class="btn ghost" data-a="go">Stop</button></div>',
    a => { if (a === 'go') { R = null; open(wid); } else setTimeout(resume, 0); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else resume(); });
document.addEventListener('keydown', e => { if (!R || !$('#rcSum') || $('.modal-bg')) return; if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') { e.preventDefault(); key('del'); } });

M.race = { RUNS, N, BONES, wait: 800, has, open, start, nice, best: bestOf, elapsed, state: () => R,
  buttonHTML: w => has(w) ? `<button class="rc-open" id="rcOpen">${WATCH}Beat your time</button>` : '',
  css: () => { if (!$('style#rc-css')) document.head.insertAdjacentHTML('beforeend', `<style id="rc-css">${CSS}</style>`); } };
})();
