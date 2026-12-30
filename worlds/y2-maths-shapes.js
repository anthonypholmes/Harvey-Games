/*
 * Year 2 Maths: Shape Castle (1.3). Flat and solid shapes, from the Year 2 geometry goals:
 *   Flat Shapes          name 2D shapes, whichever way up they are
 *   Sides and Corners    count the sides and corners (vertices) of 2D shapes
 *   Mirror Lines         a line of symmetry straight up and down
 *   Solid Shapes         name 3D shapes, and spot them in everyday things
 *   Faces and Edges      count faces, edges and corners of 3D shapes, and the 2D shapes on them
 *   Castle Riddles       riddles, sorting and patterns (Captain Croak's showdown)
 *
 * Care taken so every question has one right answer:
 *   - a square is a rectangle, and a cube is a cuboid. So a square is never offered when a rectangle is asked for, and
 *     "rectangle" is never a choice when a square is shown (the same for cubes and cuboids).
 *   - sides are only counted on shapes with straight sides, and faces, edges and corners only on solids with flat faces.
 *   - mirror questions only use pictures with one mirror line, so a slanted line is never right by accident.
 * The help steps can put numbers on the picture (numbered()), so a child counts along with Bonnie.
 */
(() => {
'use strict';
const M = window.MeadowMaths;
const { rand, pick, shuffle, near, gq, fillStep } = M;
const INK = '#1b2440', FILLS = ['#8CC5EE', '#F7C04A', '#F39AB5', '#9AD08B', '#C3A3E6', '#F4A56A'];
const f1 = n => +n.toFixed(1), P = pts => pts.map(p => p.map(f1).join(' ')).join(' L');
const svg = (body, say = '') => `<svg class="shape sc" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>${say ? `<span class="sr">${say}</span>` : ''}`;
const tag = (x, y, n) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="7" fill="#fff" stroke="${INK}" stroke-width="1.6"/><text x="${f1(x)}" y="${f1(y + 3.6)}" text-anchor="middle" font-family="Fredoka,system-ui,sans-serif" font-weight="700" font-size="10" fill="${INK}">${n}</text>`;

/* ---------- flat shapes ---------- */
const reg = (n, r = 40, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (turn + i * 360 / n) * Math.PI / 180; return [50 + r * Math.sin(a), 50 - r * Math.cos(a)]; });
const spin = (pts, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [50 + (x - 50) * c - (y - 50) * s, 50 + (x - 50) * s + (y - 50) * c]); };
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
// each shape: its first picture is the everyday one (used when it's made easier), the rest are turned or stretched
const FLAT = {
  triangle: { n: 3, pics: [reg(3, 42), [[14, 82], [86, 82], [14, 22]], [[8, 34], [90, 20], [58, 84]], spin(reg(3, 42), 180)] },
  square: { n: 4, pics: [box(18, 18, 64, 64), spin(box(22, 22, 56, 56), 20), spin(box(22, 22, 56, 56), 45)] },
  rectangle: { n: 4, pics: [box(8, 28, 84, 44), box(30, 8, 40, 84), spin(box(10, 32, 80, 36), -25)] },
  pentagon: { n: 5, pics: [reg(5, 42), [[50, 10], [86, 42], [86, 88], [14, 88], [14, 42]], spin(reg(5, 42), 180)] },
  hexagon: { n: 6, pics: [reg(6, 42), reg(6, 42, 30), [[8, 50], [28, 22], [72, 22], [92, 50], [72, 78], [28, 78]]] },
  octagon: { n: 8, pics: [reg(8, 43, 22.5), reg(8, 43)] },
  circle: { n: 0, pics: [null] },
};
const EASY = ['triangle', 'square', 'rectangle', 'circle'], ALL = Object.keys(FLAT), STRAIGHT = ALL.filter(s => FLAT[s].n);
const sayFlat = s => (FLAT[s].n ? `A shape with ${FLAT[s].n} straight sides` : 'A round shape');
const flat = (s, easy, fill = pick(FILLS)) => ({ s, fill, pts: easy ? FLAT[s].pics[0] : pick(FLAT[s].pics) });
// marks: 'sides' or 'corners' puts a number on each one
function flatSVG({ s, fill, pts }, marks = '', say = true) {
  const body = pts ? `<path d="M${P(pts)} Z" fill="${fill}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>` : `<circle cx="50" cy="50" r="40" fill="${fill}" stroke="${INK}" stroke-width="3.4"/>`;
  const at = !marks ? [] : marks === 'corners' ? pts : pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
  return svg(body + at.map(([x, y], i) => tag(x, y, i + 1)).join(''), say ? sayFlat(s) : '');
}
const a = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;

/* ---------- solid shapes ----------
   v: corners; faces: the ones we can see [corner numbers, light]; back: the hidden edges, drawn dotted; edges: all of them */
const SOLIDS = {
  cube: { faces: 6, v: [[12, 34], [66, 34], [66, 88], [12, 88], [34, 12], [88, 12], [88, 66], [34, 66]] },
  cuboid: { faces: 6, v: [[6, 46], [72, 46], [72, 84], [6, 84], [28, 26], [94, 26], [94, 64], [28, 64]] },
  'triangular prism': { faces: 5, v: [[8, 86], [58, 86], [33, 40], [42, 64], [92, 64], [67, 18]],
    seen: [[[0, 1, 2], 0], [[1, 4, 5, 2], .22]], back: [[3, 0], [3, 4], [3, 5]], edges: [[0, 1], [1, 2], [2, 0], [1, 4], [4, 5], [5, 2], [3, 0], [3, 4], [3, 5]] },
  pyramid: { faces: 5, v: [[10, 72], [58, 90], [92, 66], [44, 54], [50, 10]],
    seen: [[[0, 1, 4], 0], [[1, 2, 4], .22]], back: [[3, 0], [3, 2], [3, 4]], edges: [[0, 1], [1, 2], [0, 4], [1, 4], [2, 4], [3, 0], [3, 2], [3, 4]] },
  sphere: {}, cylinder: {}, cone: {},
};
['cube', 'cuboid'].forEach(k => Object.assign(SOLIDS[k], { seen: [[[0, 1, 2, 3], 0], [[0, 4, 5, 1], -.35], [[1, 5, 6, 2], .22]], back: [[7, 3], [7, 4], [7, 6]],
  edges: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 5], [5, 1], [5, 6], [6, 2], [7, 3], [7, 4], [7, 6]] }));
