/* Tap the scenery (30 December 2026, 1.3 polish): the whole meadow answers little fingers.
 *
 * On the Clubhouse, the maps, the level maps and the "What's your name?" screen, tapping the drawing itself does
 * something small and quick: grass grows a flower (up to 12 stay, so a child can plant their own), water splashes and a
 * fish leaps, trees drop leaves and sometimes a squirrel or a bird looks out, flower beds send up a bee or a butterfly,
 * clouds rain, the sun says hello, paths show paw prints, sand hides a shell. On a level's "well done" box the stars
 * ring and Bonnie can be tickled.
 *
 * - Places, signs and buttons always win: this only hears taps that nothing else wanted. A drag of the map isn't a tap.
 * - Never on a question screen, where nothing should pull a child away (the same rule as the Easter eggs).
 * - Left out of VoiceOver and the keyboard: it's a bonus, never something to find to get on. No bones, nothing saved.
 * - With Reduce Motion the pictures fade in and out instead of moving. Sounds follow the page's own sound setting.
 */
(function () {
  if (!window.ProtoArt || !window.Meadow || !window.MeadowArt) return;
  const C = window.ProtoArt.C, ui = Meadow.ui, STAGE = '.ph-stage, .pm-stage, .pl-head, .pl-stage', KEEP = 12;
  const pickOf = a => a[Math.floor(Math.random() * a.length)], jit = n => (Math.random() - .5) * n;
  // the Clubhouse page has its own sound button and its own tone()
  const note = (f, d = .1, type = 'sine', vol = .07, delay = 0) => { try { if (document.body.classList.contains('ph-on') && typeof window.tone === 'function') window.tone(f, d, type, vol, delay); else ui.tone(f, d, type, vol, 0, delay); } catch (e) {} };
  const tune = (fs, d, type, vol, gap = .08) => fs.forEach((f, i) => note(f, d, type, vol, i * gap));

  /* What was tapped, from the colours the drawings are made of (the kit's own palette). */
  const KIND = {}, put = (kind, list) => list.forEach(c => { KIND[String(c).toLowerCase()] = kind; });
  put('grass', [C.meadow, C.meadowLt, C.meadowDk, C.midHill]);
  put('hill', [C.farHill, C.farHill2]);
  put('water', [C.water, C.waterDk, C.waterLt, '#4E9FC9', '#BFE3F5', '#8CCBE6']);
  put('tree', [C.leaf, C.leafLt, C.leafDk, C.leafDeep]);
  put('path', [C.path, C.pathEdge, C.pathLt]);
  put('sand', [C.sand, C.sandDk, C.sandLt]);
  put('stone', [C.stone, C.stoneDk, C.stoneLt]);
  put('flower', C.flowers.slice(1).concat(['#F6B3CA', '#EE9ABB', '#F7C1D6']));
  function kindOf(el) {
    for (let e = el, i = 0; e && e.getAttribute && i < 3; e = e.parentNode, i++) {
      const f = (e.getAttribute('fill') || '').toLowerCase(), s = (e.getAttribute('stroke') || '').toLowerCase();
      if (/hubsky/.test(f)) return 'sky';
      if (e.tagName === 'circle' && +e.getAttribute('r') >= 24 && +e.getAttribute('cy') < 140) return 'sun';
      if ((f === '#fff' || f === '#ffffff') && e.tagName === 'g') return 'cloud';
      if (f && f !== 'none' && KIND[f]) return KIND[f];
      if ((!f || f === 'none') && KIND[s]) return KIND[s];
      if (f && f !== 'none') return 'other';
    }
    return 'other';
  }

  const still = [], counts = {};
  function pop(at, pic, move, { dx = 0, dy = 0, size = 34, ms = 1500, delay = 0, keep = false, flip = false } = {}) {
    setTimeout(() => {
      if (!at.box.isConnected) return;
      const d = document.createElement('div'); d.className = `mt mt-${move}${keep ? ' mt-keep' : ''}`; d.setAttribute('aria-hidden', 'true');
      d.style.cssText = `left:${(at.x + dx * at.u).toFixed(1)}px;top:${(at.y + dy * at.u).toFixed(1)}px;font-size:${(size * at.u).toFixed(1)}px;--dx:${(flip ? -1 : 1)};--tilt:${jit(16).toFixed(0)}deg`;
      d.innerHTML = MeadowArt.pic(pic); at.box.appendChild(d);
      if (keep) { still.push(d); while (still.length > KEEP) { const old = still.shift(); old.classList.add('mt-bye'); setTimeout(() => old.remove(), 500); } }
      else setTimeout(() => d.remove(), ms);
    }, delay);
  }
  const every = (k, n) => (counts[k] = (counts[k] || 0) + 1) % n === 0;
  const DO = {
    grass(at) {
      pop(at, pickOf(['daisy', 'tulip', 'sunflower', 'blossom', 'daisy', 'tulip']), 'grow', { keep: true, size: 32 + Math.random() * 10 }); tune([523, 659, 784], .09, 'sine', .07, .06);
      if (every('grass', 5)) pop(at, pickOf(['butterfly', 'ladybird', 'bee', 'bunny']), 'hop', { dx: 26, dy: -4, delay: 350, size: 32, flip: Math.random() > .5 });
    },
    flower(at) { const f = Math.random() > .5; pop(at, pickOf(['bee', 'butterfly']), 'fly', { dy: -8, flip: f, ms: 1900 }); tune([880, 988, 880, 988, 1047], .06, 'triangle', .05, .06); },
    tree(at) {
      for (let i = 0; i < 4; i++) pop(at, pickOf(['leaf', 'leaf', 'leaves']), 'fall', { dx: jit(56), dy: jit(18), size: 20, delay: i * 90, flip: i % 2 });
      note(320, .12, 'triangle', .05); note(260, .14, 'triangle', .05, .1);
      if (every('tree', 3)) { pop(at, pickOf(['squirrel', 'bird', 'apple']), 'peek', { dy: -14, size: 36, delay: 260, ms: 1700 }); tune([1200, 1500, 1300], .06, 'sine', .05, .07); }
    },
    water(at) { pop(at, 'splash', 'splash', { size: 38, ms: 900 }); note(700, .08, 'sine', .06); note(420, .12, 'sine', .06, .07);
      if (every('water', 2)) { pop(at, pickOf(['fish', 'fish', 'duck', 'frog']), 'leap', { size: 36, delay: 200, flip: Math.random() > .5 }); tune([523, 784, 1047], .07, 'sine', .06); } },
    sky(at) { pop(at, pickOf(['bird', 'kite', 'plane', 'bird']), 'fly', { ms: 1900, flip: true }); tune([1568, 2093, 1760], .06, 'sine', .05, .07); },
    cloud(at) { for (let i = 0; i < 3; i++) pop(at, 'rain', 'fall', { dx: jit(50), size: 24, delay: i * 120 }); tune([988, 880, 784], .07, 'sine', .05, .12); },
    sun(at) { pop(at, document.body.dataset.theme === 'night' ? 'moon' : 'sun', 'spin', { size: 54 }); tune([523, 659, 784, 1047], .1, 'sine', .07); },
    hill(at) { pop(at, pickOf(['bunny', 'sheep', 'fox', 'pony']), 'peek', { ms: 1700 }); tune([440, 554], .1, 'triangle', .06); },
    path(at) { [0, 1, 2].forEach(i => pop(at, 'paw', 'fade', { dx: i * 20 - 20, dy: i % 2 ? -8 : 4, size: 18, delay: i * 130 })); tune([392, 440, 494], .06, 'triangle', .06, .13); },
    sand(at) { pop(at, pickOf(['fossil', 'coin', 'bone']), 'peek', { size: 30, ms: 1700 }); tune([330, 392, 523], .08, 'triangle', .06); },
    stone(at) { pop(at, pickOf(['snail', 'ladybird', 'worm']), 'peek', { size: 28, ms: 1700 }); note(300, .08, 'square', .03); note(360, .08, 'square', .03, .09); },
    other(at) { pop(at, 'sparkle', 'spin', { size: 30, ms: 1000 }); tune([784, 1047], .08, 'sine', .06); },
  };

  document.addEventListener('click', e => {
    if (e.defaultPrevented || !e.target.closest) return;
    const star = e.target.closest('.stars-big span');
    if (star) { const i = [...star.parentNode.children].indexOf(star); star.classList.remove('mt-ring'); void star.offsetWidth; star.classList.add('mt-ring'); note([523, 659, 784][i] || 523, .25, 'sine', .1); note([1047, 1319, 1568][i] || 1047, .2, 'sine', .05, .05); return; }
    const end = e.target.closest('#endBonnie');
    if (end && !end.onclick) { ui.animate(end, 'giggle', 900); ui.sfx.giggle(); ui.hearts(end); return; }
    if (document.body.classList.contains('in-level') || e.target.closest('button, a, input, [role="button"], [data-w]')) return;
    const box = e.target.closest(STAGE); if (!box || !e.target.closest('svg')) return;
    // the drawing is in layers: the live one on top (Bonnie, the signs' lines) is mostly see-through, so look down through it
    const hit = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.ownerSVGElement && box.contains(x)); if (!hit) return;
    const r = box.getBoundingClientRect(), k = r.width / box.offsetWidth || 1; // the map's own zoom
    DO[kindOf(hit)]({ box, x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k, u: Math.min(1.35, Math.max(1, innerWidth / 640)) / k });
  });

  const css = document.createElement('style'); css.id = 'mt-css';
  css.textContent = `
  .mt{position:absolute;z-index:1;pointer-events:none;line-height:0;width:1em;height:1em;margin:-.5em 0 0 -.5em}
  .mt .pic{width:1em;height:1em;display:block;vertical-align:0}
  .mt-grow{margin-top:-.92em;transform-origin:50% 100%;transform:rotate(var(--tilt));animation:mtGrow .55s cubic-bezier(.3,1.7,.5,1) both}
  .mt-bye{opacity:0;transition:opacity .45s;animation:none}
  .mt-hop{animation:mtHop 1.5s ease-in-out both}.mt-fly{animation:mtFly 1.9s ease-in both}.mt-fall{animation:mtFall 1.4s ease-in both}
  .mt-peek{animation:mtPeek 1.6s ease-in-out both}.mt-splash{animation:mtSplash .8s ease-out both}.mt-leap{animation:mtLeap 1.1s ease-in-out both}
  .mt-spin{animation:mtSpin 1s ease-out both}.mt-fade{animation:mtFade 1.4s ease-in-out both}
  .stars-big span.mt-ring{animation:mtRing .6s ease-out}
  .stars-big span{cursor:pointer}
  @keyframes mtGrow{from{transform:rotate(0) scale(.2,0)}to{transform:rotate(var(--tilt)) scale(1)}}
  @keyframes mtHop{0%{opacity:0;transform:scaleX(var(--dx)) scale(.4)}15%{opacity:1}30%{transform:translate(calc(var(--dx)*.4em),-.7em) scaleX(var(--dx))}50%{transform:translate(calc(var(--dx)*.8em),0) scaleX(var(--dx))}70%{transform:translate(calc(var(--dx)*1.2em),-.7em) scaleX(var(--dx))}90%{opacity:1}100%{opacity:0;transform:translate(calc(var(--dx)*1.7em),0) scaleX(var(--dx))}}
  @keyframes mtFly{0%{opacity:0;transform:scaleX(var(--dx)) scale(.4)}12%{opacity:1}35%{transform:translate(calc(var(--dx)*-1.4em),-1em) scaleX(var(--dx))}65%{transform:translate(calc(var(--dx)*-2.4em),-1.2em) scaleX(var(--dx))}85%{opacity:1}100%{opacity:0;transform:translate(calc(var(--dx)*-4.6em),-3em) scaleX(var(--dx))}}
  @keyframes mtFall{0%{opacity:0}12%{opacity:1}80%{opacity:1}100%{opacity:0;transform:translate(calc(var(--dx)*.8em),3.4em) rotate(calc(var(--dx)*150deg))}}
  @keyframes mtPeek{0%{opacity:0;transform:translateY(.5em) scale(.3)}22%{opacity:1;transform:translateY(-.15em) scale(1.08)}35%,78%{opacity:1;transform:none}100%{opacity:0;transform:translateY(.5em) scale(.4)}}
  @keyframes mtSplash{0%{opacity:0;transform:scale(.3)}30%{opacity:1;transform:scale(1.1)}100%{opacity:0;transform:scale(1.35)}}
  @keyframes mtLeap{0%{opacity:0;transform:scaleX(var(--dx)) rotate(40deg)}15%{opacity:1}50%{transform:translate(calc(var(--dx)*-.7em),-1.6em) scaleX(var(--dx))}88%{opacity:1}100%{opacity:0;transform:translate(calc(var(--dx)*-1.4em),0) scaleX(var(--dx)) rotate(-40deg)}}
  @keyframes mtSpin{0%{opacity:0;transform:scale(.3) rotate(-90deg)}40%{opacity:1;transform:scale(1.15)}75%{opacity:1;transform:none}100%{opacity:0;transform:scale(.8)}}
  @keyframes mtFade{0%,100%{opacity:0}25%,70%{opacity:.9}}
  @keyframes mtRing{0%{transform:none}35%{transform:scale(1.35) rotate(-14deg)}65%{transform:scale(1.2) rotate(12deg)}100%{transform:none}}
  @media (prefers-reduced-motion:reduce){.mt{animation:mtFade 1.6s ease-in-out both!important}.mt-keep{animation:none!important}.stars-big span.mt-ring{animation:none}}`;
  document.head.appendChild(css);
  window.MeadowTaps = { kindOf };
})();
