/* Bonnie's Big Quiz (1.3): ten mixed questions from one game, Maths or Words, opened from the sign on that game's map.
 *
 * For the child: no clock and no hints, and nothing says right or wrong as he goes. Every answer gets the same paw stamp
 * and a kind word, and "Not sure" leaves one for later. At the end Bonnie shows how many he knew on his own, then they
 * look at the others together with all her usual help.
 * For the grown-up: Grown-ups, Maths (or Words) shows the last score by topic, the quizzes before it and which level to
 * play next (panelHTML). It's everyday practice, and nowhere says it is an official test.
 *
 * Which questions: only levels he has finished (a star or more). Until three levels are finished, the first level of
 * every world is added, so a new player has a quiz too; those levels are open to everyone. The ten are shared out between
 * the worlds. Captain's Cove (long reasoning questions) and the "break a ten" blocks are left out.
 *
 * It draws the worlds' own questions, so each world's play() runs as it does in a level. The engine hands every right
 * and wrong answer here while G.quiz is set (see "the Big Quiz" in js/meadow-core.js), and the question is covered in the
 * same moment, so its ticks, crosses and hints are never seen or heard. Going over the missed ones is like a walk.
 *
 * Saved per player as s.quizzes = [{ day, subject, qs: [[world/level, 1 or 0], …] }], newest last, for finished quizzes only.
 * Bones, at the end: 1 for each one he knew and BONUS for finishing, then 1 for each one put right together. After two
 * quizzes of the same game in a day, finishing pays RULES.EXTRA_RUN_BONES instead. Bonnie's lines are Meadow.LINES.quiz.
 */
(() => {
'use strict';
const M = window.Meadow, U = M.ui, { $, $$, esc } = U, L = M.LINES.quiz, run = M.run;
const N = 10, BONUS = 5, ENOUGH = 3, KINDS = ['boxes', 'choice', 'clock', 'purse', 'line', 'build', 'grid'];
const GAMES = { maths: 'Maths', english: 'Words' };
const save = () => M.save.get() || M.save.load();
const keyOf = (w, l) => w.id + '/' + l.id;
const runKey = subject => 'quiz/' + subject;

/* ---------- choosing the questions ---------- */
/* [{ w, levels }]: what this player can fairly be asked. */
function pool(subject) {
  const ws = M.visibleWorlds(subject).filter(w => w.walk !== false), can = (w, l) => !M.fullGame.paid(w, w.levels.indexOf(l)) && (subject !== 'maths' || makes(w, l));
  const done = ws.map(w => ({ w, levels: w.levels.filter(l => M.stars(w.id, l.id) > 0 && can(w, l)) }));
  const few = done.reduce((n, x) => n + x.levels.length, 0) < ENOUGH;
  return done.map(({ w, levels }) => ({ w, levels: few ? w.levels.filter((l, i) => can(w, l) && (i === 0 || levels.includes(l))) : levels })).filter(x => x.levels.length);
}
const fits = q => !!q && KINDS.includes(q.kind) && !q.inter && !q.claim;
function mathsQ(w, l, seen) {
  const types = l.seq ? U.shuffle([...new Set(l.seq)]) : [undefined];
  for (const type of types) for (let n = 0; n < 6; n++) {
    const q = l.make({ eased: false, fresh: true, index: 0, count: N, level: l, world: w, type });
    if (fits(q) && !seen.has(w.id + q.key)) { seen.add(w.id + q.key); return q; }
  }
  return null;
}
const makesMemo = {};
const makes = (w, l) => { const k = keyOf(w, l); return k in makesMemo ? makesMemo[k] : (makesMemo[k] = typeof l.make === 'function' && !!mathsQ(w, l, new Set())); };
function plan(subject) {
  const seen = new Set(), out = [], ws = U.shuffle(pool(subject)).map(x => ({ ...x, levels: U.shuffle(x.levels), at: 0 }));
  // one from each world in turn, and a different level each time round until they've all been used
  for (let lap = 0; lap < 60 && out.length < N && ws.length; lap++) for (const x of ws) {
    if (out.length >= N) break;
    const l = x.levels[x.at++ % x.levels.length];
    let q = null;
    if (l.items) { q = U.shuffle(l.items).find(it => !seen.has(it)) || null; if (q) seen.add(q); } else q = mathsQ(x.w, l, seen);
    if (q) out.push({ w: x.w, l, q });
  }
  return U.shuffle(out);
}
/* A maths question's picture changes as he works on it (coins in the purse, the clock's hands). Keep a copy, so the same
   question starts afresh when they look at it together. Its help holds on to these same objects, so they are refilled. */
const plain = v => Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)])) : v;
const keep = q => ({ q, all: { ...q }, vis: plain(q.vis), counts: plain(q.counts) });
function afresh({ q, all, vis, counts }) {
  Object.keys(q).forEach(k => { if (!(k in all)) delete q[k]; }); Object.assign(q, all);
  [['vis', vis], ['counts', counts]].forEach(([k, was]) => { const o = q[k]; if (!o || typeof o !== 'object') return; Object.keys(o).forEach(x => { if (!(x in was)) delete o[x]; }); Object.assign(o, plain(was)); });
}

