/* The meadow behind the questions (30 December 2026, 1.3 polish).
 *
 * Before, a question sat on a plain page colour with a strip of grass. Now each world's own place (the orchard, the
 * castle, the story tree…) stands in the meadow behind its questions, under the sky of the Bone Shop theme in use.
 *
 * - Scenery only: nothing in it moves or can be tapped, so nothing pulls a child away from the question.
 * - Drawn from the maps' own kit (ProtoArt), once for each world, theme and screen size, a few hundred shapes at most.
 * - Themes with a world of their own (under the sea, space, the volcano, 8-Bit) keep their sky and get their own ground.
 * - Loads after js/proto-map-art.js. Without it (the plain look, the test pages) the page is just as it was.
 */
(function () {
  if (!window.ProtoArt || !window.Meadow || (window.MeadowLook && !MeadowLook.on)) return;
  const A = window.ProtoArt, C = A.C, P = A.places;

  /* Where each place's drawing sits: its foot is `down` below the point it's drawn at; k makes a tall one fit. */
  const PLACE = {
    'y2-maths-partitioning': [P.park, 1.1], 'y2-maths-number-bonds': [P.burrow, 1.15], 'y2-maths-arrays': [P.orchard, 1.15],
    'y2-maths-sharing': [P.pond, 1.15], 'y2-maths-shapes': [P.castle, 1], 'y2-maths-money': [P.market, 1],
    'y2-maths-time': [P.clockTower, .8], 'y2-maths-captains-cove': [P.cove, 1.05], 'y2-english-phonics': [P.forest, 1.1],
    'y2-english-tricky-words': [P.trickyTrail, 1.1], 'y2-english-sentences': [P.sentenceMeadow, 1.1], 'y2-english-stories': [P.storyNook, 1],
    'y2-english-grammar': [P.grammarGarden, 1.05], 'y2-english-echo': [P.echoHill, 1.1], 'y2-maths-number-lines': [P.riverStones, 1.1],
  };
  /* [sky top, sky bottom, far hills, near hills, the sun or moon]; no sky: the theme's own page shows through */
  const SKY = {
    day: ['#BFE6F5', '#EDF7EE', C.farHill, C.farHill2, C.gold], sunset: ['#F7B6A0', '#FFE3C2', '#D3C79A', '#BFC48E', '#F59A5B'],
    autumn: ['#F3D3A2', '#FCEBCB', '#DDBB7C', '#CFA867', '#F08A3C'], snow: ['#CFE2F2', '#F4F8FB', '#E9F1F5', '#DCE9ED', '#FFF3C8'],
    night: ['#1C2140', '#454E86', '#4D6C68', '#43635B', '#F3EEDF'], rainbow: [null, null, C.farHill, C.farHill2], candy: [null, null, '#D6E6C6', '#C4DCB6'],
    christmas: [null, null, '#5E8E76', '#4F7F67'],
  };
  /* themes that aren't a meadow at all: their own ground, [ground, lighter, darker, what stands on it] */
  const OTHER = {
    sea: ['#EBD49C', '#F6E6BC', '#D3B674', (s, x, y, i, r) => {
      if (i % 3 === 0) s.add(y, `<path d="M${x} ${y} q-10 -26 0 -46 t0 -40 M${x + 14} ${y} q10 -22 0 -40 t2 -30 M${x - 13} ${y} q-9 -16 -2 -34" stroke="#3E9C86" stroke-width="7" fill="none" stroke-linecap="round"/>`);
      else if (i % 3 === 1) s.add(y, `<path d="M${x} ${y} V${y - 34} M${x} ${y - 14} q-20 -4 -20 -28 M${x} ${y - 20} q20 -4 20 -30 M${x - 14} ${y - 26} q-12 -4 -12 -14" stroke="#EE8E84" stroke-width="9" fill="none" stroke-linecap="round"/>`);
      else s.add(y, `<g transform="translate(${x - 18} ${y - 32}) scale(.56)">${MeadowArt.body('fossil')}</g>`); }],
    space: ['#9EA3B8', '#B7BBCC', '#80859C', (s, x, y, i, r) => {
      const w = 26 + r() * 30; s.g(`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * .3}" fill="#80859C"/><ellipse cx="${x}" cy="${y + 3}" rx="${w * .86}" ry="${w * .22}" fill="#6E7389"/>`);
      if (i === 1) s.add(y + 30, `<g transform="translate(${x - 40} ${y - 96}) rotate(-45 48 48) scale(1.5)">${MeadowArt.body('rocket')}</g>`); }],
    volcano: ['#4A2F28', '#5E3C32', '#38231D', (s, x, y, i, r) => {
      if (i % 2) s.g(`<ellipse cx="${x}" cy="${y}" rx="44" ry="11" fill="#FF8A3D"/><ellipse cx="${x}" cy="${y}" rx="30" ry="6" fill="#FFC14D"/>`);
      else s.add(y, `<path d="M${x - 34} ${y} l12 -34 l16 -10 l18 14 l14 30 z" fill="#6B463A"/><path d="M${x - 22} ${y - 34} l16 -10 l8 22 z" fill="#855A4B"/>`); }],
  };

  // the hills: soft waves right across, `h` above the meadow
  function hills(w, y, h, seed, fill) {
    const r = A.rng(seed), n = Math.ceil(w / 190) + 1; let d = `M-20 ${y + 30} V${y - h * .5}`;
    for (let i = 0; i < n; i++) { const x = -20 + i * 190; d += ` Q${x + 95} ${(y - h * (1 + r() * .7)).toFixed(0)} ${x + 190} ${(y - h * (.35 + r() * .3)).toFixed(0)}`; }
    return `<path d="${d} V${y + 30} Z" fill="${fill}"/>`;
  }

  /* One picture, W × H in drawing units, the meadow from `top` down. */
  function draw(world, theme, W, H) {
    const s = new A.Scene(W, H), top = Math.round(H - Math.min(H * .5, 400)), r = A.rng(world.length * 31 + 7), sky = SKY[theme], other = OTHER[theme];
    if (other) {
      const [g, lt, dk, thing] = other;
      if (theme === 'volcano') { const x = W * .5, y = top + 70; // the volcano on the skyline, still bubbling
        s.g(`<path d="M${x - 230} ${y} L${x - 62} ${y - 168} Q${x - 30} ${y - 184} ${x} ${y - 174} Q${x + 30} ${y - 184} ${x + 62} ${y - 168} L${x + 230} ${y} Z" fill="#5A3128"/><path d="M${x - 62} ${y - 168} Q${x - 30} ${y - 184} ${x} ${y - 174} Q${x + 30} ${y - 184} ${x + 62} ${y - 168} L${x + 44} ${y - 150} Q${x + 36} ${y - 96} ${x + 22} ${y - 104} Q${x + 14} ${y - 140} ${x + 2} ${y - 60} Q${x - 10} ${y - 50} ${x - 14} ${y - 120} Q${x - 30} ${y - 96} ${x - 44} ${y - 150} Z" fill="#FF7A32"/><path d="M${x - 50} ${y - 166} Q${x} ${y - 182} ${x + 50} ${y - 166} L${x + 36} ${y - 156} Q${x} ${y - 166} ${x - 36} ${y - 156} Z" fill="#FFC14D"/>`); }
      s.g(`<path d="M-10 ${top + 70} Q${W * .25} ${top + 30} ${W * .5} ${top + 62} T${W + 10} ${top + 50} V${H + 10} H-10 Z" fill="${dk}"/><path d="M-10 ${top + 104} Q${W * .3} ${top + 70} ${W * .6} ${top + 96} T${W + 10} ${top + 84} V${H + 10} H-10 Z" fill="${g}"/>`);
      for (let i = 0; i < 16; i++) s.g(`<ellipse cx="${(r() * W).toFixed(0)}" cy="${(top + 130 + r() * (H - top - 120)).toFixed(0)}" rx="${(20 + r() * 50).toFixed(0)}" ry="${(5 + r() * 8).toFixed(0)}" fill="${r() > .5 ? lt : dk}" opacity=".45"/>`);
      const n = Math.max(4, Math.round(W / 150)); for (let i = 0; i < n; i++) thing(s, Math.round((i + .5) * W / n + r() * 30 - 15), Math.round(top + 130 + (i % 3) * 62 + r() * 24), i, r);
      return s.render();
    }
    if (sky[0]) {
      s.g(`<defs><linearGradient id="mbdSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs><rect x="-10" y="-10" width="${W + 20}" height="${top + 40}" fill="url(#mbdSky)"/>`);
      if (theme === 'night') s.g(Array.from({ length: 60 }, () => `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * (top - 60)).toFixed(0)}" r="${(.8 + r() * 1.4).toFixed(1)}" fill="#fff" opacity="${(.4 + r() * .5).toFixed(2)}"/>`).join(''));
      s.g(`<circle cx="${W - 92}" cy="${top - 170}" r="46" fill="${sky[4]}" opacity=".2"/><circle cx="${W - 92}" cy="${top - 170}" r="30" fill="${sky[4]}"/>`);
      if (theme !== 'night') for (let i = 0, n = Math.round(W / 210) + 1; i < n; i++) s.g(A.cloud((i + .4) * W / n + r() * 40, top - 130 - r() * 120, .8 + r() * .5));
    }
    if (theme === 'rainbow') s.g(['#EE7A7A', '#F6A35C', '#FFE07A', '#8BCB76', '#6FB2E8', '#A98BD8'].map((c, i) => `<circle cx="${W / 2}" cy="${top + 30}" r="${Math.min(250, W * .44) - i * 13}" fill="none" stroke="${c}" stroke-width="13.5" opacity=".7"/>`).join(''));
    s.g(hills(W, top, 74, 5, sky[2]) + hills(W, top + 6, 42, 9, sky[3]));
    for (let i = 0, n = Math.round(W / 70); i < n; i++) { const x = r() * W, y = top - 14 - r() * 20; s.g(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="9" fill="#7FB26F"/><rect x="${(x - 1.5).toFixed(1)}" y="${(y + 6).toFixed(0)}" width="3" height="9" fill="#8A6A4A"/>`); }
    const cove = world === 'y2-maths-captains-cove', x = Math.round(W > 700 ? W * .5 : W / 2), y = Math.round(top + (H - top) * .5);
    if (cove) { // the Captain's cove is out on the water
      s.g(`<rect x="-10" y="${top}" width="${W + 20}" height="${H - top + 10}" fill="#4E9FC9"/><path d="M-10 ${top} H${W + 10}" stroke="#8CCBE6" stroke-width="5"/>`);
      for (let i = 0; i < 26; i++) s.g(`<path d="M${(r() * W).toFixed(0)} ${(top + 20 + r() * (H - top - 30)).toFixed(0)} q14 -6 28 0" stroke="#BFE3F5" stroke-width="3" fill="none" stroke-linecap="round" opacity=".6"/>`);
    } else {
      A.meadowFloor(s, 13, top, 16);
      if (world === 'y2-maths-number-lines') A.river(s, `M-40 ${y + 8} C${W * .15} ${y + 30} ${W * .3} ${y - 24} ${W * .5} ${y} S${W * .85} ${y + 26} ${W + 40} ${y - 6}`, 34);
      // trees down both sides, bigger towards the front; the middle is for the place
      const kinds = /phonics|echo/.test(world) ? ['pine', 'round', 'pine'] : /arrays/.test(world) ? ['apple', 'round', 'apple'] : /stories|grammar/.test(world) ? ['blossom', 'round', 'pine'] : ['round', 'pine', 'round'];
      const side = Math.max(26, W / 2 - 215), rows = [[.1, .62], [.34, .8], [.66, 1], [.96, 1.15]];
      rows.forEach(([f, k], j) => [-1, 1].forEach(sd => { for (let q = 0; q < Math.max(1, side / 120); q++) {
        const off = q * 118 + (j % 2) * 36 + r() * 24, tx = sd < 0 ? off : W - off, ty = top + (H - top) * f + r() * 14;
        if (world === 'y2-maths-money' && sd < 0 && ty > y - 175 && ty < y + 130) continue; // the harbour runs out to the edge there
        if (Math.abs(tx - W / 2) > 170) A.tree(s, Math.round(tx), Math.round(ty), k, kinds[(j + q + (sd > 0 ? 1 : 0)) % kinds.length], 11 + j * 7 + q + (sd > 0 ? 50 : 0)); } }));
      A.scatter(s, world.length * 7, Math.round(W / 16), [0, top + 30, W, H], [[W / 2 - 170, y - 120, 340, 170]]);
    }
    const [place, k] = PLACE[world] || [];
    if (place) { const t = new A.Scene(W, H); t.bleed = 400; place(t, x, y);
      // no words, letters or numbers in it: a signpost or a flower bed must never show an answer
      s.add(y + 40, `<g transform="translate(${(x * (1 - k)).toFixed(1)} ${(y * (1 - k)).toFixed(1)}) scale(${k})">${t.render().replace(/<text[^>]*>[^<]*<\/text>/g, '')}</g>`); }
    const frost = theme === 'snow' ? .42 : theme === 'christmas' ? .34 : 0; // snow on the ground, under the wash the maps have too
    if (frost) s.g(`<rect x="-10" y="${top}" width="${W + 20}" height="${H - top + 10}" fill="#F7FBFF" opacity="${frost}"/>`);
    return s.render() + (A.tint(theme, W + 20, H - top + 100, -10, top - 90) || '');
  }

  let el = null, key = '';
  function sync() {
    const b = document.body, inLevel = b.classList.contains('in-level') || b.classList.contains('pw-on');
    const theme = b.dataset.theme || 'day', on = inLevel && (SKY[theme] || OTHER[theme]);
    b.classList.toggle('mbd-on', !!on);
    if (!on) return;
    const world = b.dataset.place || '';
    if (!el || !el.isConnected) { el = document.createElement('div'); el.className = 'mbd'; el.setAttribute('aria-hidden', 'true'); b.insertBefore(el, b.firstChild); key = ''; }
    const w = document.documentElement.clientWidth || innerWidth, h = Math.max(innerHeight, document.documentElement.clientHeight), typing = /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName);
    const now = `${world}|${theme}|${w}|${h}`;
    if (now === key || (typing && key.startsWith(`${world}|${theme}|${w}|`))) return; // the keyboard opening isn't a new screen
    key = now;
    const k = Math.max(.82, Math.min(1.35, w / 600)), W = Math.round(w / k), H = Math.round(h / k);
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">${draw(world, theme, W, H)}</svg>`;
  }
  const css = document.createElement('style'); css.id = 'mbd-css';
  css.textContent = `
  .mbd{position:fixed;inset:0;z-index:0;pointer-events:none;display:none;overflow:hidden}
  .mbd svg{position:absolute;inset:0;width:100%;height:100%;display:block}
  body.mbd-on .mbd{display:block}
  body.mbd-on .meadow{display:none}`;
  document.head.appendChild(css);
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-place'] });
  addEventListener('resize', sync);
  sync();
  window.MeadowBackdrop = { sync, draw };
})();
