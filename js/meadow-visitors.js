/* The daily visitor (1.3): a reason to come back tomorrow.
 *
 * Each day someone is hiding in the bush on the Clubhouse meadow, and only their shadow shows. Finishing Bonnie's Walk
 * or any level brings them out: their card goes in the collector's book, they bring a piece of a treasure map (five
 * pieces open it: BONES for the chest), and then tomorrow's visitor is shown as a shadow with a clue, to guess at.
 *
 * Nothing can be lost by missing a day: a visitor waits in the bush until they have been met, so the shadow a child was
 * shown is always the one they find, and the map only ever gains pieces. One visitor a day; more play that day is
 * just play. Nothing is bought, and no visitor is a matter of luck: they come in the order of VisitorArt.LIST
 * (js/visitor-art.js), every fifth one rare. Once everyone has been met they come again with golden cards.
 *
 * Saved per player as s.visitors = { n: visits so far, last: the day of the last one, cards: { id: { n, day } },
 * show: [ids met but not yet shown to the child] } (checked in normalise(), js/meadow-core.js). The engine calls meet()
 * as a level or walk ends and reveal() once Bonnie has finished talking; if the child has already gone, the reveal waits
 * for the next ending or the Clubhouse (js/proto-hub.js).
 * The reminder ("Someone's left footprints…") is in js/meadow-core.js, REMINDERS.
 */