/* ---------- the screens ---------- */
const CHEV = '<svg viewBox="-12 -12 24 24" width="20" height="20" aria-hidden="true"><path d="M7 -8 L-5 0 L7 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CSS = `
.qz-card{max-width:620px;margin:0 auto;padding:22px 20px 24px;text-align:center}
.qz-card .bonnie{margin:0 auto}
.qz-card h1,.qz-card h2{font-size:1.9rem;margin:6px 0}
.qz-card p{font-family:var(--font-read);font-size:1.25rem;line-height:1.45;margin:8px auto;max-width:25em}
.qz-card .btns{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-top:18px}
.qz-rules{list-style:none;display:grid;gap:10px;margin:14px auto;padding:0;max-width:23em;text-align:left;font-family:var(--font-read);font-size:1.2rem;line-height:1.35}
.qz-rules li{display:grid;grid-template-columns:40px minmax(0,1fr);align-items:center;gap:12px;padding:10px 14px;border-radius:16px;background:#fff;border:2px solid var(--card-edge);color:#3B2A1A}
.qz-rules svg{width:36px;height:36px}
.qz-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0 2px 10px}
.qz-n{font:700 1.15rem var(--font-ui);color:#3B2A1A;background:var(--card);border:2px solid var(--card-edge);border-radius:12px;padding:6px 14px}
.qz-row .btn{min-height:46px}
.qz-stage{position:relative}
.qz-stage.in .game-main{visibility:hidden}
.qz-stage.in .game-main *{visibility:hidden!important;transition:none!important}
.qz-in{position:absolute;left:0;right:0;top:0;z-index:5;display:none;justify-items:center;gap:8px;max-width:420px;margin:0 auto;padding:26px 20px;background:var(--card);border:2px solid var(--card-edge);border-radius:24px;text-align:center;font-family:var(--font-read);font-size:1.4rem;font-weight:700;color:#3B2A1A}
.qz-stage.in .qz-in{display:grid}
.qz-in svg{width:96px;height:96px;animation:qzStamp .35s cubic-bezier(.3,1.5,.5,1)}
@keyframes qzStamp{from{transform:scale(1.8) rotate(-20deg);opacity:0}}
/* no help while he's being asked: the worlds' own hint buttons, lesson cards and "how it works" tips stay away */
.qz-stage.asking :is(#mmAsk,#askBtn,.ladder,.sp-teach,#tipBtn,#blend,.trail,.tip){display:none!important}
.qz-paws{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:330px;margin:12px auto}
.qz-paws span{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:#FFF3C9;border:3px solid #E0B040}
.qz-paws span.later{background:#fff;border-color:#CBB48E;border-style:dashed}
.qz-paws svg{width:34px;height:34px}
.qz-score{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 20px;font:700 1.2rem var(--font-ui);color:#3B2A1A}
.qz-score span{display:inline-flex;align-items:center;gap:8px}
@media (max-width:560px){
  .qz-card{padding:16px 14px 18px}.qz-card h1,.qz-card h2{font-size:1.6rem}.qz-card .bonnie{width:104px;height:104px}
  .qz-rules{font-size:1.1rem;gap:8px}.qz-rules li{padding:8px 12px}
  .qz-row{margin-bottom:8px}.qz-n{font-size:1.05rem;padding:5px 11px}
  .qz-paws span{width:48px;height:48px}.qz-paws svg{width:28px;height:28px}
}
@media (prefers-reduced-motion:reduce){.qz-in svg{animation:none}}`;
const say = line => U.say(line);

function frame(subject, title, place, inner, onBack) {
  if (!$('style#qz-css')) document.head.insertAdjacentHTML('beforeend', `<style id="qz-css">${CSS}</style>`);
  U.show(`<div class="game-top"><button class="icon-btn wood-tag" id="qzBack" aria-label="Back to the map">${CHEV}<span>Map</span></button>
    <div class="gt">${esc(title)}</div><div class="pips" id="pips" aria-hidden="true"></div><div class="wood-chips" id="levelChips"></div></div>${inner}`);
  document.body.classList.add('in-level'); document.body.dataset.place = place;
  if ($('#boneChip')) $('#levelChips').appendChild($('#boneChip'));
  $('#qzBack').onclick = onBack;
}
const home = () => { run.set(null); M.home(); };
const centre = id => { const b = $('#' + id); if (b) { b.style.margin = '0 auto'; b.onclick = () => say(U.tickle(b)); U.animate(b, 'happy', 600); } };

/* The title card: what a quiz is, before anything starts. */
function open(subject) {
  M.save.load(); run.set(null);
  if (window.MeadowMusic) window.MeadowMusic.screen('level'); // quiet, like every question screen
  const first = (pool(subject)[0] || {}).w;
  frame(subject, 'Big Quiz', first ? first.id : '', `<section class="card qz-card">${U.bonnieHTML('', 'qzBonnie')}
    <h1>Bonnie’s Big Quiz</h1>
    <ul class="qz-rules"><li>${MeadowArt.pic(subject === 'maths' ? 'sums' : 'book')}<span>Ten ${GAMES[subject]} questions.</span></li>
      <li>${MeadowArt.pic('sun')}<span>No clock, so there’s no rush.</span></li>
      <li>${MeadowArt.pic('paw')}<span>Not sure? Leave it. We’ll look at it together at the end.</span></li></ul>
    <div class="btns"><button class="btn green" id="qzGo">Start the quiz</button></div></section>`, home);
  centre('qzBonnie');
  $('#qzGo').onclick = () => { U.sfx.pop(); start(subject); };
  say(L.hello);
}

/* What the engine needs to know about a run of questions (the same things as a walk's). */
const state = (list, more) => ({ plan: list, w: list[0].w, L: list[0].l, li: 0, i: 0, count: list.length, items: null, mistakes: 0, helps: 0, answerBones: 0, askBones: 0, asked: false,
  tiers: [0, 0, 0, 0, 0], eased: 0, done: false, counted: true, extraBones: 0, streakBones: 0, warmN: 0, warm: 0, tier: 0, qTier: 0, hints: [], busy: false, ...more });

function start(subject) {
  const list = M.quiz.pick(subject); if (!list.length) return home();
  list.forEach(p => { if (!p.l.items) p.kept = keep(p.q); });
  const G = state(list, { key: runKey(subject), extra: M.runsToday(runKey(subject)) >= M.RULES.NORMAL_RUNS_PER_DAY, step: ask,
    quiz: { subject, got: [], mute: false, answer } });
  run.set(G);
  frame(subject, 'Big Quiz', G.w.id, `<div class="qz-row"><span class="qz-n" id="qzN" role="status"></span><button class="btn small ghost" id="qzSkip">Not sure</button></div>
    <div class="qz-stage asking" id="qzStage"><div id="qzQ"></div><div class="qz-in" role="status"><span aria-hidden="true">${MeadowArt.pic('paw')}</span><span id="qzSaid"></span></div></div>`, leave);
  $('#qzSkip').onclick = () => { if (run.get() === G && !G.busy) answer(false, true); };
  ask();
}
/* Draw the question the run is on, in its own world's screen. */
function draw(G, help) {
  const p = G.plan[G.i], full = p.w.layout === 'full';
  Object.assign(G, { w: p.w, L: p.l, q: p.q, tier: 0, qTier: 0, busy: false, hints: [], qWarm: false });
  if (p.kept) afresh(p.kept);
  document.body.dataset.place = p.w.id;
  $('#qzN').textContent = `Question ${G.i + 1} of ${G.count}`;
  run.shown();
  $('#qzQ').innerHTML = `<div class="game-main ${full ? 'full' : ''}"><section class="card play-card" id="area"></section>${full ? '' : run.dock(p.w)}</div>`;
  if (!full) { $('#gameBonnie').onclick = help ? run.askBonnie : () => say(U.tickle($('#gameBonnie'))); $('#askBtn').onclick = run.askBonnie; }
  run.pips();
  (p.l.play || p.w.play)(p.q, run.ctx());
}
function ask() {
  const G = run.get(); if (!G || !$('#qzStage')) return;
  if (G.i >= G.count) return finish();
  G.quiz.mute = false;
  $('#qzStage').classList.remove('in'); $('#qzSkip').disabled = false;
  draw(G, false);
}
/* An answer, right or wrong, or "Not sure". The first one counts, and they all look and sound the same. */
function answer(ok, skipped) {
  const G = run.get(), Z = G.quiz; if (G.busy || G.done) return false;
  G.busy = true;
  Z.got.push(ok ? 1 : 0);
  const n = Z.got.length, line = n === G.count ? '' : n === G.count - 1 ? L.last : n === G.count / 2 ? L.half : skipped ? L.skip : L.next[n % L.next.length];
  $('#qzSaid').textContent = line || 'All done!';
  $('#qzStage').classList.add('in'); $('#qzSkip').disabled = true;
  $$('.mm-numpop').forEach(x => x.remove()); // (maths throws the right numbers in the air)
  U.hush(); U.sfx.snap();
  if (line) say(line);
  Z.mute = true; // the world is still finishing this answer: its clue isn't spoken
  // never sooner than 1.3s: a world may still be tidying its question away for about a second
  setTimeout(() => U.whenQuiet(() => { if (run.get() === G && !G.done) { G.i++; ask(); } }), M.quiz.wait);
  return true;
}

/* ---------- the end ---------- */
const band = (right, all) => right === all ? 'all' : right >= all * .7 ? 'most' : right >= all * .4 ? 'some' : 'few';
function finish() {
  const G = run.get(), Z = G.quiz, right = Z.got.filter(Boolean).length, missed = G.plan.filter((_, i) => !Z.got[i]);
  G.done = true; G.busy = true; Z.mute = false; U.hush();
  if (M.visitors) M.visitors.meet();
  const bones = G.extra ? M.RULES.EXTRA_RUN_BONES : right + BONUS, key = G.key;
  const keepIt = s => {
    s.quizzes.push({ day: M.today(), subject: Z.subject, qs: G.plan.map((p, i) => [keyOf(p.w, p.l), Z.got[i]]) });
    if (!G.extra) M.countRun(s, key);
  };
  const line = L.end[band(right, G.count)];
  frame(Z.subject, 'Big Quiz', G.w.id, `<section class="card qz-card" id="qzEnd">${U.bonnieHTML('', 'qzBonnie')}
    <h2>You finished the Big Quiz!</h2>
    <div class="qz-paws" aria-hidden="true">${Z.got.map(x => `<span class="${x ? '' : 'later'}">${MeadowArt.pic(x ? 'star' : 'lens')}</span>`).join('')}</div>
    <div class="qz-score">${right ? `<span>${MeadowArt.pic('star')} ${right} you knew</span>` : ''}${missed.length ? `<span>${MeadowArt.pic('lens')} ${missed.length} to look at together</span>` : ''}</div>
    <p>${esc(U.fmt(line))}</p>
    <p class="earned"><b>${U.boneSVG()} ${bones} bones</b></p>
    <div class="btns">${missed.length ? `<button class="btn green" id="qzLook">Look at ${missed.length === 1 ? 'it' : 'them'} together</button>` : ''}
      <button class="btn ${missed.length ? 'ghost' : 'green'}" id="qzMap">${GAMES[Z.subject]} map</button></div></section>`, home);
  U.addBones(bones, $('#qzEnd'), '', keepIt);
  U.confetti(40); U.sfx.fanfare(); centre('qzBonnie');
  say(line);
  if ($('#qzLook')) $('#qzLook').onclick = () => { U.sfx.pop(); together(Z.subject, missed, G.extra); };
  $('#qzMap').onclick = home;
  if (!missed.length) run.endCards(); // otherwise today's visitor waits until they've looked at the others
}
/* The missed ones again, with all of Bonnie's help. Like a walk: a wrong answer just brings more help, and nothing is marked. */
function together(subject, list, extra) {
  const G = state(list, { key: runKey(subject), extra, walk: true, step: () => { if (G.i >= G.count) lookedAt(subject, G); else draw(G, true); } });
  run.set(G);
  frame(subject, 'Together', G.w.id, `<div class="qz-row"><span class="qz-n" id="qzN" role="status"></span></div><div class="qz-stage" id="qzStage"><div id="qzQ"></div></div>`, leave);
  $('#qzQ').innerHTML = `<section class="card qz-card">${U.bonnieHTML('', 'qzBonnie')}<p>${esc(L.look)}</p></section>`;
  $('#qzN').textContent = `${list.length} to look at`;
  centre('qzBonnie'); say(L.look);
  setTimeout(() => U.whenQuiet(() => { if (run.get() === G && !$('#area')) G.step(); }), M.quiz.wait);
}
function lookedAt(subject, G) {
  G.done = true; G.busy = true; U.hush();
  const bones = G.answerBones + G.askBones + G.streakBones;
  frame(subject, 'Together', G.w.id, `<section class="card qz-card" id="qzEnd">${U.bonnieHTML('', 'qzBonnie')}<h2>You worked them all out!</h2>
    <p>${esc(U.fmt(L.looked))}</p>${bones ? `<p class="earned"><b>${U.boneSVG()} ${bones} more ${bones === 1 ? 'bone' : 'bones'}</b></p>` : ''}
    <div class="btns"><button class="btn green" id="qzMap">${GAMES[subject]} map</button></div></section>`, home);
  U.confetti(40); U.sfx.fanfare(); centre('qzBonnie'); say(L.looked);
  $('#qzMap').onclick = home;
  run.endCards();
}
function leave() {
  const G = run.get(); if (!G || G.done || (!G.i && !G.walk && !G.busy)) return home();
  if (!G.quiz) return home(); // looking at the missed ones: the quiz is already finished and saved
  if ($('.modal-bg')) return;
  U.modal(`${U.bonnieHTML('small', 'qzStop')}<h2>Stop the quiz?</h2><p>${esc(L.stop.replace(/^Stop the quiz\? /, ''))}</p>
    <div class="btns"><button class="btn green" data-a="stay">${MeadowArt.pic('paw-light')} Keep going</button><button class="btn ghost" data-a="go">Stop</button></div>`, a => { if (a === 'go') home(); });
  const b = $('#qzStop'); if (b) b.style.margin = '0 auto';
  if (!G.quiz.mute) say(L.stop);
}

/* ---------- for the grown-up ---------- */
const nameOf = key => { const [wid, lid] = key.split('/'), w = M.world(wid), i = w ? w.levels.findIndex(l => l.id === lid) : -1; return i < 0 ? null : { w, i, l: w.levels[i] }; };
const quizzes = subject => (save().quizzes || []).filter(q => q.subject === subject);
const scoreOf = q => q.qs.filter(x => x[1]).length;
/* By topic (world), in the map's order: [{ w, right, all }] */
function topics(list) {
  const t = {};
  list.forEach(q => q.qs.forEach(([k, ok]) => { const n = nameOf(k); if (!n) return; const x = t[n.w.id] || (t[n.w.id] = { w: n.w, right: 0, all: 0 }); x.all++; x.right += ok; }));
  return M.worlds().filter(w => t[w.id]).map(w => t[w.id]);
}
/* Which level to play next: the one missed most in the last three quizzes (the newest counts double, and the earlier level
   wins a tie, because the later ones build on it). Nothing missed: the next level that isn't finished yet. */
function next(subject) {
  const list = quizzes(subject).slice(-3); if (!list.length) return null;
  const miss = {};
  list.forEach((q, i) => q.qs.forEach(([k, ok]) => { if (!ok) miss[k] = (miss[k] || 0) + (i === list.length - 1 ? 2 : 1); }));
  const worst = Object.entries(miss).map(([k, n]) => ({ n, at: nameOf(k) })).filter(x => x.at).sort((a, b) => b.n - a.n || a.at.i - b.at.i)[0];
  if (worst) return { ...worst.at, why: 'missed' };
  for (const w of M.visibleWorlds(subject)) { const i = w.levels.findIndex((l, j) => !M.stars(w.id, l.id) && M.levelUnlocked(w, j) && !M.fullGame.paid(w, j)); if (i >= 0) return { w, i, l: w.levels[i], why: 'new' }; }
  return null;
}
const dateOf = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
function panelHTML(subject) {
  const list = quizzes(subject), last = list[list.length - 1], before = list.slice(0, -1).reverse().slice(0, 10), n = next(subject);
  const about = `<p class="note">Ten questions from the ${GAMES[subject]} levels ${esc(U.fmt('{N}'))} has finished, with no clock and no hints. The sign is on the ${GAMES[subject]} map. It’s everyday practice, not an official test.</p>`;
  if (!last) return `<section class="qz-panel"><h3>Bonnie’s Big Quiz</h3>${about}<p>No ${GAMES[subject]} quiz finished yet.</p></section>`;
  return `<section class="qz-panel"><h3>Bonnie’s Big Quiz</h3>${about}
    <p><b>Last quiz: ${scoreOf(last)} out of ${last.qs.length}</b> on ${dateOf(last.day)}</p>
    <div class="log-wrap"><table class="log"><thead><tr><th>Topic</th><th>Right first time</th></tr></thead><tbody>${topics([last]).map(t => row(esc(t.w.name), `${t.right} of ${t.all}`)).join('')}</tbody></table></div>
    ${n ? `<p><b>Play next:</b> ${esc(n.w.name)}, level ${n.i + 1}: ${esc(n.l.name)}. ${n.why === 'missed' ? (list.length > 1 ? 'It was missed most in the latest quizzes.' : 'One of its questions was missed.') : 'Nothing was missed lately, so this is the next one to finish.'}</p>` : ''}
    ${before.length ? `<h4>Quizzes before that</h4><ul class="week-list">${before.map(q => `<li>${dateOf(q.day)}: <b>${scoreOf(q)} out of ${q.qs.length}</b></li>`).join('')}</ul>` : ''}</section>`;
}

const ROSETTE = '<svg viewBox="-16 -16 32 34" aria-hidden="true"><path d="M-7 5 L-10 17 L-4 14 L0 18 L1 7 Z M7 5 L10 17 L4 14 L0 18 L-1 7 Z" fill="#D9596B" stroke="#8E2F40" stroke-width="1.6" stroke-linejoin="round"/><circle cy="-2" r="12" fill="#F2C14E" stroke="#8A6512" stroke-width="2"/><circle cy="-2" r="8" fill="#FFF6E2"/><path d="M-3 -4.5 Q-3 -7.5 0 -7.5 Q3.2 -7.5 3.2 -4.8 Q3.2 -2.8 0 -1.4 V.4" fill="none" stroke="#5C3D1E" stroke-width="2" stroke-linecap="round"/><circle cy="3.4" r="1.3" fill="#5C3D1E"/></svg>';
M.quiz = { N, BONUS, ENOUGH, wait: 1300, ICON: ROSETTE, pool, plan, pick: plan, // pick: the tests hand in their own ten
   open, start, next, topics, panelHTML, band, fits };
})();