const FLATFACED = Object.keys(SOLIDS).filter(k => SOLIDS[k].v), SOLID = Object.keys(SOLIDS);
const SAY3 = { cube: 'A solid with 6 square faces', cuboid: 'A solid box with 6 faces', 'triangular prism': 'A solid with 2 triangle ends', pyramid: 'A solid with triangles that meet at a point', sphere: 'A round solid', cylinder: 'A solid with 2 circle ends', cone: 'A solid with 1 circle and a point' };
const shade = (d, f) => `<path d="${d}" fill="${f > 0 ? '#1b2440' : '#fff'}" opacity="${Math.abs(f)}"/>`;
function solidSVG(k, fill, { marks = '', on = '', say = true, dots = true } = {}) {
  const S = SOLIDS[k], line = `stroke="${INK}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
  let b;
  if (S.v) {
    const d = ids => `M${P(ids.map(i => S.v[i]))}`;
    b = S.seen.map(([ids, f]) => `<path d="${d(ids)} Z" fill="${fill}"/>${f ? shade(d(ids) + ' Z', f) : ''}`).join('') + on
      + S.seen.map(([ids]) => `<path d="${d(ids)} Z" fill="none" ${line}/>`).join('') + (dots ? S.back.map(e => `<path d="${d(e)}" stroke="${INK}" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity=".75"/>`).join('') : '');
    const at = marks === 'corners' ? S.v : marks === 'edges' ? S.edges.map(([i, j], n) => { const t = S.back.some(e => e[0] === i && e[1] === j) ? .42 : .5; return [S.v[i][0] + (S.v[j][0] - S.v[i][0]) * t, S.v[i][1] + (S.v[j][1] - S.v[i][1]) * t]; }) : [];
    b += at.map(([x, y], i) => tag(x, y, i + 1)).join('');
  } else if (k === 'sphere') b = `<circle cx="50" cy="50" r="40" fill="${fill}"/>${on}<path d="M84 29 A40 40 0 1 1 24 80 A46 46 0 0 0 84 29 Z" fill="${INK}" opacity=".14"/><ellipse cx="36" cy="31" rx="11" ry="7" fill="#fff" opacity=".65" transform="rotate(-35 36 31)"/><circle cx="50" cy="50" r="40" fill="none" ${line}/>`;
  else if (k === 'cylinder') { const side = 'M20 24 V78 A30 11 0 0 0 80 78 V24'; b = `<path d="${side} Z" fill="${fill}"/>${on}<path d="M62 32 V88 A30 11 0 0 0 80 78 V24 Z" fill="${INK}" opacity=".16"/><path d="${side}" fill="none" ${line}/><ellipse cx="50" cy="23" rx="30" ry="11" fill="${fill}" ${line}/><ellipse cx="50" cy="23" rx="28" ry="9.4" fill="#fff" opacity=".4"/>`; }
  else { const side = 'M50 8 L16 78 A34 12 0 0 0 84 78 Z'; b = `<path d="${side}" fill="${fill}"/>${on}<path d="M50 8 L60 89 A34 12 0 0 0 84 78 Z" fill="${INK}" opacity=".16"/><path d="${side}" fill="none" ${line}/>`; }
  return svg(b, say ? SAY3[k] : '');
}
// everyday things: [what it is, its solid, its colour, what's drawn on it]
const dot = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const THINGS = [
  ['a dice', 'cube', '#FFFDF6', dot(26, 48) + dot(52, 48) + dot(39, 61) + dot(26, 74) + dot(52, 74) + `<ellipse cx="50" cy="23" rx="5" ry="3.4" fill="${INK}"/>`],
  ['a cereal box', 'cuboid', '#F4A56A', '<rect x="14" y="54" width="50" height="22" rx="5" fill="#fff"/><path d="M22 65 h34" stroke="#D9443A" stroke-width="6" stroke-linecap="round"/>'],
  ['a tent', 'triangular prism', '#9AD08B', '<path d="M33 46 L22 85 H44 Z" fill="#4E7F43"/>'],
  ['a ball', 'sphere', '#F39AB5', '<path d="M12 38 Q50 58 88 38 L89 58 Q50 78 12 60 Z" fill="#fff"/>'],
  ['a tin of beans', 'cylinder', '#C9D3DC', '<path d="M20 38 A30 11 0 0 0 80 38 V66 A30 11 0 0 1 20 66 Z" fill="#3FA0A8"/><ellipse cx="46" cy="62" rx="9" ry="6" fill="#F4A56A"/>'],
  ['a party hat', 'cone', '#8CC5EE', '<path d="M39 31 Q50 38 61 31 L66 42 Q50 51 34 42 Z M27 56 Q50 70 73 56 L78 67 Q50 82 22 67 Z" fill="#FFE07A"/>'],
  ['a desert pyramid', 'pyramid', '#F3CF85', '<path d="M34 42 L54 50 L74 42 M24 56 L56 68 L82 54" stroke="#B98A3C" stroke-width="2" fill="none"/>'],
];
const thing = k => THINGS.find(t => t[1] === k);
const thingSVG = k => { const t = thing(k); return solidSVG(k, t[2], { on: t[3], say: false, dots: false }) + `<span class="sr">${t[0]}</span>`; };

/* ---------- mirror pictures: the left half of each, down the middle line (x = 50). Top and bottom always differ, so
   a half turned upside down is never right by accident ---------- */
const HALVES = [
  { name: 'house', d: [[50, 8], [12, 42], [22, 42], [22, 90], [50, 90]] },
  { name: 'tree', d: [[50, 6], [26, 38], [36, 38], [14, 72], [43, 72], [43, 92], [50, 92]] },
  { name: 'cup', d: [[50, 14], [16, 14], [22, 50], [44, 62], [44, 80], [28, 90], [50, 90]] },
  { name: 'rocket', d: [[50, 6], [34, 30], [34, 62], [14, 86], [38, 80], [50, 80]] },
  { name: 'crown', d: [[50, 24], [38, 52], [14, 22], [18, 84], [50, 84]] },
];
const mirror = d => d.map(([x, y]) => [100 - x, y]).reverse();
const shapeOf = (d, fill) => `<path d="M${P(d)} Z" fill="${fill}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>`;
const line = (x0 = 50, y0 = 1, x1 = 50, y1 = 99) => `<path d="M${x0} ${y0} L${x1} ${y1}" stroke="#D9443A" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round"/>`;
const whole = (h, fill) => shapeOf([...h.d, ...mirror(h.d)], fill);
// the same picture with its right half spoiled: slid down and squashed, so the two sides don't match
const spoiled = (h, fill) => shapeOf([...h.d, ...mirror(h.d).map(([x, y]) => [50 + (x - 50) * .45, y])], fill);

/* ---------- question builders ---------- */
// three pictures (or three words), one right: the answer is its place in the list
function choose({ t, prompt, good, bad, vis, clue, steps, last }) {
  const opts = shuffle([good, ...bad]), ans = opts.indexOf(good), cfmt = i => opts[i];
  return gq({ t, kind: 'choice', prompt, answer: [ans], choices: opts.map((_, i) => i), cfmt, vis, key: t + prompt + (vis ? vis.svg : '') + opts.join('|'), clue,
    steps: () => [...(steps || []), { say: last, choices: opts, answer: good, final: true, words: true }] });
}
const pic = s => ({ type: 'pic', svg: s });
// a counting question: the help step puts numbers on the picture
function count({ t, prompt, word, n, plain, numbered, clue, how }) {
  const vis = pic(plain);
  return gq({ t, prompt, eq: [{ box: 0 }, { text: word }], answer: [n], vis, key: t + prompt + plain, clue: { say: clue, point: 'visual' },
    steps: () => [{ ...fillStep(how, n, [n - 1, n + 1, n + 2]), point: 'visual', onShow: () => { if (numbered) { vis.svg = numbered; M.redraw(); } } }] });
}
// other shapes that are really different from s (see the notes at the top)
const othersFlat = (s, from, asked) => shuffle(from.filter(x => x !== s && !(asked === 'pick' && s === 'rectangle' && x === 'square') && !(asked === 'name' && s === 'square' && x === 'rectangle')));
const othersSolid = (s, from, asked) => shuffle(from.filter(x => x !== s && !(asked === 'pick' && s === 'cuboid' && x === 'cube') && !(asked === 'name' && s === 'cube' && x === 'cuboid')));
const TIP2 = { triangle: 'A triangle has three sides.', square: 'A square has four sides, all the same length.', rectangle: 'A rectangle has four sides and four square corners.', pentagon: 'A pentagon has five sides.', hexagon: 'A hexagon has six sides.', octagon: 'An octagon has eight sides.', circle: 'A circle is perfectly round.' };
const TIP3 = { cube: 'A cube has square faces, like a dice.', cuboid: 'A cuboid is like a box.', 'triangular prism': 'A triangular prism has a triangle at each end, like a tent.', pyramid: 'A pyramid has triangles that meet at a point.', sphere: 'A sphere is round, like a ball.', cylinder: 'A cylinder has a circle at each end, like a tin.', cone: 'A cone has one circle and a point.' };

const nameFlat = (s, easy, from) => choose({ t: 'name2', prompt: 'What is this shape called?', good: s, bad: othersFlat(s, from, 'name').slice(0, 2), vis: pic(flatSVG(flat(s, easy))),
  clue: { say: s === 'circle' ? 'Are its sides straight or curved?' : 'Count its sides.', point: 'visual' }, last: TIP2[s] });
const pickFlat = (s, easy, from) => { const cols = shuffle(FILLS); return choose({ t: 'pick2', prompt: `Which one is ${a(s)}?`, good: flatSVG(flat(s, easy, cols[0])), bad: othersFlat(s, from, 'pick').slice(0, 2).map((x, i) => flatSVG(flat(x, easy, cols[i + 1]))),
  clue: { say: TIP2[s] }, last: `Find the ${s}.` }); };
const nameSolid = (s, from) => choose({ t: 'name3', prompt: 'What is this solid shape called?', good: s, bad: othersSolid(s, from, 'name').slice(0, 2), vis: pic(solidSVG(s, pick(FILLS))),
  clue: { say: 'Look at its faces. Can you see any circles, squares or triangles?', point: 'visual' }, last: TIP3[s] });
const pickSolid = (s, from) => { const cols = shuffle(FILLS); return choose({ t: 'pick3', prompt: `Which one is a ${s}?`, good: solidSVG(s, cols[0]), bad: othersSolid(s, from, 'pick').slice(0, 2).map((x, i) => solidSVG(x, cols[i + 1])),
  clue: { say: TIP3[s] }, last: `Find the ${s}.` }); };

const HARD = ['pentagon', 'hexagon', 'octagon'];
const EASY3 = ['cube', 'sphere', 'cylinder', 'cone'];
const ends = { // which flat shape is on it
  cube: ['What shape are the faces of a cube?', 'square', ['circle', 'triangle'], 'Look at the front of it.'],
  cylinder: ['What shape is the end of a cylinder?', 'circle', ['square', 'triangle'], 'Think of the top of a tin.'],
  cone: ['What shape is the bottom of a cone?', 'circle', ['square', 'triangle'], 'Think of the bottom of a party hat.'],
  'triangular prism': ['What shape is the end of this prism?', 'triangle', ['circle', 'square'], 'Look at the front of it.'],
};
const RIDDLES = [
  ['I have 3 sides and 3 corners. What am I?', 'triangle', ['square', 'pentagon', 'hexagon'], 'Three sides!'],
  ['I have 5 sides and 5 corners. What am I?', 'pentagon', ['triangle', 'hexagon', 'octagon'], 'Not three, not six. Five!'],
  ['I have 6 sides and 6 corners. What am I?', 'hexagon', ['pentagon', 'octagon', 'triangle'], 'Think of the cells in a honeycomb.'],
  ['I have 8 sides and 8 corners. What am I?', 'octagon', ['hexagon', 'pentagon', 'square'], 'An octopus has the same number of legs!'],
  ['I am flat. I have no corners and no straight sides. What am I?', 'circle', ['triangle', 'square', 'hexagon'], 'I am perfectly round.'],
  ['My 4 sides are all the same length. My corners are all square. What am I?', 'square', ['triangle', 'pentagon', 'circle'], 'Count the sides in the riddle.'],
  ['I am solid. I have no corners and no edges. What am I?', 'sphere', ['cube', 'pyramid', 'cuboid'], 'I can roll any way I like.'],
  ['I am solid. All 6 of my faces are squares. What am I?', 'cube', ['sphere', 'cone', 'pyramid'], 'Think of a dice.'],
  ['I am solid. I have a circle at each end. What am I?', 'cylinder', ['cone', 'cube', 'sphere'], 'Think of a tin of beans.'],
  ['I am solid. I have 1 circle and a point. What am I?', 'cone', ['cylinder', 'sphere', 'cube'], 'Think of a party hat.'],
  ['I am solid. My triangle faces meet at a point. What am I?', 'pyramid', ['cube', 'cylinder', 'sphere'], 'You can see big ones in Egypt.'],
];

const LEVELS = [
  { name: 'Flat Shapes', blurb: 'Name flat shapes, whichever way up', eg: 'triangle, hexagon',
    quest: 'The castle wall is full of shapes. Bonnie wants to know their names!',
    seq: ['pick', 'name', 'pick', 'name', 'pickhard', 'namehard', 'pickhard', 'namehard', 'pick'],
    make(type, k, easy) {
      const hard = !easy && /hard/.test(type), s = pick(hard ? HARD : EASY), from = easy ? EASY : hard ? ALL : [...EASY, 'pentagon'];
      return /name/.test(type) ? nameFlat(s, easy, from) : pickFlat(s, easy, from);
    } },
  { name: 'Sides and Corners', blurb: 'Count the sides and corners', eg: 'A pentagon has 5',
    quest: 'Bonnie is painting every side and putting a flag on every corner.',
    seq: ['sides', 'corners', 'which', 'sides', 'corners', 'which', 'sides', 'corners', 'which'],
    make(type, k, easy) {
      const s = pick(easy ? ['triangle', 'square', 'rectangle'] : STRAIGHT), n = FLAT[s].n;
      if (type === 'which') {
        const from = easy ? ['triangle', 'square', 'hexagon'] : STRAIGHT, bad = []; // each with a different number of sides
        shuffle(from).forEach(x => { if (FLAT[x].n !== n && !bad.some(b => FLAT[b].n === FLAT[x].n)) bad.push(x); });
        const cols = shuffle(FILLS);
        return choose({ t: 'which', prompt: `Which shape has ${n} sides?`, good: flatSVG(flat(s, easy, cols[0])), bad: bad.slice(0, 2).map((x, i) => flatSVG(flat(x, easy, cols[i + 1]))),
          clue: { say: 'Start at one corner. Go all the way round and count.' }, last: `Count the sides of each one. Which has ${n}?` });
      }
      const f = flat(s, easy), what = type === 'sides' ? 'sides' : 'corners';
      return count({ t: what, prompt: `How many ${what} does this shape have?`, word: what, n, plain: flatSVG(f, '', false), numbered: flatSVG(f, what, false),
        clue: type === 'sides' ? 'Start at one corner. Go all the way round and count.' : 'A corner is where two sides meet.', how: `Let’s number the ${what}. How many?` });
    } },
  { name: 'Mirror Lines', blurb: 'Is it the same on both sides?', eg: 'Fold it down the middle',
    quest: 'The castle has a magic mirror. Both sides must match!',
    seq: ['same', 'yes', 'half', 'line', 'yes', 'half', 'same', 'line', 'half'],
    make(type, k, easy) {
      const [h, h2, h3] = shuffle(HALVES), fill = pick(FILLS);
      if (type === 'yes') {
        const right = Math.random() < .5, off = pick([32, 68]);
        const s = right ? whole(h, fill) + line() : pick([() => spoiled(h, fill) + line(), () => whole(h, fill) + line(off, 1, off, 99)])();
        return choose({ t: 'yes', prompt: 'Is the red line a mirror line?', good: right ? 'Yes' : 'No', bad: [right ? 'No' : 'Yes'], vis: pic(svg(s)),
          clue: { say: 'Pretend to fold it on the red line. Would the two sides match?', point: 'visual' }, last: right ? 'The two sides match. So is it a mirror line?' : 'The two sides don’t match. So is it a mirror line?' });
      }
      if (type === 'half') {
        const right = svg(line() + shapeOf(mirror(h.d), fill)), slid = svg(line() + shapeOf(h.d.map(([x, y]) => [x + 50 - Math.min(...h.d.map(p => p[0])) + 2, y]), fill));
        const flip = svg(line() + shapeOf(mirror(h.d).map(([x, y]) => [x, 100 - y]), fill)), other = svg(line() + shapeOf(mirror(h2.d), fill));
        return choose({ t: 'half', prompt: 'Which half finishes the picture?', good: right, bad: easy ? [flip, other] : [flip, slid], vis: pic(svg(shapeOf(h.d, fill) + line())),
          clue: { say: 'The mirror swaps left and right. The top stays at the top.', point: 'visual' }, last: 'Which one matches, like in a mirror?' });
      }
      if (type === 'line') return choose({ t: 'line', prompt: 'Which picture has its mirror line in the right place?', good: svg(whole(h, fill) + line()),
        bad: [svg(whole(h, fill) + line(pick([30, 70]), 1)).replace(/M(30|70) 1 L50 99/, 'M$1 1 L$1 99'), svg(whole(h, fill) + (Math.random() < .5 ? line(24, 4, 76, 96) : line(2, 50, 98, 50)))],
        clue: { say: 'A mirror line cuts it into two matching halves.' }, last: 'Which red line gives two matching halves?' });
      return choose({ t: 'same', prompt: 'Which picture is the same on both sides?', good: svg(whole(h, fill) + line()), bad: [svg(spoiled(h2, fill) + line()), svg(spoiled(h3, fill) + line())],
        clue: { say: 'Look at the left side, then the right side. Do they match?' }, last: 'Which one matches on both sides?' });
    } },
  { name: 'Solid Shapes', blurb: 'Name solid shapes, and spot them', eg: 'A ball is a sphere',
    quest: 'Tins, boxes, balls and hats! Bonnie is tidying the castle kitchen.',
    seq: ['pick', 'name', 'thing', 'pick', 'name', 'thing', 'name', 'pick', 'thing'],
    make(type, k, easy) {
      const from = easy ? EASY3 : SOLID, s = pick(from);
      if (type === 'thing') return choose({ t: 'thing', prompt: `Which one is shaped like a ${s}?`, good: thingSVG(s), bad: othersSolid(s, from, 'pick').slice(0, 2).map(thingSVG),
        clue: { say: TIP3[s] }, last: `Find the ${s}.` });
      return type === 'name' ? nameSolid(s, from) : pickSolid(s, from);
    } },
  { name: 'Faces and Edges', blurb: 'Count faces, edges and corners', eg: 'A cube has 6 faces',
    quest: 'Bonnie is wrapping presents. How many faces need paper?',
    seq: ['corners', 'faces', 'on', 'edges', 'faces', 'on', 'corners', 'edges', 'faces'],
    make(type, k, easy) {
      if (type === 'on') {
        const s = pick(easy ? ['cube', 'cylinder'] : Object.keys(ends)), [prompt, good, bad, clue] = ends[s];
        const cols = shuffle(FILLS), one = (x, i) => flatSVG(flat(x, true, cols[i]));
        return choose({ t: 'on', prompt, good: one(good, 0), bad: bad.map((x, i) => one(x, i + 1)), vis: pic(solidSVG(s, pick(FILLS), { say: false })), clue: { say: clue, point: 'visual' }, last: `It is a ${good}. Find the ${good}.` });
      }
      const s = pick(easy ? ['cube', 'cuboid'] : FLATFACED), S = SOLIDS[s], fill = pick(FILLS), plain = solidSVG(s, fill, { say: false });
      if (type === 'faces') return count({ t: 'faces', prompt: `How many faces does this ${s} have?`, word: 'faces', n: S.faces, plain,
        clue: 'A face is a flat side. Don’t forget the ones at the back!',
        how: s === 'pyramid' ? 'One square underneath, and four triangles. How many altogether?' : s === 'triangular prism' ? 'Two triangle ends, and three more round the middle. How many altogether?' : 'Front and back, top and bottom, and one at each side. How many altogether?' });
      const what = type, n = type === 'corners' ? S.v.length : S.edges.length;
      return count({ t: what + '3', prompt: `How many ${what} does this ${s} have?`, word: what, n, plain, numbered: solidSVG(s, fill, { marks: what, say: false }),
        clue: type === 'corners' ? 'The dotted lines show the back. There is a corner there too!' : 'An edge is where two faces meet. The dotted ones are at the back.', how: `Let’s number the ${what}. How many?` });
    } },
  { name: 'Castle Riddles', blurb: 'Riddles, sorting and patterns', eg: 'I have 3 sides. What am I?',
    quest: 'The castle gate only opens for shape experts. Can you solve its riddles?',
    seq: ['riddle', 'next', 'not', 'riddle', 'riddle', 'next', 'not', 'riddle', 'next'],
    make(type, k, easy) {
      if (type === 'next') { // the pattern repeats twice, then stops part-way through the third time
        const [x, y, z] = shuffle(['triangle', 'square', 'circle', 'hexagon']), unit = pick(easy ? [[x, y]] : [[x, y, y], [x, x, y], [x, y, z]]), stop = rand(0, unit.length - 1);
        const row = [...unit, ...unit, ...unit.slice(0, stop)], good = unit[stop], cols = shuffle(FILLS), col = { [x]: cols[0], [y]: cols[1], [z]: cols[2] };
        const one = s => flatSVG(flat(s, true, col[s])), bad = [x, y, z].filter(s => s !== good);
        return choose({ t: 'next', prompt: 'What comes next in the pattern?', good: one(good), bad: bad.map(one), vis: { type: 'pic', row: true, svg: row.map(s => flatSVG(flat(s, true, col[s]))).join('') + '<b class="pic-q">?</b>' },
          clue: { say: 'Say the shapes out loud. Can you hear the pattern?', point: 'visual' }, last: 'Find where the pattern starts again. What comes next?' });
      }
      if (type === 'not') {
        const cols = shuffle(FILLS), four = shuffle([FLAT.square.pics[0], ...FLAT.rectangle.pics]).slice(0, 2), odd = pick(easy ? ['triangle'] : ['triangle', 'pentagon', 'hexagon']);
        const solid = !easy && Math.random() < .5, round = pick(['sphere', 'cone']), boxy = shuffle(['cube', 'pyramid', 'cuboid', 'triangular prism']);
        if (solid) return choose({ t: 'not', prompt: 'Which one has a curved side?', good: solidSVG(round, cols[0]), bad: [solidSVG(boxy[0], cols[1]), solidSVG(boxy[1], cols[2])], clue: { say: 'Which one could roll?' }, last: 'Flat faces don’t roll. Which one is curved?' });
        return choose({ t: 'not', prompt: 'Which shape does not have 4 sides?', good: flatSVG(flat(odd, easy, cols[0])), bad: four.map((pts, i) => flatSVG({ s: 'square', pts, fill: cols[i + 1] })),
          clue: { say: 'Count the sides of each one.' }, last: 'Two of them have four sides. Which one does not?' });
      }
      const [prompt, good, bad, clue] = pick(easy ? RIDDLES.filter(r => ['triangle', 'circle', 'sphere', 'cube'].includes(r[1])) : RIDDLES);
      return choose({ t: 'riddle', prompt, good, bad: shuffle(bad).slice(0, 2), clue: { say: clue }, last: (TIP2[good] || TIP3[good]) + ' So what am I?' });
    } },
];

Meadow.registerWorld(M.world({
  id: 'y2-maths-shapes', name: 'Shape Castle', tag: 'Flat and solid shapes', icon: 'castle', color: '#2E8C8A', tint: '#DCF0EF',
  intro: 'Every wall, tower and roof here is a shape. <b>Flat shapes</b> have sides and corners. <b>Solid shapes</b> have faces, edges and corners.',
  ids: ['flat-shapes', 'sides-and-corners', 'mirror-lines', 'solid-shapes', 'faces-and-edges', 'castle-riddles'],
  levels: LEVELS,
}));
window.MeadowShapes = { FLAT, SOLIDS, THINGS, HALVES, RIDDLES, LEVELS, mirror, solidSVG, thingSVG }; // for the tests
})();
