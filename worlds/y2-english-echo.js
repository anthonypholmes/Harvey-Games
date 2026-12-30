/* =========================================================
   WORLD: Echo Hill (Meadow Words, Year 2, version 1.3)
   Spelling: homophones (words that sound the same), plurals, compound words, un-, and words with the
   treasure sound or a spelling to learn by heart. Suffixes and contractions are in Phonics Forest and Sentence
   Meadow, and thirty-two more tricky words are on the Tricky Word Trail, so none of them are repeated here.
   Every question is a choice of spellings for one gap. A right answer echoes back from the hill, spelt out large,
   then smaller and smaller.
   Level ids never change (saves use them). Every line Bonnie says is fixed text, listed in lines().
   Checked by tools/words-audit.mjs and tests/words-levels-test.html?world=echo.
   ========================================================= */
(() => {
'use strict';
const { $, $$, esc, fmt, rand, shuffle, say, sfx } = Meadow.ui;
const { bubble, later } = Meadow;
const PRAISE = ["Pawsome, {N}!", "Woof! Brilliant!", "You're a word wizard, {N}!", "Tail-waggingly good!", "Super job, {N}!", "Bone-tastic!", "Wow! Clever clogs!"];
const HINTS = ['Sniff Clue', 'Scout Tip!', 'Paw Help', 'Watch Me!'];
// what the speech bubble reads out (its text, without tags), for the voice-clip list
const text = h => String(h).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/* Every question: ask (its kind), s (with ___ for the gap), answer, wrong, why, pic (a picture, or none). */
const twin = (s, answer, wrong, why) => ({ ask: 'twin', s, answer, wrong, why });
/* Two words that only look alike (quiet and quite). */
const look = (s, answer, wrong, why) => ({ ask: 'look', s, answer, wrong, why });
const spell = (s, answer, wrong, why) => ({ ask: 'spell', s, answer, wrong, why });
/* One fox, two foxes: the reason follows from how the word ends. */
const more = (one, many, wrong, pic) => ({ ask: 'more', s: `One ${one}, two ___.`, one, answer: many, wrong, pic,
  why: /ies$/.test(many) ? `Change the y in ${one} to i, then add e s, to make ${many}.` : /[aeiou]y$/.test(one) ? `There is a vowel before the y in ${one}, so just add s to make ${many}.`
    : many === one + 'es' ? `Can you hear the extra beat? Add e s to ${one} to make ${many}.` : `Just add s to ${one} to make ${many}.` });
/* Sun + flower. */
const join = (first, answer, wrong, pic, means) => ({ ask: 'join', s: `${first}___`, first, answer, wrong, pic, means,
  why: `${first[0].toUpperCase() + first.slice(1)} and ${answer} join to make ${first + answer}.` });
const un = (word, means, wrong) => ({ ask: 'un', s: `___ means ${means}.`, answer: 'un' + word, wrong, means,
  why: `Add un to the front of ${word} to make un${word}.` });

const HILL = [
  { id: 'sound-twins', name: 'Sound Twins', tip: 'Some words sound just the same but have different spellings and different meanings. Think about what the word means in the sentence.', items: [
    twin('Can you ___ the boat?', 'see', ['sea'], 'See, with two e letters, is what you do with your eyes. The sea is full of water.'),
    twin('We paddled in the ___.', 'sea', ['see'], 'Sea, with e then a, is the salty water. We see with our eyes.'),
    twin('I will ___ six in June.', 'be', ['bee'], 'Be is a little verb. A bee is a buzzing insect.'),
    twin('A ___ buzzed past my ear.', 'bee', ['be'], 'Bee, with two e letters, is the buzzing insect.'),
    twin('The ___ is hot today.', 'sun', ['son'], 'Sun, with a u, shines in the sky. A son is somebody\'s boy.'),
    twin('The king has one ___, Prince Tom.', 'son', ['sun'], 'Son, with an o, is somebody\'s boy. The sun shines in the sky.'),
    twin('Mia has a ___ coat.', 'blue', ['blew'], 'Blue is a colour. Blew is what the wind did.'),
    twin('The wind ___ my hat off.', 'blew', ['blue'], 'Blew is what the wind did. Blue is a colour.'),
    twin('The owl comes out at ___.', 'night', ['knight'], 'Night is when it is dark. A knight wears armour, and has a silent k.'),
    twin('The brave ___ rode a horse.', 'knight', ['night'], 'Knight, with a silent k, wears armour. Night is when it is dark.'),
    twin('Please come over ___.', 'here', ['hear'], 'Here means this place. You hear with your ears.'),
    twin('Can you ___ the birds singing?', 'hear', ['here'], 'Hear has the word ear inside it, and you hear with your ears!')] },
  { id: 'trickier-twins', name: 'Trickier Twins', tip: 'These word twins are the trickiest of all. Say the sentence, then think about what the word is doing.', items: [
    twin('The ball is over ___.', 'there', ['their', "they're"], 'There tells us the place. It has the word here inside it.'),
    twin('The children put on ___ coats.', 'their', ['there', "they're"], 'Their means the coats belong to the children.'),
    twin('Look at the ducks. ___ swimming!', "They're", ['There', 'Their'], 'They\'re is short for they are. They are swimming!'),
    twin('The twins love ___ new puppy.', 'their', ['there', "they're"], 'Their means the puppy belongs to the twins.'),
    twin('We walked ___ the park.', 'to', ['too', 'two'], 'To tells us where we walked.'),
    twin('Ben wants to come ___.', 'too', ['to', 'two'], 'Too, with an extra o, means as well.'),
    twin('A bike has ___ wheels.', 'two', ['to', 'too'], 'Two is the number.'),
    twin('This soup is ___ hot to eat!', 'too', ['to', 'two'], 'Too, with an extra o, can mean more than you want.'),
    twin('Leo has ___ sister.', 'one', ['won'], 'One is the number. Won is what you did when you came first.'),
    twin('Ava ___ the race!', 'won', ['one'], 'Won means she came first. One is the number.'),
    twin('The brown ___ ate some honey.', 'bear', ['bare'], 'Bear is the big furry animal. Bare means with nothing on.'),
    twin('Tom ran on the sand with ___ feet.', 'bare', ['bear'], 'Bare means with nothing on. A bear is a big furry animal.'),
    look('Shh! Be ___, the baby is asleep.', 'quiet', ['quite'], 'Quiet means not noisy. Quite means a bit, like quite cold.'),
    look('It is ___ cold today.', 'quite', ['quiet'], 'Quite means a bit, or fairly. Quiet means not noisy.')] },
  { id: 'more-than-one', name: 'More Than One', tip: 'To make most words mean more than one, add s. If the word ends in s, x, c h or s h, add e s. You can hear it as an extra beat, like fox, foxes.', items: [
    more('dog', 'dogs', ['doges', 'dogz'], 'puppy'), more('tree', 'trees', ['treess', 'treez'], 'tree'), more('hat', 'hats', ['hates', 'hatz'], 'hat'),
    more('apple', 'apples', ['applse', 'applez'], 'apple'), more('book', 'books', ['bookes', 'bookz'], 'books'),
    more('fox', 'foxes', ['foxs', 'foxies'], 'fox'), more('box', 'boxes', ['boxs', 'boxies'], 'box'), more('bus', 'buses', ['buss', 'busies'], 'bus'),
    more('dress', 'dresses', ['dresss', 'dressies'], 'dress'), more('peach', 'peaches', ['peachs', 'peachies'], 'peach'), more('witch', 'witches', ['witchs', 'witchies'], 'witch'),
    more('brush', 'brushes', ['brushs', 'brushies'], 'brush')] },
  { id: 'berries-and-babies', name: 'Berries and Babies', tip: 'If a word ends in y, look at the letter before the y. If it is a, e, i, o or u, just add s. If it is any other letter, change the y to i, then add e s.', items: [
    more('baby', 'babies', ['babys', 'babyes'], 'baby'), more('berry', 'berries', ['berrys', 'berryes'], 'berries'), more('fly', 'flies', ['flys', 'flyes'], 'fly'),
    more('puppy', 'puppies', ['puppys', 'puppyes'], 'puppy'), more('pony', 'ponies', ['ponys', 'ponyes'], 'pony'), more('fairy', 'fairies', ['fairys', 'fairyes'], 'fairy'),
    more('cherry', 'cherries', ['cherrys', 'cherryes'], 'cherry'), more('party', 'parties', ['partys', 'partyes'], 'party'),
    more('key', 'keys', ['kies', 'keyes'], 'key'), more('monkey', 'monkeys', ['monkies', 'monkeyes'], 'monkey'), more('donkey', 'donkeys', ['donkies', 'donkeyes'], 'donkey'),
    more('toy', 'toys', ['toies', 'toyes'], 'teddy')] },
  { id: 'word-builders', name: 'Word Builders', tip: 'Two small words can join to make one new word, like snow and man make snowman. And you can add un to the front of a word to make it mean the opposite, like unwell.', items: [
    join('sun', 'flower', ['table', 'jump'], 'sunflower', 'a tall yellow flower'), join('foot', 'ball', ['sock', 'green'], 'ball', 'a game you play by kicking'),
    join('tooth', 'brush', ['comb', 'smile'], 'toothbrush', 'something to clean your teeth with'), join('rain', 'bow', ['wet', 'arrow'], 'rainbow', 'lots of colours in the sky'),
    join('butter', 'fly', ['swim', 'jam'], 'butterfly', 'an insect with pretty wings'), join('play', 'ground', ['carpet', 'laugh'], 'slide', 'a place for swings and slides'),
    un('happy', 'not happy', ['happily', 'happier']), un('tidy', 'not tidy', ['tidily', 'tidier']), un('kind', 'not kind', ['kindly', 'kindness']),
    un('fair', 'not fair', ['fairly', 'fairer']), un('lucky', 'not lucky', ['luckily', 'luckier']), un('lock', 'the opposite of lock', ['locked', 'locks'])] },
  { id: 'treasure-words', name: 'Treasure Words', tip: 'Some words just have to be learned by heart. In treasure, the middle sound is spelt with an s. Look at each word, and find the one that is spelt just right.', items: [
    spell('The pirate hid his ___.', 'treasure', ['trezure', 'tresher'], 'Treasure has e, a in it, then s, u, r, e.'),
    spell('Use a ruler to ___ the line.', 'measure', ['mezure', 'mesher'], 'Measure ends just like treasure, with s, u, r, e.'),
    spell('We had lunch at the ___ time.', 'usual', ['uzual', 'ushual'], 'Usual has an s in the middle: u, s, u, a, l.'),
    spell('We watched a film on ___.', 'television', ['televizhun', 'telivishon'], 'Television ends in s, i, o, n.'),
    spell('Please shut the ___.', 'door', ['dore', 'doar'], 'Door has two o letters in the middle, just like floor.'),
    spell('The cat sat on the ___.', 'floor', ['flore', 'flor'], 'Floor has two o letters in the middle, just like door.'),
    spell('Leo can ___ the tall tree.', 'climb', ['clime', 'klimb'], 'Climb has a silent b at the end.'),
    spell('We had a ___ day out.', 'great', ['grate', 'grayt'], 'Great, meaning very good, has e, a in the middle.'),
    spell('Be careful, or the cup will ___.', 'break', ['brake', 'braik'], 'Break, meaning smash, has e, a in the middle, just like great.'),
    spell('The film lasts for one ___.', 'hour', ['our', 'howr'], 'Hour, meaning sixty minutes, starts with a silent h.'),
    spell('Can you ___ your chair?', 'move', ['moove', 'muve'], 'Move has just one o, and an e at the end.'),
    spell('I practise so that I can ___.', 'improve', ['improove', 'impruve'], 'Improve ends like move, with o, v, e.'),
    spell('Gran put ___ in the cake.', 'sugar', ['shugar', 'suger'], 'Sugar sounds like it starts with s h, but it just has an s.'),
    spell('Are you ___ you locked the door?', 'sure', ['shure', 'shor'], 'Sure sounds like it starts with s h, but it just has an s.'),
    spell('Bonnie winked one ___.', 'eye', ['iye', 'eey'], 'Eye is the same forwards and backwards: e, y, e.'),
    spell('I can clap with ___ hands.', 'both', ['bowth', 'boath'], 'Both has just an o in the middle.'),
    spell('The ___ hugged a teddy.', 'child', ['chiled', 'chyld'], 'Child has just an i in the middle. Add r, e, n to make children.'),
    spell('The crown is made of ___.', 'gold', ['goald', 'gowld'], 'Gold is the word old, with a g at the front.')] },
];

const PROMPTS = {
  twin: 'These words sound the same. Which one fits?',
  look: 'These words look alike. Which one fits?',
  more: 'Choose the right spelling for more than one.',
  join: 'Which word joins on to make a new word?',
  un: 'Which word means the opposite?',
  spell: 'Choose the right spelling.',
};
const SAY = {
  twin: 'That one sounds right, but it means something else. Try another!',
  look: 'Look closely at the last letters. Try another!',
  more: 'Not quite. Look at how the word ends, then try another.',
  join: "Those two don't make a word. Try another!",
  un: 'Not that one. Look for a word that starts with un.',
  spell: 'Nearly! Look carefully at each letter, then try another.',
  reread: 'Listen carefully, then have another go!',
  takeAway: "I've taken away one answer that doesn't fit.",
  two: 'Think about what each word means. Which one makes sense here?',
  shiny: 'Tap the shiny answer!',
};
const cap = w => w[0].toUpperCase() + w.slice(1);
const full = it => cap(it.s.replace('___', it.answer));
/* What is read out. Hearing the word doesn't give away its spelling, so most sentences are read whole. */
const heard = it => it.ask === 'join' ? `${cap(it.first)} ... ${it.means}.` : it.ask === 'un' ? `Which word means ${it.means}?` : full(it);
const opener = it => it.ask === 'un' ? heard(it) : `${PROMPTS[it.ask]} ... ${heard(it)}`;

const CSS = `
/* ---------- Echo Hill (every class starts eh-, so nothing leaks into another world) ---------- */
.eh-prompt{text-align:center;font-family:var(--font-read);font-size:1.3rem;margin:0 0 8px}
.eh-card{position:relative;overflow:hidden;margin-top:14px;padding:16px 16px 74px;border-radius:20px;border:3px solid #C3D3E2;background:linear-gradient(#EAF4FB,#F8FBFD);text-align:center;font-family:var(--font-read);font-size:1.6rem;font-weight:700;line-height:1.45;color:#3B2A1A}
.eh-hill{position:absolute;left:0;right:0;bottom:0;width:100%;height:74px;display:block}
.eh-pic{font-size:2.2rem;line-height:1.1;margin-bottom:4px}
.eh-gap{display:inline-block;min-width:86px;border-bottom:4px dashed var(--accent);color:#2F5F2E;line-height:1.2}
.eh-keep{white-space:nowrap}
.eh-means{display:block;font-size:1.15rem;font-weight:400}
.eh-echo{position:absolute;left:0;right:0;bottom:8px;display:flex;justify-content:center;align-items:baseline;gap:14px;font-size:1.7rem;color:#1F3B22;line-height:1.2}
.eh-echo span{animation:eh-in .5s both}
.eh-echo span:nth-child(1){font-size:1em}
.eh-echo span:nth-child(2){font-size:.74em;animation-delay:.35s}
.eh-echo span:nth-child(3){font-size:.56em;animation-delay:.7s}
@keyframes eh-in{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:none}}
.eh-choices{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px}
.eh-choices.two{grid-template-columns:1fr 1fr}
.eh-choice{font-family:var(--font-read);font-size:1.35rem;font-weight:700;padding:10px 6px;min-height:60px;border-radius:24px;background:linear-gradient(180deg,#FFF,#F3EADA);border:3px solid var(--card-edge);border-bottom-width:6px;color:#3B2A1A;overflow-wrap:anywhere}
.eh-choice.wrong{opacity:.45;text-decoration:line-through 3px}
.eh-choice.right{background:linear-gradient(180deg,#D8F0C6,#A9D58C);border-color:var(--leaf-dark)}
.eh-choice.right::before{content:"";display:inline-block;width:1em;height:1em;vertical-align:-.14em;margin-right:.25em;background:var(--pic-tick) center/contain no-repeat}
.eh-choice.glow{box-shadow:0 0 0 5px rgba(242,193,78,.85)}
.eh-why{margin-top:14px;padding:12px 16px;border-radius:16px;background:#EAF5E1;border:2px solid var(--leaf);font-family:var(--font-read);font-size:1.15rem;line-height:1.45;color:#3B2A1A}
@media (max-width:560px){
  .eh-prompt{font-size:1.1rem;line-height:1.35}
  .eh-card{font-size:1.35rem;padding:10px 8px 62px;margin-top:10px}
  .eh-hill{height:62px}
  .eh-pic{font-size:1.8rem}
  .eh-keep{white-space:nowrap}
.eh-means{font-size:1.05rem}
  .eh-echo{font-size:1.5rem;gap:10px}
  .eh-echo.long{font-size:1.25rem}
  .eh-choice{font-size:1.1rem;padding:8px 3px;min-height:54px}
  .eh-choices{gap:8px;margin-top:10px}
  .eh-why{font-size:1.05rem;padding:10px 12px;margin-top:10px}
}
@media (prefers-reduced-motion:reduce){.eh-echo span{animation:none}}
`;
const HILLS = '<svg class="eh-hill" viewBox="0 0 400 74" preserveAspectRatio="none" aria-hidden="true"><path d="M0 74 V44 Q60 6 130 34 T270 26 T400 40 V74 Z" fill="#BFDDB0"/><path d="M0 74 V60 Q90 26 200 46 T400 52 V74 Z" fill="#A6D08F"/></svg>';

function play(it, ctx) {
  const prompt = PROMPTS[it.ask], hearText = heard(it), word = it.ask === 'join' ? it.first + it.answer : it.answer;
  const choices = shuffle([it.answer, ...it.wrong]);
  const gap = '<span class="eh-gap" id="ehGap"><span aria-hidden="true">?</span><span class="sr">blank</span></span>';
  ctx.area.innerHTML = `<p class="eh-prompt">${MeadowArt.pic('mountain')} ${esc(prompt)}</p>
    <div class="row-btns"><button class="btn small" id="hear">${MeadowArt.pic('sound-light')} Hear it</button></div>
    <div class="eh-card">${it.pic ? `<div class="eh-pic" aria-hidden="true">${MeadowArt.pic(it.pic).repeat(it.ask === 'more' ? 2 : 1)}</div>` : ''}<div id="ehLine">${esc(it.s).replace(/___(\S*)/, (m, end) => `${it.ask === 'join' ? ' + ' : ''}<span class="eh-keep">${gap}${end}</span>`)}</div>
      ${it.ask === 'join' ? `<span class="eh-means">${esc(it.means)}</span>` : ''}${HILLS}<div id="ehEcho" aria-hidden="true"></div></div>
    <div class="eh-choices ${choices.length === 2 ? 'two' : ''}" id="ehWork">${choices.map(w => `<button class="eh-choice" data-w="${esc(w)}" aria-label="${esc(w)}${it.ask === 'join' ? '' : ', ' + w.replace(/[^A-Za-z]/g, '').split('').join(' ')}">${esc(w)}</button>`).join('')}</div>
    <div id="ehWhy"></div>`;
  const buttons = () => $$('#ehWork .eh-choice'), isRight = b => b.dataset.w === it.answer;
  const cross = b => { b.classList.remove('glow'); b.classList.add('wrong'); b.disabled = true; b.setAttribute('aria-label', `${b.dataset.w}, not this one`); };
  buttons().forEach(b => { b.onclick = () => {
    if (Meadow.isBusy() || b.disabled) return;
    if (!isRight(b)) { cross(b); Meadow.wrong(SAY[it.ask]); return; }
    b.classList.remove('glow'); b.classList.add('right'); b.setAttribute('aria-label', `${b.dataset.w}, correct`);
    buttons().forEach(x => { x.disabled = true; });
    $('#ehGap').textContent = it.answer;
    $('#ehEcho').innerHTML = `<div class="eh-echo ${word.length > 7 ? 'long' : ''}">${`<span>${esc(word)}</span>`.repeat(3)}</div>`;
    $('#ehWhy').innerHTML = `<div class="eh-why" role="status">${MeadowArt.pic('bulb')} ${esc(it.why)}</div>`;
    Meadow.correct($('#ehLine'), { sayFirst: it.why.replace(/[.!?]$/, ''), hold: 3000 });
  }; });
  $('#hear').onclick = () => say(hearText, { rate: .8 });
  ctx.hints([
    () => { later(() => say(hearText, { rate: .75 }), 1400); return SAY.reread; },
    () => esc(ctx.level.tip),
    // with two left, taking one away would give the answer
    () => { const left = buttons().filter(b => !isRight(b) && !b.disabled); if (left.length < 2) return SAY.two; cross(left[0]); return esc(SAY.takeAway); },
    () => { buttons().filter(isRight).forEach(b => b.classList.add('glow')); return esc(`${it.why} ${SAY.shiny}`); },
  ]);
  bubble(fmt(ctx.index === 0 ? `Echo, echo! Ready, {N}? ${prompt}` : rand(["Here's another one!", 'Can you do this one?', 'Listen for the echo!'])), false);
  later(() => say(opener(it), { rate: .85 }), 300);
}

/* Every line Bonnie can say in this world (for tools/make-voice.mjs). */
function lines() {
  const out = [], add = (...xs) => xs.forEach(x => out.push(fmt(x)));
  const hint = (tier, html) => add(text(`<b>${HINTS[tier]}</b> ${html}`));
  hint(0, SAY.reread); hint(2, esc(SAY.takeAway)); hint(2, SAY.two);
  HILL.forEach(L => {
    hint(1, esc(L.tip));
    L.items.forEach(it => {
      add(opener(it), heard(it), SAY[it.ask], it.why.replace(/[.!?]$/, '') + '!');
      hint(3, esc(`${it.why} ${SAY.shiny}`));
    });
  });
  return out;
}

Meadow.registerWorld({
  id: 'y2-english-echo', subject: 'english', year: 2,
  name: 'Echo Hill', tag: 'Spelling twins & word building', icon: 'mountain', color: '#3F7CA8', tint: '#DDEBF5',
  perLevel: 6, praise: PRAISE, hintNames: HINTS, css: CSS, play, lines,
  levels: HILL,
});
})();