(() => {
'use strict';
const M = window.Meadow, U = M.ui, A = window.VisitorArt, { esc } = U;
const PIECES = 5, BONES = 15;
const LINES = {
  hiding: "Ooh! Someone's hiding in the bush!",
  how: "Finish a walk or a level, and they'll come out to say hello.",
  look: 'Look! Someone has come to see us!',
  rare: "Wow! That's a rare visitor!",
  gold: 'You get a golden card this time!',
  piece: 'They brought a piece of a treasure map!',
  open: "That's the last piece! The treasure is ours!",
  tomorrow: 'Someone else is coming tomorrow. Can you guess who?',
  next: 'Someone else is here already! Can you guess who?',
  book: 'This is your collector’s book. Every visitor gives you a card!',
  all: 'You have met everyone! Now look for the golden cards.',
};
const hello = v => `It's ${v.name} the ${v.what}!`;
const clue = v => v.clue;

/* ---------- who is here ---------- */
const save = () => M.save.get() || M.save.load();
const data = () => save().visitors;
const byId = id => A.LIST.find(v => v.id === id);
const met = id => (data().cards[id] || {}).n || 0;
// whoever has been met the fewest times, in the order of the list: so anyone new to the list comes next
const next = () => A.LIST.reduce((a, v) => (met(v.id) < met(a.id) ? v : a), A.LIST[0]);
const here = () => data().last !== M.today();
const due = () => data().show.some(byId);
const collected = () => A.LIST.filter(v => met(v.id)).length;
const pieces = (n = data().n) => n % PIECES; // pieces of the map being collected now (0 to 4)
/* A level or a walk has just been finished: today's visitor comes out (once a day). */
function meet() {
  M.save.load(); if (!here()) return null;
  const v = next(), t = M.today();
  M.save.mutate(s => { const d = s.visitors, c = d.cards[v.id]; d.cards[v.id] = { n: (c ? c.n : 0) + 1, day: c ? c.day : t }; d.n++; d.last = t; d.show.push(v.id); });
  return v;
}

/* ---------- drawings ---------- */
const INK = '#5C3D1E';
const star = '<svg viewBox="-12 -12 24 24" class="vz-star" aria-hidden="true"><path d="M0 -10 L3 -3.5 L10 -3 L4.8 2 L6.4 9 L0 5.4 L-6.4 9 L-4.8 2 L-10 -3 L-3 -3.5Z" fill="#F2C14E" stroke="#A67A1A" stroke-width="1.8" stroke-linejoin="round"/></svg>';
const prints = [[16, 62, 14], [36, 50, 24], [60, 46, 8], [82, 36, 20]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${60 + r}) scale(.72)"><ellipse cy="4" rx="7" ry="6"/><circle cx="-7" cy="-5" r="3"/><circle cx="-2.5" cy="-9" r="3"/><circle cx="2.5" cy="-9" r="3"/><circle cx="7" cy="-5" r="3"/></g>`).join('');
const footprints = `<svg viewBox="0 0 100 76" class="vz-prints" aria-hidden="true"><g fill="#7A5232">${prints}</g></svg>`;
// the bush they hide in, 120 wide, its foot at y = 120
const BUSH = `<ellipse cx="60" cy="117" rx="56" ry="7" fill="#3B4A1E" opacity=".18"/><g fill="#3F7A3A"><circle cx="20" cy="101" r="17"/><circle cx="100" cy="101" r="17"/><circle cx="45" cy="94" r="18"/><circle cx="77" cy="94" r="18"/><rect x="10" y="100" width="100" height="18" rx="9"/></g>
  <g fill="#5E9E4E"><circle cx="21" cy="101" r="12.5"/><circle cx="99" cy="101" r="12.5"/><circle cx="45" cy="97" r="14"/><circle cx="76" cy="97" r="14"/><circle cx="61" cy="105" r="11"/></g>
  <g fill="#8CC46A"><circle cx="40" cy="90" r="5"/><circle cx="71" cy="90" r="5.5"/><circle cx="17" cy="96" r="4"/><circle cx="95" cy="96" r="4"/></g>${[[30, 104], [56, 98], [84, 105], [104, 103]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#D9596B"/>`).join('')}`;
// the hiding place on the meadow: 120 x 120 units. With nobody in it there are only footprints leading away
const hideout = () => here() ? `<g class="vz-peek"><g transform="translate(6 -4) scale(.9)">${A.draw(next().id, true)}</g></g>${BUSH}` : `${BUSH}<g fill="#7A5232" transform="translate(4 -34) scale(1.15)">${prints}</g>`;
const hideSVG = v => `<svg viewBox="0 0 120 124" class="vz-hide" aria-hidden="true"><g class="vz-peek">${A.draw(v.id, true)}</g><g transform="translate(0 4)">${BUSH}</g></svg>`;
/* The treasure map, in five torn strips: the ones found are drawn, the others are dashed gaps */
const EDGE = [0, 1, 2, 3, 4, 5].map(i => { const x = 10 + i * 56; return !i || i === 5 ? [[x, 8], [x, 152]] : [[x - 3, 8], [x + 6, 36], [x - 6, 66], [x + 5, 96], [x - 5, 124], [x + 3, 152]]; });
const strip = i => 'M' + [...EDGE[i], ...[...EDGE[i + 1]].reverse()].map(q => q.join(' ')).join('L') + 'Z';
let uid = 0;
function mapSVG(got, { fresh = -1, label = true } = {}) {
  const k = 'vzM' + (++uid), full = got >= PIECES;
  const art = `<rect width="300" height="160" fill="#F3DFB0"/><path d="M0 0H300V160H0Z" fill="none"/><path d="M34 84Q26 44 74 36Q110 16 156 32Q204 14 240 42Q284 60 266 100Q254 138 200 130Q150 148 104 132Q44 134 34 84Z" fill="#BFD98E" stroke="#8FA95C" stroke-width="3"/>
    <path d="M6 22q8 -6 16 0t16 0M250 20q8 -6 16 0t16 0M8 142q8 -6 16 0t16 0M248 146q8 -6 16 0t16 0" stroke="#7FB6C9" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M70 70l12 -22l12 22zM88 70l9 -16l9 16z" fill="#A98B62" stroke="#7E6440" stroke-width="2" stroke-linejoin="round"/><path d="M132 110q12 -14 30 -6t22 12q-26 10 -52 -6z" fill="#8FCBE0" stroke="#5B9DB6" stroke-width="2"/>
    ${[[126, 62], [144, 56], [222, 66], [84, 104]].map(([x, y]) => `<rect x="${x - 2}" y="${y}" width="4" height="10" fill="#8A5A36"/><circle cx="${x}" cy="${y - 4}" r="10" fill="#5E9E4E" stroke="#3F7A3A" stroke-width="2"/>`).join('')}
    <path d="M50 92Q72 116 104 92T170 80T236 104" stroke="#B5482F" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round" fill="none"/><path d="M234 96L250 112M250 96L234 112" stroke="#C4362B" stroke-width="7" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 300 160" class="vz-map${full ? ' full' : ''}" ${label ? `role="img" aria-label="Treasure map: ${got} of ${PIECES} pieces"` : 'aria-hidden="true"'}><defs>${[0, 1, 2, 3, 4].map(i => `<clipPath id="${k}${i}"><path d="${strip(i)}"/></clipPath>`).join('')}</defs>
    ${[0, 1, 2, 3, 4].map(i => i < got ? `<g class="vz-piece${i === fresh ? ' fresh' : ''}"><g clip-path="url(#${k}${i})">${art}</g><path d="${strip(i)}" fill="none" stroke="#B08A4E" stroke-width="2.5" stroke-linejoin="round"/></g>`
      : `<path d="${strip(i)}" fill="#EFE5CE" stroke="#C4AE84" stroke-width="2" stroke-dasharray="6 6"/><text x="${38 + i * 56}" y="89" text-anchor="middle" font-family="Fredoka,system-ui,sans-serif" font-weight="700" font-size="26" fill="#B59C6E">?</text>`).join('')}</svg>`;
}
/* A visitor's card. big: the one on its own; otherwise the one in the book */
function card(v, { big = false, shadow = false, n = met(v.id), cls = '' } = {}) {
  const gold = n > 1, tag = gold ? 'Golden card' : v.rare ? 'Rare' : '';
  return `<div class="vz-card${big ? ' big' : ''}${v.rare ? ' rare' : ''}${gold ? ' gold' : ''}${cls ? ' ' + cls : ''}" style="--tint:${v.tint}">${tag ? `<span class="vz-tag">${star}${tag}</span>` : ''}
    <span class="vz-pic">${A.svg(v.id, shadow)}</span><b class="vz-name">${esc(v.name)}</b><span class="vz-what">${esc(v.what)}</span></div>`;
}

const CSS = `
.vz-bg{position:fixed;inset:0;z-index:130;display:grid;place-items:center;overflow-y:auto;overscroll-behavior:contain;background:rgba(58,45,30,.55);padding:calc(14px + env(safe-area-inset-top)) 14px calc(14px + env(safe-area-inset-bottom));animation:vzFade .2s}
.vz{position:relative;box-sizing:border-box;width:100%;max-width:430px;padding:20px 18px 18px;border-radius:26px;border:3px solid #E5D3B0;background:#FFFBF1;color:#3E2F27;text-align:center;font-family:Fredoka,system-ui,sans-serif;box-shadow:0 8px 0 rgba(60,36,16,.3)}
.vz:focus{outline:none}.vz *{box-sizing:border-box}
.vz h2{margin:0 0 2px;font-size:1.65rem;line-height:1.15;color:#3E2F27}
.vz p{margin:8px auto;max-width:22em;font-family:Andika,system-ui,sans-serif;font-size:1.15rem;line-height:1.35;color:#4A3B2C}
.vz .vz-clue{display:inline-block;margin:8px auto 4px;padding:8px 16px;border-radius:16px;background:#fff;border:2px solid #D9C7A6;font-size:1.25rem}
.vz-stage{margin:10px auto 4px;max-width:330px;padding:12px 10px 0;border-radius:20px;border:3px solid #7FB05E;background:linear-gradient(#BFE6F5 0 46%,#A8D485 46% 62%,#8FC46B 62%);overflow:hidden}
.vz-stage .vz-hide{display:block;width:min(200px,26vh);height:auto;margin:0 auto -2px;overflow:visible}
.vz-peek{animation:vzPeek 3.4s ease-in-out infinite}
@keyframes vzPeek{0%,60%,100%{transform:none}70%{transform:translateY(7px)}80%{transform:translateY(-3px) rotate(1.5deg)}90%{transform:translateY(-3px) rotate(-1.5deg)}}
.vz .vis-eye{transform-box:fill-box;transform-origin:50% 50%;animation:vzBlink 4.2s infinite}
@keyframes vzBlink{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}
.vz-btns{display:grid;gap:12px;margin-top:14px}
.vz-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:8px 20px;border:0;border-radius:16px;background:#4E8B49;color:#fff;font:700 1.25rem Fredoka,system-ui,sans-serif;box-shadow:0 4px 0 #35632F;cursor:pointer;touch-action:manipulation}
.vz-btn.soft{background:#EDC994;color:${INK};box-shadow:0 4px 0 #9A6A3A}
.vz-btn:active{transform:translateY(3px);box-shadow:none}.vz-btn:focus-visible,.vz-slot:focus-visible{outline:4px solid #B88A1E;outline-offset:3px}
.vz-btn .pic{width:1.3em;height:1.3em}
/* the cards */
.vz-card{position:relative;display:flex;flex-direction:column;align-items:center;width:100%;padding:10px 8px 9px;border-radius:18px;border:4px solid #C9A56B;background:#FFFDF6;color:#3E2F27;box-shadow:0 3px 0 rgba(122,78,46,.35)}
.vz-pic{display:block;width:100%;border-radius:11px;background:radial-gradient(circle at 50% 40%,#fff,var(--tint) 75%);overflow:hidden}
.vz-pic svg{display:block;width:100%;height:auto}
.vz-name{margin-top:6px;font-size:1.2rem;line-height:1.1}.vz-what{font-family:Andika,system-ui,sans-serif;font-size:1rem;line-height:1.2;color:#6B5648}
.vz-card.rare{border-color:#E0A62B;background:#FFF6DA}.vz-card.gold{border-color:#D99A15;background:linear-gradient(135deg,#FFE58F,#FFF8DC 45%,#F7CF5B)}
.vz-tag{position:absolute;top:-13px;left:50%;transform:translateX(-50%);z-index:1;display:inline-flex;align-items:center;gap:4px;padding:2px 11px 3px 7px;border-radius:99px;background:#7A4F9E;color:#fff;font:700 1rem/1.3 Fredoka,system-ui,sans-serif;white-space:nowrap}
.vz-card.gold .vz-tag{background:#8A5A10}.vz-star{width:18px;height:18px}
.vz-card.big{max-width:min(250px,34vh);margin:20px auto 6px;border-width:5px;border-radius:24px}.vz-card.big .vz-name{font-size:1.7rem}.vz-card.big .vz-what{font-size:1.2rem}.vz-card.big .vz-tag{top:-17px;font-size:1.1rem}
.vz-card.wait .vz-name,.vz-card.wait .vz-what,.vz-card.wait .vz-tag{visibility:hidden}.vz-card.wait .vz-pic{background:#CFE3B8;animation:vzWob .5s ease-in-out infinite}
.vz-card.out{animation:vzOut .7s cubic-bezier(.3,1.5,.5,1)}
@keyframes vzWob{25%{transform:rotate(-2deg)}75%{transform:rotate(2deg)}}
@keyframes vzOut{0%{transform:scale(.7) rotateY(90deg)}100%{transform:none}}
@keyframes vzFade{from{opacity:0}}
.vz-after.hide{visibility:hidden}
/* the map */
.vz-map{display:block;width:100%;max-width:360px;height:auto;margin:10px auto 4px;overflow:visible}
.vz-piece.fresh{animation:vzDrop .8s cubic-bezier(.3,1.4,.5,1) .25s both;transform-box:fill-box;transform-origin:50% 50%}
@keyframes vzDrop{0%{transform:translateY(-70px) rotate(14deg) scale(1.25);opacity:0}60%{opacity:1}100%{transform:none}}
.vz-won{display:inline-flex;align-items:center;gap:8px;margin:6px auto 0;padding:7px 18px;border-radius:99px;background:#FFE7A8;border:2px solid #B98A12;font-size:1.35rem;font-weight:700}
.vz-won .bone-i{width:1.7em;height:1em;overflow:visible}
/* the book */
.vz-book{position:fixed;inset:0;z-index:125;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:#6F8F5B repeating-linear-gradient(45deg,rgba(255,255,255,.05) 0 12px,transparent 12px 24px);padding:0 12px calc(24px + env(safe-area-inset-bottom));font-family:Fredoka,system-ui,sans-serif;color:#3E2F27}
.vz-book *{box-sizing:border-box}
.vz-bar{position:sticky;top:0;z-index:3;display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 -12px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;background:linear-gradient(#6F8F5B 80%,rgba(111,143,91,0))}
.vz-back{min-height:46px;padding:0 16px 0 24px;border:0;background:#EDC994;color:${INK};font:700 17px Fredoka,system-ui,sans-serif;clip-path:polygon(12px 0,100% 0,100% 100%,12px 100%,0 50%);box-shadow:inset 0 -4px 0 rgba(154,106,58,.55);cursor:pointer}
.vz-back:focus-visible{outline:3px solid #FFE7A8;outline-offset:-5px}
.vz-count{padding:8px 14px;border-radius:10px;background:#FFFBF1;font-size:17px;font-weight:700;white-space:nowrap}
.vz-page{max-width:860px;margin:4px auto 0;padding:18px 14px 22px;border-radius:18px;background:#FFFBF1;border:4px solid #D9C7A6}
.vz-page h2{margin:0 0 4px;text-align:center;font-size:1.7rem}.vz-page>p{margin:0 auto 6px;max-width:28em;text-align:center;font-family:Andika,system-ui,sans-serif;font-size:1.1rem;line-height:1.35}
.vz-grid{list-style:none;margin:20px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:22px 12px}
@media (min-width:700px){.vz-grid{grid-template-columns:repeat(5,1fr)}}
.vz-slot{display:block;width:100%;height:100%;padding:0;border:0;border-radius:18px;background:none;color:inherit;font:inherit;cursor:pointer;touch-action:manipulation}
.vz-slot:active{transform:translateY(2px)}.vz-slot .vz-card{height:100%}
.vz-empty{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;height:100%;min-height:176px;border-radius:18px;border:3px dashed #C4AE84;background:#F6EDD8;color:#7E6A48;font-size:1rem;font-weight:600}
.vz-empty b{font-size:3.2rem;line-height:1}.vz-empty.rare{border-color:#D9A531;background:#FFF3CF}.vz-empty.next svg{width:74%;height:auto}
.vz .sr,.vz-book .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
body.vz-open{overflow:hidden}
@media (max-height:700px){.vz{padding:14px 16px 14px}.vz p{margin:5px auto}.vz-btns{gap:10px;margin-top:10px}.vz-btn{min-height:50px}.vz-card.big{margin-top:18px}}
@media (prefers-reduced-motion:reduce){.vz-bg,.vz-peek,.vz .vis-eye,.vz-card.wait .vz-pic,.vz-card.out,.vz-piece.fresh{animation:none!important}.vz-btn:active,.vz-slot:active{transform:none}}`;
function css() { if (!document.getElementById('vz-css')) document.head.insertAdjacentHTML('beforeend', `<style id="vz-css">${CSS}</style>`); }

/* ---------- a box over the page, the same on every page ---------- */
// the Clubhouse has its own sound button, so its own say() and tone() are used there
const say = t => (typeof window.say === 'function' ? window.say(t) : U.say(t));
const hush = () => U.hush();
const notes = (fs, step = .1, type = 'triangle', vol = .14, len = .2) => fs.forEach((f, i) => (typeof window.tone === 'function' ? window.tone(f, len, type, vol, i * step) : U.tone(f, len, type, vol, 0, i * step)));
let box = null;
function open(html, on, { onEscape } = {}) {
  css(); shut();
  const back = document.activeElement, bg = document.createElement('div'); bg.className = 'vz-bg';
  bg.innerHTML = `<div class="vz" role="dialog" aria-modal="true" aria-labelledby="vzT" tabindex="-1">${html}</div>`;
  document.body.appendChild(bg); document.body.classList.add('vz-open');
  const el = bg.firstElementChild;
  bg.onclick = e => { const b = e.target.closest('[data-v]'); if (b) on(b.dataset.v, el); };
  bg.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); on(onEscape || 'close', el); }
    if (e.key !== 'Tab') return;
    const f = [...el.querySelectorAll('button')].filter(b => b.offsetParent && getComputedStyle(b).visibility !== 'hidden'), a = document.activeElement; if (!f.length) return;
    if (e.shiftKey && (a === f[0] || a === el)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  box = { bg, el, back }; el.focus({ preventScroll: true });
  return el;
}
function shut() { if (!box) return; const { bg, back } = box; box = null; bg.remove(); if (!book.el) document.body.classList.remove('vz-open'); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); }
const btn = (v, label, soft) => `<button class="vz-btn${soft ? ' soft' : ''}" type="button" data-v="${v}">${label}</button>`;
const bookBtn = () => btn('book', `${MeadowArt.pic('book')}My collector’s book`, true);

/* ---------- the bush, tapped ---------- */
function ask({ walk } = {}) {
  M.save.load();
  const v = next(), now = here();
  open(`<h2 id="vzT">${now ? 'Who’s hiding?' : 'Who’s coming tomorrow?'}</h2>
    <div class="vz-stage">${hideSVG(v)}</div><p class="vz-clue">“${esc(clue(v))}”</p>
    <p>${now ? esc(LINES.how) : 'Come back tomorrow to find out!'}</p>
    <div class="vz-btns">${now ? btn('walk', `${MeadowArt.pic('paw-light')}Go for a walk`) + btn('close', 'Pick a game', true) : btn('close', 'See you tomorrow!')}${bookBtn()}</div>`,
    a => { hush(); shut(); if (a === 'book') book(); else if (a === 'walk' && walk) walk(); });
  say(now ? `${LINES.hiding} ${clue(v)} ${LINES.how}` : `${LINES.tomorrow} ${clue(v)}`);
}

/* ---------- the visitor comes out ---------- */
function reveal({ onClose } = {}) {
  M.save.load(); if (!due() || box) return false;
  const d = data(), id = d.show.find(byId), v = byId(id), n = d.n - (d.show.length - 1 - d.show.indexOf(id));
  const times = met(id) - d.show.slice(d.show.indexOf(id) + 1).filter(x => x === id).length;
  const still = U.reduceMotion(), got = pieces(n) || PIECES, full = got === PIECES;
  const el = open(`<h2 id="vzT">Who is it?</h2>${card(v, { big: true, shadow: !still, n: times, cls: still ? '' : 'wait' })}
    <div class="vz-after${still ? '' : ' hide'}"><p>${esc(v.fact)}</p><div class="vz-btns">${btn('hello', `Hello, ${esc(v.name)}!`)}</div></div>`, act, { onEscape: 'on' });
  let step = 'who', out = false;
  const show = () => {
    if (out || !box || box.el !== el) return; out = true;
    el.querySelector('#vzT').textContent = `It’s ${v.name}!`;
    const c = el.querySelector('.vz-card'); c.classList.remove('wait'); if (!still) { c.classList.add('out'); c.querySelector('.vz-pic').innerHTML = A.svg(v.id); }
    el.querySelector('.vz-after').classList.remove('hide');
    notes(v.rare || times > 1 ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047]);
    css2(); U.confetti(v.rare || times > 1 ? 20 : 12);
    say([hello(v), times > 1 ? LINES.gold : v.rare ? LINES.rare : '', v.fact].filter(Boolean).join(' '));
  };
  if (still) show(); else { say(LINES.look); notes([330, 294, 330, 294], .16, 'sine', .08, .1); setTimeout(show, 1500); }
  function act(a) {
    if (step === 'who') { if (!out) { show(); return; } hush(); step = 'map'; mapStep(); return; }
    hush();
    if (step === 'map') { step = 'next'; nextStep(); return; }
    shut(); if (a === 'book') book({ onClose }); else if (due()) reveal({ onClose }); else if (onClose) onClose();
  }
  function swap(html) { el.innerHTML = html; el.parentNode.scrollTop = 0; el.focus({ preventScroll: true }); }
  function mapStep() {
    // shown now: and the chest's bones are given in the same save, so neither can be lost or given twice
    const seen = s => { const i = s.visitors.show.indexOf(id); if (i >= 0) s.visitors.show.splice(i, 1); };
    if (full) U.addBones(BONES, null, '', seen); else M.save.mutate(seen);
    const left = PIECES - got;
    swap(`<h2 id="vzT">${full ? 'The map is finished!' : 'A piece of treasure map!'}</h2><p>${full ? `X marks the spot, and ${esc(v.name)} helped Bonnie dig.` : `${esc(v.name)} found it on the way here.`}</p>${mapSVG(got, { fresh: got - 1 })}
      ${full ? `<div class="vz-won">${U.boneSVG()}${BONES} bones!</div>` : `<p><b>${left} more ${left === 1 ? 'piece' : 'pieces'}</b> and we can find the treasure.</p>`}
      <div class="vz-btns">${btn('on', full ? 'Hooray!' : 'Keep it safe')}</div>`);
    notes(full ? [392, 523, 659, 784, 1047, 1319] : [587, 784], full ? .12 : .1); if (full) U.confetti(24);
    say(full ? LINES.open : LINES.piece);
  }
  function nextStep() {
    const t = next(), now = here();
    swap(`<h2 id="vzT">${now ? 'Someone else is here!' : 'Who’s coming tomorrow?'}</h2><div class="vz-stage">${hideSVG(t)}</div><p class="vz-clue">“${esc(clue(t))}”</p>
      <div class="vz-btns">${btn('close', now ? 'Who could it be?' : 'See you tomorrow!')}${bookBtn()}</div>`);
    notes([392, 440, 392], .2, 'sine', .08, .2);
    say(`${now ? LINES.next : LINES.tomorrow} ${clue(t)}`);
  }
  return true;
}
// the Clubhouse page hasn't the games' style sheet, so the falling confetti's style comes with this
function css2() { if (!document.getElementById('vz-css2')) document.head.insertAdjacentHTML('beforeend', `<style id="vz-css2">.confetti{position:fixed;top:-40px;z-index:135;pointer-events:none;font-size:1.6rem;animation:vzFall linear forwards}@keyframes vzFall{to{transform:translateY(110vh) rotate(540deg)}}</style>`); }

/* ---------- the collector's book ---------- */
function book({ onClose } = {}) {
  css(); M.save.load(); if (book.el) return;
  const d = data(), got = collected(), of = A.LIST.length, soon = next(), p = pieces(), chests = Math.floor(d.n / PIECES), back = document.activeElement;
  const el = document.createElement('div'); el.className = 'vz-book'; el.id = 'vzBook'; el.tabIndex = -1;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'vzBookT');
  el.innerHTML = `<div class="vz-bar"><button class="vz-back" type="button" id="vzBack">Back</button><div class="vz-count">${got} of ${of} cards</div></div>
    <div class="vz-page"><h2 id="vzBookT">${esc(save().name ? save().name + '’s' : 'My')} collector’s book</h2>
      <p>${got === of ? esc(LINES.all) : 'Every visitor gives you a card. One comes each day.'}</p>
      ${mapSVG(p)}<p><b>${PIECES - p} more ${PIECES - p === 1 ? 'piece' : 'pieces'}</b> to the treasure.${chests ? ` ${chests} ${chests === 1 ? 'treasure' : 'treasures'} found so far!` : ''}</p>
      <ul class="vz-grid">${A.LIST.map(v => { const n = met(v.id);
        return n ? `<li><button class="vz-slot" type="button" data-card="${v.id}" aria-label="${esc(`${v.name} the ${v.what}${n > 1 ? `. Golden card, met ${n} times` : v.rare ? '. Rare' : ''}`)}">${card(v)}</button></li>`
          : v === soon ? `<li><div class="vz-empty next${v.rare ? ' rare' : ''}"><span class="sr">${here() ? 'Hiding in the bush now' : 'Coming tomorrow'}</span>${A.svg(v.id, true)}<span aria-hidden="true">${here() ? 'Hiding now!' : 'Tomorrow…'}</span></div></li>`
          : `<li><div class="vz-empty${v.rare ? ' rare' : ''}"><span class="sr">A ${v.rare ? 'rare ' : ''}visitor still to meet</span><b aria-hidden="true">?</b>${v.rare ? '<span aria-hidden="true">Rare</span>' : ''}</div></li>`; }).join('')}</ul></div>`;
  document.body.appendChild(el); document.body.classList.add('vz-open'); book.el = el;
  const close = () => { hush(); el.remove(); book.el = null; document.body.classList.remove('vz-open'); if (back && back.isConnected) back.focus({ preventScroll: true }); if (onClose) onClose(); };
  el.querySelector('#vzBack').onclick = close;
  el.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  el.querySelectorAll('.vz-slot').forEach(b => { b.onclick = () => one(byId(b.dataset.card)); });
  el.focus({ preventScroll: true }); say(got === of ? LINES.all : LINES.book);
}
function one(v) {
  const n = met(v.id);
  open(`<h2 class="sr" id="vzT">${esc(v.name)} the ${esc(v.what)}</h2>${card(v, { big: true })}<p>${esc(v.fact)}</p>${n > 1 ? `<p><b>You have met ${n} times!</b></p>` : ''}<div class="vz-btns">${btn('close', 'Back to my book')}</div>`, () => { hush(); shut(); });
  notes([659, 880], .08, 'sine', .1, .12); say(`${hello(v)} ${v.fact}`);
}

/* Everything Bonnie says here, for tools/make-voice.mjs (the engine adds it to its own list) */
const lines = () => [...Object.values(LINES), ...A.LIST.flatMap(v => [hello(v), clue(v), v.fact])];

M.visitors = { LINES, PIECES, BONES, list: () => A.LIST, here, next, met, due, meet, reveal, ask, book, collected, pieces, hideout, mapSVG, footprints, lines, css, isOpen: () => !!(box || book.el) };
})();
