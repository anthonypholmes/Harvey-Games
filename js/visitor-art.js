/* The daily visitors (1.3): every creature that can turn up in the meadow, with its name, clue and fact, and its drawing.
 * js/meadow-visitors.js decides who comes and when; this file is only who they are.
 *
 *   VisitorArt.LIST                 the visitors, in the order they first come. Every fifth one is rare.
 *   VisitorArt.draw('hedgehog')     the drawing (the inside of a 120 x 120 picture, feet at the bottom)
 *   VisitorArt.draw('hedgehog', 1)  its shadow, with only its eyes showing
 *   VisitorArt.svg(id, shadow, cls) either of those as a whole <svg>
 *
 * TO ADD A VISITOR (such as one a child has invented): add a line to LIST with its own id, and a drawing with the same
 * id in PICS. Anyone not met yet comes before anyone met already, so a new visitor turns up next for every player,
 * wherever it is in the list. Never change an id: the cards a child has won are saved by it.
 * Same style as js/meadow-art.js: flat rounded shapes, a darker outline of the same colour, never black, no emoji.
 */
(function () {
  const INK = '#4A3B2C', SHADE = '#3B4A33';
  let sh = false; // drawing a shadow?
  const dk = c => MeadowArt.dk(c);
  const col = c => (c === 'none' ? c : sh ? SHADE : c);
  const st = (f, w, s) => (w ? ` stroke="${sh ? SHADE : s || dk(f)}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : '');
  const p = (d, f, w = 2.6, s) => `<path d="${d}" fill="${col(f)}"${st(f, w, s)}/>`;
  const e = (x, y, rx, ry, f, rot = 0, w = 2.6, s) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${col(f)}"${st(f, w, s)}${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}/>`;
  const c = (x, y, r, f, w = 2.6, s) => e(x, y, r, r, f, 0, w, s);
  const l = (d, k, w = 3) => `<path d="${d}" fill="none" stroke="${col(k)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const two = f => f(1) + f(-1); // the same thing on both sides: f(side), with x = 60 + side * n
  const eye = (x, y, r = 4.6) => sh
    ? `<g class="vis-eye"><ellipse cx="${x}" cy="${y}" rx="${r * 1.15}" ry="${r * 1.25}" fill="#FFF6DC"/><circle cx="${x}" cy="${y}" r="${r * .6}" fill="#26301F"/></g>`
    : `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + r * .34}" cy="${y - r * .38}" r="${r * .36}" fill="#fff"/>`;
  const eyes = (d, y, r) => eye(60 - d, y, r) + eye(60 + d, y, r);
  const smile = (x, y, w = 6, h = 4) => (sh ? '' : l(`M${x - w} ${y} Q${x} ${y + h * 2} ${x + w} ${y}`, INK, 2.4));
  const cheeks = (d, y, r = 5) => (sh ? '' : two(s => `<circle cx="${60 + s * d}" cy="${y}" r="${r}" fill="#F28B82" opacity=".5"/>`));
  const nose = (x, y, rx = 4.5, ry = 3.4, f = INK) => e(x, y, rx, ry, f, 0, 0);

  const PICS = {
    hedgehog: () => p('M' + Array.from({ length: 34 }, (_, i) => { const a = Math.PI * (.86 + i * 1.28 / 33), r = i % 2 ? 40 : 50; return `${(60 + Math.cos(a) * r).toFixed(1)} ${(66 + Math.sin(a) * r).toFixed(1)}`; }).join('L') + 'L92 104Q60 114 28 104Z', '#8A6242')
      + (sh ? '' : l('M40 34L37 27M52 27L51 20M68 27L69 20M80 34L83 27M31 46L25 42M89 46L95 42', '#B98C64', 3))
      + two(s => c(60 + s * 24, 52, 7, '#C99B70')) + e(60, 78, 29, 31, '#F6DFBE') + e(60, 92, 17, 15, '#FFF3DC', 0, 0)
      + two(s => e(60 + s * 17, 109, 10, 5, '#C99B70') + e(60 + s * 27, 86, 6, 10, '#F0CFA4', s * -24)) + eyes(12, 68) + cheeks(20, 78) + nose(60, 76, 5.4, 4.2) + smile(60, 83, 5, 3),

    owl: () => p('M30 22L44 30H76L90 22Q94 42 90 60V84Q88 110 60 110Q32 110 30 84V60Q26 42 30 22Z', '#A9794C') + e(60, 86, 21, 22, '#F0D9B4', 0, 0)
      + (sh ? '' : [[50, 78], [60, 78], [70, 78], [55, 87], [65, 87], [60, 96]].map(([x, y]) => l(`M${x - 4} ${y}Q${x} ${y + 5} ${x + 4} ${y}`, '#B98A5A', 2.4)).join(''))
      + two(s => p(`M${60 + s * 30} 58Q${60 + s * 44} 74 ${60 + s * 33} 100Q${60 + s * 22} 86 ${60 + s * 30} 58Z`, '#8A5F38')) + two(s => c(60 + s * 14, 50, 15, '#FFF3DC')) + eyes(13, 50, 7.4)
      + p('M54 58H66L60 69Z', '#F0A63A') + two(s => p(`M${60 + s * 12 - 7} 110q3.5 -7 7 0q3.5 -7 7 0Z`, '#F0A63A', 2)),

    otter: () => p('M82 98Q110 104 108 78Q116 100 100 110Q88 116 76 108Z', '#8C6244') + p('M36 52Q34 84 30 100Q34 112 60 112Q86 112 90 100Q86 84 84 52Z', '#A3744F') + e(60, 86, 18, 23, '#EBCFA8', 0, 0)
      + two(s => c(60 + s * 24, 24, 7, '#8C6244')) + e(60, 40, 29, 25, '#A3744F') + e(60, 50, 17, 12, '#F3DDBB', 0, 0) + eyes(13, 36) + nose(60, 45, 6, 4.4) + smile(60, 52, 6, 3.4) + cheeks(22, 47)
      + (sh ? '' : l('M40 50L28 48M40 55L29 57M80 50L92 48M80 55L91 57', '#7A5438', 1.8)) + two(s => e(60 + s * 17, 76, 6, 14, '#8C6244', s * 46)) + p('M49 74Q60 64 72 73Q74 82 61 84Q48 82 49 74Z', '#9CCBE0') + two(s => e(60 + s * 15, 110, 11, 5, '#8C6244')),

    mole: () => p('M30 104V62Q30 26 60 26Q90 26 90 62V104Z', '#6D6478') + e(60, 86, 19, 20, '#8E8499', 0, 0) + e(60, 62, 18, 12, '#F2B9B4') + eyes(15, 46, 3.8) + e(60, 57, 7.5, 5.4, '#E0808A') + smile(60, 65, 5, 3)
      + (sh ? '' : two(s => c(60 + s * 15, 46, 9.5, 'none', 2.6, '#F2C14E')) + l('M54.5 45Q60 42 65.5 45', '#F2C14E', 2.6))
      + two(s => p(`M${60 + s * 24} 82Q${60 + s * 30} 72 ${60 + s * 42} 74L${60 + s * 48} 80L${60 + s * 43} 84L${60 + s * 48} 90L${60 + s * 41} 92L${60 + s * 42} 99Q${60 + s * 24} 100 ${60 + s * 24} 82Z`, '#F2B9B4'))
      + p('M8 114Q12 100 28 102Q40 92 58 99Q76 91 90 101Q108 99 112 114Z', '#A9743F') + (sh ? '' : l('M26 108H30M52 106H57M80 109H85M96 107H99', '#7A4E26', 3)),

    dragon: () => p('M84 96Q108 100 104 78L97 80L106 64L115 79L109 78Q116 112 82 110Z', '#5FAE8B') + two(s => p(`M${60 + s * 24} 70Q${60 + s * 34} 44 ${60 + s * 54} 42Q${60 + s * 48} 52 ${60 + s * 52} 62Q${60 + s * 44} 62 ${60 + s * 44} 74Q${60 + s * 34} 72 ${60 + s * 26} 84Z`, '#F0A860'))
      + p('M34 76Q32 112 60 112Q88 112 86 76Z', '#6CC09A') + e(60, 92, 17, 19, '#FBE9B8', 0, 0) + (sh ? '' : l('M46 85Q60 90 74 85M44 94Q60 99 76 94M48 103Q60 107 72 103', '#E3C37A', 2.4))
      + two(s => p(`M${60 + s * 14} 24Q${60 + s * 18} 8 ${60 + s * 30} 6Q${60 + s * 26} 18 ${60 + s * 26} 30Z`, '#FBE9B8')) + p('M53 20L60 6L67 20Z', '#F0A860') + e(60, 46, 32, 27, '#6CC09A') + e(60, 58, 21, 13, '#8FD6B4', 0, 0)
      + eyes(15, 42, 5.6) + (sh ? '' : nose(53, 54, 2, 2.4, '#3E7F63') + nose(67, 54, 2, 2.4, '#3E7F63')) + smile(60, 61, 8, 3.6) + cheeks(25, 53) + two(s => e(60 + s * 18, 110, 11, 6, '#5FAE8B') + e(60 + s * 24, 84, 6, 10, '#5FAE8B', s * 30)),

    badger: () => p('M28 76Q24 112 60 112Q96 112 92 76Z', '#8D939C') + e(60, 96, 20, 16, '#4B4A52', 0, 0) + two(s => e(60 + s * 28, 90, 8, 15, '#4B4A52', s * 16) + c(60 + s * 27, 24, 9, '#4B4A52') + (sh ? '' : c(60 + s * 27, 24, 4, '#F4EFE6', 0)))
      + p('M60 14Q92 16 92 46Q90 62 74 68Q66 76 60 76Q54 76 46 68Q30 62 28 46Q28 16 60 14Z', '#F8F4EA') + two(s => p(`M${60 + s * 10} 16Q${60 + s * 28} 20 ${60 + s * 29} 42Q${60 + s * 26} 58 ${60 + s * 15} 66Q${60 + s * 7} 48 ${60 + s * 10} 16Z`, '#4B4A52', 0))
      + (sh ? eyes(18, 44) : two(s => c(60 + s * 18, 44, 6.4, '#fff', 0)) + eyes(18, 44)) + nose(60, 65, 7, 5) + smile(60, 71, 4, 2) + two(s => e(60 + s * 17, 111, 11, 5, '#4B4A52')),

    bat: () => two(s => p(`M${60 + s * 16} 62Q${60 + s * 30} 34 ${60 + s * 56} 36Q${60 + s * 50} 50 ${60 + s * 56} 66Q${60 + s * 46} 62 ${60 + s * 42} 76Q${60 + s * 34} 68 ${60 + s * 28} 84Q${60 + s * 22} 76 ${60 + s * 14} 82Z`, '#8A6BB0') + (sh ? '' : l(`M${60 + s * 22} 62Q${60 + s * 36} 46 ${60 + s * 52} 40M${60 + s * 24} 68L${60 + s * 42} 72`, '#6A4E90', 2.2)))
      + two(s => p(`M${60 + s * 8} 34L${60 + s * 24} 10L${60 + s * 26} 42Z`, '#6F5596') + (sh ? '' : p(`M${60 + s * 13} 34L${60 + s * 21.5} 19L${60 + s * 22.5} 38Z`, '#E9AFC4', 0))) + e(60, 66, 25, 33, '#7C61A6') + e(60, 78, 15, 17, '#B9A3D6', 0, 0)
      + eyes(10, 54, 5.4) + nose(60, 62, 3.6, 2.6, '#4A3466') + smile(60, 67, 6, 3) + (sh ? '' : p('M55.5 69.5L57.5 74L59.5 70.600ZM60.5 70.6L62.5 74L64.5 69.500Z', '#fff', 0)) + cheeks(18, 62, 4) + two(s => l(`M${60 + s * 8} 98V105`, '#4A3466', 4)),

    penguin: () => two(s => p(`M${60 + s * 28} 58Q${60 + s * 50} 74 ${60 + s * 44} 92Q${60 + s * 32} 90 ${60 + s * 26} 78Z`, '#37475E')) + p('M60 12Q90 14 90 54V82Q88 110 60 110Q32 110 30 82V54Q30 14 60 12Z', '#465A78')
      + p('M60 40Q66 28 76 32Q84 40 80 54Q82 62 82 82Q80 104 60 104Q40 104 38 82Q38 62 40 54Q36 40 44 32Q54 28 60 40Z', '#FFFBF1', 0) + eyes(12, 44, 4.8) + p('M52 52Q60 47 68 52Q64 61 60 61Q56 61 52 52Z', '#F0A63A') + cheeks(20, 54, 4.6)
      + p('M35 66Q60 78 85 66L86 76Q60 88 34 76Z', '#D9596B') + p('M70 76L82 74L85 98H73Z', '#D9596B') + (sh ? '' : l('M74 92H84', '#F2A0AA', 2.6)) + two(s => e(60 + s * 15, 110, 13, 5, '#F0A63A')),

    tortoise: () => p('M12 92Q4 92 4 86Q12 84 20 86Z', '#9DBB6A') + two(s => p(`M${58 + s * 24 - 9} 88H${58 + s * 24 + 9}V106Q${58 + s * 24} 113 ${58 + s * 24 - 9} 106Z`, '#9DBB6A')) + p('M78 84Q84 78 84 60Q84 42 98 42Q116 42 115 60Q114 74 102 76Q98 92 84 94Z', '#B2CF80')
      + p('M12 92Q10 40 54 38Q94 42 92 92Q52 102 12 92Z', '#A8743F') + (sh ? '' : p('M44 50H62L70 64L60 78H44L36 64Z', '#D3A05E', 2.4, '#7E5228') + l('M44 50L38 42M62 50L68 42M70 64L88 66M36 64L17 66M60 78L66 95M44 78L38 95', '#7E5228', 2.4)) + p('M9 90Q52 103 95 90L95 97Q52 110 9 97Z', '#C99253')
      + eye(103, 57, 4.4) + smile(108, 66, 4.5, 2.4) + (sh ? '' : `<circle cx="97" cy="67" r="4" fill="#F28B82" opacity=".5"/>`),

    triceratops: () => p('M30 88Q6 90 4 72Q16 80 34 72Z', '#E08A5A') + p('M24 70Q34 56 62 58Q92 60 92 84V106Q92 112 84 112H78Q73 112 73 104H45Q45 112 38 112H32Q24 112 24 104Z', '#EE9C68') + p('M36 46Q28 26 42 16Q48 6 62 8Q80 2 92 14Q108 20 106 38Q112 52 100 62Z', '#F6C27C')
      + (sh ? '' : [[46, 24], [62, 16], [80, 15], [95, 25], [100, 42]].map(([x, y]) => c(x, y, 3.6, '#E08A5A', 0)).join('')) + p('M44 52Q46 30 72 30Q98 32 98 56Q98 76 84 82Q72 90 60 82Q44 74 44 52Z', '#EE9C68') + p('M50 38L40 12L62 31ZM82 31L102 10L94 39Z', '#FFF6E2') + p('M66 62L72 46L78 62Z', '#FFF6E2')
      + eye(58, 54, 5) + eye(86, 54, 5) + p('M62 74Q72 66 82 74Q80 86 72 87Q64 86 62 74Z', '#F6C27C') + (sh ? '' : smile(72, 77, 5, 2) + `<circle cx="52" cy="66" r="4.600" fill="#F28B82" opacity=".55"/><circle cx="91" cy="66" r="4.600" fill="#F28B82" opacity=".55"/>`),

    fawn: () => [34, 46, 72, 84].map(x => p(`M${x - 4} 82H${x + 4}V104H${x - 4}Z`, '#B97B46') + p(`M${x - 5} 103H${x + 5}V111H${x - 5}Z`, '#5E3B20')).join('') + p('M88 70Q102 62 100 52Q90 54 84 64Z', '#FFF3DC') + e(60, 76, 33, 18, '#CC8E55') + (sh ? '' : [[64, 68], [74, 66], [84, 72], [70, 76], [80, 80], [60, 80]].map(([x, y]) => c(x, y, 2.8, '#FFF3DC', 0)).join(''))
      + p('M26 48L34 84Q48 90 56 74L54 48Z', '#CC8E55') + two(s => p(`M${40 + s * 14} 28Q${40 + s * 24} 8 ${40 + s * 38} 14Q${40 + s * 34} 32 ${40 + s * 17} 36Z`, '#CC8E55') + (sh ? '' : p(`M${40 + s * 19} 28Q${40 + s * 26} 15 ${40 + s * 33} 18Q${40 + s * 29} 29 ${40 + s * 19} 32Z`, '#F3C7A6', 0)))
      + p('M40 16Q62 18 60 40Q56 62 40 64Q24 62 20 40Q18 18 40 16Z', '#CC8E55') + e(40, 53, 11, 9, '#FFF3DC', 0, 0) + eye(30, 38, 5) + eye(50, 38, 5) + nose(40, 50, 5, 3.6) + (sh ? '' : smile(40, 55, 4, 2) + [[36, 24], [44, 24], [40, 30]].map(([x, y]) => c(x, y, 2, '#FFF3DC', 0)).join('')),

    puffin: () => p('M34 50Q28 92 44 106Q60 116 78 106Q94 88 86 50Z', '#3F4656') + p('M44 62Q38 96 52 105Q62 110 70 104Q80 92 76 62Z', '#FFFBF1', 0) + p('M84 62Q102 78 96 96Q84 94 80 82Z', '#31384A') + p('M36 62Q20 78 26 94Q36 92 40 82Z', '#31384A') + c(60, 38, 28, '#3F4656')
      + p('M60 20Q84 22 84 42Q82 58 66 60Q46 58 42 42Q42 24 60 20Z', '#FFFBF1', 0) + p('M30 34Q8 36 6 50Q20 62 42 56Q48 44 42 32Z', '#F0843C') + (sh ? '' : p('M30 34L42 32Q48 44 42 56L32 58Q37 46 30 34Z', '#F6C24E', 0) + p('M24 35L30 34Q37 46 32 58L26 58Q30 47 24 35Z', '#5B7FB0', 0) + l('M8 49Q26 50 44 45', '#A9521E', 2.2))
      + eye(62, 38, 5.2) + (sh ? '' : l('M56 29L62 26L69 29', '#E2703A', 2.6) + `<circle cx="66" cy="51" r="4.600" fill="#F28B82" opacity=".55"/>`) + [50, 72].map(x => p(`M${x - 11} 113L${x - 2} 104H${x + 3}L${x + 11} 113Z`, '#F0843C')).join(''),

    sloth: () => l('M4 18Q60 10 116 18', '#8A5A36', 9) + (sh ? '' : l('M10 15Q60 8 108 15', '#B07C4E', 2.6)) + p('M96 16Q106 4 114 6Q112 18 100 20Z', '#7DB862', 2) + two(s => p(`M${60 + s * 32} 82Q${60 + s * 48} 50 ${60 + s * 34} 12L${60 + s * 24} 13Q${60 + s * 32} 48 ${60 + s * 14} 74Z`, '#A58C6E') + (sh ? '' : l(`M${60 + s * 25} 13V22M${60 + s * 30} 12V22M${60 + s * 35} 12V21`, '#F4E6CC', 3)))
      + e(60, 84, 31, 28, '#B59B7B') + e(60, 90, 18, 17, '#D9C4A4', 0, 0) + e(60, 52, 27, 24, '#B59B7B') + e(60, 54, 20, 17, '#F1E2C6', 0, 0) + (sh ? '' : two(s => e(60 + s * 12, 52, 8, 5, '#8C7154', s * 22, 0))) + eyes(11, 51, 4) + nose(60, 57, 5, 3.6) + smile(60, 61, 8, 3.4) + two(s => e(60 + s * 20, 108, 10, 6, '#A58C6E')),

    octopus: () => [[-1, 46, 92, 50], [1, 46, 92, 50], [-1, 34, 104, 39], [1, 34, 104, 39], [-1, 21, 110, 26], [1, 21, 110, 26], [-1, 7, 111, 11], [1, 7, 111, 11]].map(([s, a, y, b]) => { // eight arms: children count them
      const d = `M${60 + s * Math.min(18, a)} 72Q${60 + s * a} ${y - 18} ${60 + s * a} ${y - 2}Q${60 + s * b} ${y + 4} ${60 + s * (b + 4)} ${y - 6}`; return l(d, '#B0486E', 11.5) + l(d, '#E8799C', 7); }).join('')
      + p('M60 8Q96 10 94 48Q92 66 84 80Q60 92 36 80Q28 66 26 48Q24 10 60 8Z', '#E8799C') + (sh ? '' : c(42, 24, 4.6, '#F5A9C0', 0) + c(53, 18, 3, '#F5A9C0', 0) + c(80, 30, 3.6, '#F5A9C0', 0)) + eyes(15, 50, 6.4) + smile(60, 62, 8, 4) + cheeks(26, 61, 5.6),

    yeti: () => two(s => p(`M${60 + s * 28} 78Q${60 + s * 50} 66 ${60 + s * 47} 36Q${60 + s * 40} 28 ${60 + s * 33} 38Q${60 + s * 34} 54 ${60 + s * 20} 64Z`, '#DCEFF8', 2.6, '#8DB8CE') + p(`M${60 + s * 47} 40Q${60 + s * 52} 24 ${60 + s * 41} 24Q${60 + s * 28} 24 ${60 + s * 33} 40Z`, '#7FB6DA'))
      + p('M26 104L20 96L26 86L21 76L28 64L25 50L33 42L32 28L44 26L48 15L60 20L72 15L76 26L88 28L87 42L95 50L92 64L99 76L94 86L100 96L94 104L82 110L72 106L60 112L48 106L38 110Z', '#EAF6FB', 2.6, '#8DB8CE') + two(s => p(`M${60 + s * 18} 24Q${60 + s * 20} 8 ${60 + s * 34} 6Q${60 + s * 34} 20 ${60 + s * 27} 30Z`, '#F2D49A'))
      + p('M60 38Q68 32 78 38Q86 50 78 62Q60 74 42 62Q34 50 42 38Q52 32 60 38Z', '#8FC4E4') + eyes(11, 49, 5) + smile(60, 58, 8, 4) + (sh ? '' : p('M52 60.5L55 66L58 62ZM62 62L65 66L68 60.500Z', '#fff', 0)) + cheeks(18, 57, 4) + two(s => e(60 + s * 18, 110, 14, 6, '#7FB6DA')),

    panda: () => two(s => c(60 + s * 27, 20, 11, '#45424C')) + p('M28 78Q24 112 60 112Q96 112 92 78Z', '#FBF7EE', 2.6, '#A89F92') + p('M30 74Q60 62 90 74L92 88Q60 78 28 88Z', '#45424C', 0) + e(60, 44, 34, 29, '#FBF7EE', 0, 2.6, '#A89F92')
      + (sh ? '' : two(s => e(60 + s * 14, 44, 9, 11, '#45424C', s * 24, 0) + c(60 + s * 13, 43, 5.4, '#fff', 0))) + eyes(13, 43, 4) + nose(60, 54, 5.4, 3.8) + smile(60, 60, 5, 3) + cheeks(25, 57) + l('M92 48L66 104', '#5E9E4E', 6) + (sh ? '' : l('M86 60L82 58M79 76L75 74', '#3F7A3A', 2.4))
      + p('M92 48Q104 32 114 38Q108 50 92 50ZM90 52Q108 54 108 66Q96 66 88 56Z', '#7DB862', 2.2) + two(s => e(60 + s * 23, 90, 9, 13, '#45424C', s * 40) + e(60 + s * 22, 106, 14, 9, '#45424C') + (sh ? '' : e(60 + s * 23, 106, 6, 4.4, '#E8B7BE', 0, 0))),

    chameleon: () => l('M4 100Q60 92 116 100', '#8A5A36', 9) + (sh ? '' : l('M10 97Q60 90 108 97', '#B07C4E', 2.6)) + l('M30 74Q8 70 12 52Q16 38 29 42Q39 48 32 57Q25 61 23 54', '#3E8C6A', 13) + l('M30 74Q8 70 12 52Q16 38 29 42Q39 48 32 57Q25 61 23 54', '#6CC48F', 8)
      + [44, 74].map(x => p(`M${x - 6} 76L${x - 9} 95Q${x} 101 ${x + 8} 95L${x + 7} 76Z`, '#4FA97B')).join('') + p('M24 78Q26 46 58 44Q66 22 84 18Q92 34 90 42Q112 46 114 60Q110 74 92 76Q76 92 50 88Q30 88 24 78Z', '#6CC48F') + (sh ? '' : p('M40 56L48 82L54 84L48 52ZM58 50L64 86L71 84L66 46Z', '#F4D35E', 0) + l('M114 60Q102 68 92 64', '#2F6F53', 2.6))
      + c(86, 48, 11, '#F4D35E') + eye(88, 48, 5) + (sh ? '' : `<circle cx="82" cy="66" r="4.600" fill="#F28B82" opacity=".55"/>`),

    crab: () => [-1, 1].map(s => [0, 1, 2, 3].map(i => l(`M${60 + s * 30} ${80 + i * 6}L${60 + s * (50 - i * 4)} ${80 + i * 9}L${60 + s * (54 - i * 6)} ${92 + i * 7}`, '#C44E3A', 5)).join('') + l(`M${60 + s * 32} 76Q${60 + s * 48} 72 ${60 + s * 44} 54`, '#C44E3A', 8)
      + p(`M${60 + s * 44} 58Q${60 + s * 24} 48 ${60 + s * 30} 24Q${60 + s * 36} 26 ${60 + s * 42} 38Q${60 + s * 44} 22 ${60 + s * 54} 22Q${60 + s * 62} 46 ${60 + s * 44} 58Z`, '#EE6C52') + l(`M${60 + s * 11} 66V48`, '#C44E3A', 5)).join('')
      + p('M22 82Q24 58 60 58Q96 58 98 82Q94 108 60 108Q26 108 22 82Z', '#EE6C52') + (sh ? '' : c(38, 74, 4, '#F79A80', 0) + c(48, 68, 2.6, '#F79A80', 0) + c(82, 74, 4, '#F79A80', 0)) + two(s => c(60 + s * 11, 44, 8.4, '#FFFBF1', 2.6, '#C44E3A')) + eyes(11, 44, 5) + smile(60, 84, 10, 5) + cheeks(24, 86, 5.4),

    lion: () => l('M84 100Q108 104 104 80', '#D99A42', 6) + p('M104 84Q92 76 102 62Q116 70 110 82Z', '#A8622E') + p('M36 78Q32 112 60 112Q88 112 84 78Z', '#F2BC62') + e(60, 96, 15, 15, '#FCE5B4', 0, 0) + p('M' + Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r = i % 2 ? 36 : 43; return `${(60 + Math.cos(a) * r).toFixed(1)} ${(48 + Math.sin(a) * r).toFixed(1)}`; }).join('L') + 'Z', '#B96D33')
      + two(s => c(60 + s * 24, 24, 8.4, '#F2BC62') + (sh ? '' : c(60 + s * 24, 24, 4, '#F3A9A0', 0))) + e(60, 50, 28, 26, '#F2BC62') + two(s => e(60 + s * 7, 61, 9, 7.4, '#FFF3DC', 0, 0)) + eyes(13, 45, 5) + p('M54 53H66L60 60Z', '#8A4A34', 1.6) + (sh ? '' : l('M60 60V63M52 64Q57 69 60 63Q63 69 68 64', INK, 2.4)) + cheeks(21, 57) + two(s => e(60 + s * 17, 109, 12, 6, '#F2BC62')),

    alien: () => (sh ? '' : p('M42 92L26 116H94L78 92Z', '#FFF0A8', 0)) + p('M28 74Q28 22 60 22Q92 22 92 74Z', '#D5F1F8', 2.6, '#7FB9CC') + l('M50 32Q46 14 38 12M70 32Q74 14 82 12', '#5E9E4E', 3.6) + c(37, 11, 5, '#F2C14E') + c(83, 11, 5, '#F2C14E') + p('M40 76Q34 36 60 34Q86 36 80 76Z', '#9AD46C')
      + eye(48, 52, 5) + eye(72, 52, 5) + eye(60, 45, 5) + smile(60, 62, 8, 4) + cheeks(20, 62, 4) + (sh ? '' : l('M36 56Q36 38 46 30', '#FFFFFF', 3.4)) + p('M6 82Q8 70 60 70Q112 70 114 82Q106 98 60 98Q14 98 6 82Z', '#8D86C9') + p('M20 77Q36 70 60 70Q84 70 100 77Q84 84 60 84Q36 84 20 77Z', '#B3ADE0', 0) + [22, 41, 60, 79, 98].map((x, i) => c(x, [84, 89, 91, 89, 84][i], 4.4, '#F2C14E')).join(''),
  };

  /* who they are. clue: read out the day before, so there's something to guess. fact: on the card. tint: the card's colour */
  const LIST = [
    { id: 'hedgehog', name: 'Bramble', what: 'hedgehog', tint: '#F3DDB8', clue: 'I am small and very spiky.', fact: 'Hedgehogs roll into a ball when they are scared.' },
    { id: 'owl', name: 'Twitch', what: 'owl', tint: '#CFE0F2', clue: 'I stay up all night.', fact: 'Owls can turn their heads nearly all the way round.' },
    { id: 'otter', name: 'Ripple', what: 'otter', tint: '#CDEBF3', clue: 'I love to swim, and I eat fish.', fact: 'Otters can close their ears under the water.' },
    { id: 'mole', name: 'Digby', what: 'mole', tint: '#E6D3B6', clue: 'I live under the ground.', fact: 'A mole can dig a tunnel longer than a bus in one day.' },
    { id: 'dragon', name: 'Ember', what: 'baby dragon', rare: true, tint: '#FFE3A0', clue: 'I have wings, and my sneezes are hot!', fact: 'When a baby dragon gets the giggles, it puffs out smoke.' },
    { id: 'badger', name: 'Humbug', what: 'badger', tint: '#D9E3CF', clue: 'I have stripes on my face.', fact: 'Badgers keep their homes very clean and tidy.' },
    { id: 'penguin', name: 'Waddle', what: 'penguin', tint: '#D5ECF7', clue: 'I am a bird, but I cannot fly.', fact: 'Penguins slide along the ice on their tummies.' },
    { id: 'tortoise', name: 'Pebble', what: 'tortoise', tint: '#E4EBC4', clue: 'I carry my house on my back.', fact: 'Some tortoises live for more than a hundred years.' },
    { id: 'bat', name: 'Flit', what: 'bat', tint: '#DCD3EE', clue: 'I sleep upside down.', fact: 'Bats find their way in the dark by listening for echoes.' },
    { id: 'triceratops', name: 'Rumble', what: 'triceratops', rare: true, tint: '#FFE3A0', clue: 'I have three horns, and I am very, very old!', fact: 'A triceratops was as heavy as an elephant.' },
    { id: 'fawn', name: 'Fern', what: 'fawn', tint: '#DCEBC9', clue: 'I have spots and long, thin legs.', fact: 'A fawn is a baby deer. Its spots help it to hide.' },
    { id: 'puffin', name: 'Skipper', what: 'puffin', tint: '#CFE6F5', clue: 'I have a big, bright beak.', fact: 'A puffin can carry lots of little fish in its beak at once.' },
    { id: 'octopus', name: 'Inky', what: 'octopus', tint: '#CBE7F0', clue: 'I have more arms than you!', fact: 'An octopus has three hearts and blue blood.' },
    { id: 'sloth', name: 'Snooze', what: 'sloth', tint: '#D8EBCB', clue: 'I am very, very slow.', fact: 'Sloths only climb down from their trees about once a week.' },
    { id: 'yeti', name: 'Flurry', what: 'yeti', rare: true, tint: '#FFE3A0', clue: 'I am big and furry, and I love the snow!', fact: 'Nobody has ever found a real yeti. Only you!' },
    { id: 'panda', name: 'Dumpling', what: 'panda', tint: '#DDEFCF', clue: 'I am black and white, and I munch all day.', fact: 'Pandas can spend twelve hours a day eating.' },
    { id: 'chameleon', name: 'Dapple', what: 'chameleon', tint: '#FBE6C4', clue: 'I can change my colour.', fact: 'A chameleon can look two ways at the same time.' },
    { id: 'crab', name: 'Nipper', what: 'crab', tint: '#F8E6BE', clue: 'I walk sideways. Watch your toes!', fact: 'Most crabs find it easier to walk sideways.' },
    { id: 'lion', name: 'Rory', what: 'lion cub', tint: '#F9E3BC', clue: 'I am a big cat, but I am still little.', fact: 'You can hear a grown-up lion roar from five miles away.' },
    { id: 'alien', name: 'Zib', what: 'space alien', rare: true, tint: '#FFE3A0', clue: 'I come from the stars, and I have three eyes!', fact: 'Zib flew past the moon to come and say hello.' },
  ];

  function draw(id, shadow) {
    if (!PICS[id]) return '';
    sh = !!shadow;
    try { return PICS[id](); } finally { sh = false; }
  }
  const svg = (id, shadow, cls = '') => `<svg viewBox="0 0 120 120" class="vis${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false">${draw(id, shadow)}</svg>`;
  window.VisitorArt = { LIST, draw, svg, has: id => !!PICS[id] };
})();
