/* =========================================================
   WORLD: Grammar Garden (Meadow Words, Year 2, version 1.3)
   Word classes and tense: nouns, verbs, adjectives (and noun phrases), adverbs, past and present, and
   the -ing form with is, are, was and were. Sentence types, joining words, commas and apostrophes are in
   Sentence Meadow, and suffixes are in Phonics Forest, so none of them are repeated here.
   Three kinds of question: 'tap' (find the words in a sentence), 'sort' (present or past?) and 'pick'
   (choose the word for the gap). A right answer makes a flower bloom in the flower bed.
   Level ids never change (saves use them). Every line Bonnie says is fixed text, listed in lines().
   Checked by tools/words-audit.mjs and tests/words-levels-test.html?world=grammar.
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

/* Tap: the sentence, its word class, every word of that class in it, and why. */
const tap = (cls, s, targets, why) => ({ kind: 'tap', cls, s, targets, why });
/* Pick: the kind of choice (ask), the sentence or phrase with ___, the right word, two wrong ones, why.
   from: a sentence shown above it, to be changed. */
const pick = (ask, s, answer, wrong, why, from) => ({ kind: 'pick', ask, s, answer, wrong, why, from });
/* Sort: a sentence that is in the present or the past, and why. */
const sort = (s, tense, why) => ({ kind: 'sort', s, tense, why });

const GARDEN = [
  { id: 'naming-words', name: 'Naming Words', tip: 'A noun is a naming word. It names a person, an animal, a place or a thing, like girl, dog, park or ball.', items: [
    tap('noun', 'The frog sat on a log.', ['frog', 'log'], 'Frog and log are nouns. A frog is an animal, and a log is a thing.'),
    tap('noun', 'A bee landed on the flower.', ['bee', 'flower'], 'Bee and flower are nouns. A bee is an animal, and a flower is a thing.'),
    tap('noun', 'The cat chased a mouse.', ['cat', 'mouse'], 'Cat and mouse are nouns. They both name animals.'),
    tap('noun', 'The children ran to the beach.', ['children', 'beach'], 'Children and beach are nouns. Children are people, and a beach is a place.'),
    tap('noun', 'A teacher opened the window.', ['teacher', 'window'], 'Teacher and window are nouns. A teacher is a person, and a window is a thing.'),
    tap('noun', 'The farmer fed the pigs.', ['farmer', 'pigs'], 'Farmer and pigs are nouns. A farmer is a person, and pigs are animals.'),
    tap('noun', 'The train went over the bridge.', ['train', 'bridge'], 'Train and bridge are nouns. They both name things.'),
    tap('noun', 'An owl hooted in the forest.', ['owl', 'forest'], 'Owl and forest are nouns. An owl is an animal, and a forest is a place.'),
    tap('noun', 'The baby dropped a spoon.', ['baby', 'spoon'], 'Baby and spoon are nouns. A baby is a person, and a spoon is a thing.'),
    tap('noun', 'The rabbit nibbled a carrot.', ['rabbit', 'carrot'], 'Rabbit and carrot are nouns. A rabbit is an animal, and a carrot is a thing.'),
    tap('noun', 'The doctor drove to the hospital.', ['doctor', 'hospital'], 'Doctor and hospital are nouns. A doctor is a person, and a hospital is a place.'),
    tap('noun', 'A spider climbed up the wall.', ['spider', 'wall'], 'Spider and wall are nouns. A spider is an animal, and a wall is a thing.')] },
  { id: 'doing-words', name: 'Doing Words', tip: 'A verb is a doing word. It tells us what someone or something does, like run, eat or sing.', items: [
    tap('verb', 'Mia kicked the ball.', ['kicked'], 'Kicked is the verb. It tells us what Mia did.'),
    tap('verb', 'The dog barks at the postman.', ['barks'], 'Barks is the verb. It tells us what the dog does.'),
    tap('verb', 'Tom eats a crunchy apple.', ['eats'], 'Eats is the verb. It tells us what Tom does.'),
    tap('verb', 'The birds sing in the trees.', ['sing'], 'Sing is the verb. It tells us what the birds do.'),
    tap('verb', 'Ava opened the door.', ['opened'], 'Opened is the verb. It tells us what Ava did.'),
    tap('verb', 'The horse gallops across the field.', ['gallops'], 'Gallops is the verb. It tells us what the horse does.'),
    tap('verb', 'Leo builds a tall tower.', ['builds'], 'Builds is the verb. It tells us what Leo does.'),
    tap('verb', 'Gran baked a chocolate cake.', ['baked'], 'Baked is the verb. It tells us what Gran did.'),
    tap('verb', 'The ducks swim in the pond.', ['swim'], 'Swim is the verb. It tells us what the ducks do.'),
    tap('verb', 'Priya climbed the old tree.', ['climbed'], 'Climbed is the verb. It tells us what Priya did.'),
    tap('verb', 'Ben hid under the table.', ['hid'], 'Hid is the verb. It tells us what Ben did.'),
    tap('verb', 'Bonnie digs a deep hole.', ['digs'], 'Digs is the verb. It tells us what Bonnie does.')] },
  { id: 'describing-words', name: 'Describing Words', tip: 'An adjective is a describing word. It tells us what a noun is like, such as red, tiny or soft. Put them together and you grow a noun phrase, like the tiny red boat.', items: [
    tap('adjective', 'The tiny mouse squeaked.', ['tiny'], 'Tiny is the adjective. It tells us what the mouse was like.'),
    tap('adjective', 'Leo pulled on his stripy socks.', ['stripy'], 'Stripy is the adjective. It tells us what the socks were like.'),
    tap('adjective', 'A hungry seagull stole the chips.', ['hungry'], 'Hungry is the adjective. It tells us what the seagull was like.'),
    tap('adjective', 'The wooden bridge creaked.', ['wooden'], 'Wooden is the adjective. It tells us what the bridge was like.'),
    tap('adjective', 'Priya found a shiny shell.', ['shiny'], 'Shiny is the adjective. It tells us what the shell was like.'),
    tap('adjective', 'The muddy puppy jumped up.', ['muddy'], 'Muddy is the adjective. It tells us what the puppy was like.'),
    pick('adjective', 'the ___ kite', 'red', ['flew', 'gently'], 'Red is an adjective. The red kite is a noun phrase, because it tells us more about the kite.', 'the kite'),
    pick('adjective', 'a ___ dragon', 'fierce', ['roared', 'loudly'], 'Fierce is an adjective. A fierce dragon is a noun phrase, because it tells us more about the dragon.', 'a dragon'),
    pick('adjective', 'the ___ blanket', 'soft', ['slept', 'softly'], 'Soft is an adjective. The soft blanket is a noun phrase, because it tells us more about the blanket.', 'the blanket'),
    pick('adjective', 'a ___ castle', 'tall', ['climb', 'slowly'], 'Tall is an adjective. A tall castle is a noun phrase, because it tells us more about the castle.', 'a castle'),
    pick('adjective', 'the ___ soup', 'hot', ['ate', 'hungrily'], 'Hot is an adjective. The hot soup is a noun phrase, because it tells us more about the soup.', 'the soup'),
    pick('adjective', 'a ___ puddle', 'deep', ['splashed', 'deeply'], 'Deep is an adjective. A deep puddle is a noun phrase, because it tells us more about the puddle.', 'a puddle')] },
  { id: 'how-words', name: 'How Words', tip: 'An adverb can tell us how something is done. Lots of adverbs end in l, y, like quickly, loudly and sadly.', items: [
    tap('adverb', 'Bonnie crept quietly past the cat.', ['quietly'], 'Quietly is the adverb. It tells us how Bonnie crept.'),
    tap('adverb', 'The snail moved slowly along the path.', ['slowly'], 'Slowly is the adverb. It tells us how the snail moved.'),
    tap('adverb', 'Ava sang loudly in the bath.', ['loudly'], 'Loudly is the adverb. It tells us how Ava sang.'),
    tap('adverb', 'Tom carefully carried the eggs.', ['carefully'], 'Carefully is the adverb. It tells us how Tom carried the eggs.'),
    tap('adverb', 'The rain fell heavily on the roof.', ['heavily'], 'Heavily is the adverb. It tells us how the rain fell.'),
    tap('adverb', 'The stars twinkled brightly in the sky.', ['brightly'], 'Brightly is the adverb. It tells us how the stars twinkled.'),
    pick('adverb', 'Mia smiled ___ at her friend.', 'kindly', ['kind', 'kindness'], 'Kindly is an adverb. It tells us how Mia smiled.'),
    pick('adverb', 'The tortoise walked ___ up the hill.', 'slowly', ['slow', 'slowness'], 'Slowly is an adverb. It tells us how the tortoise walked.'),
    pick('adverb', 'The children played ___ in the garden.', 'happily', ['happy', 'happiness'], 'Happily is an adverb. It tells us how the children played.'),
    pick('adverb', 'Leo held the chick ___ in his hands.', 'gently', ['gentle', 'gentleness'], 'Gently is an adverb. It tells us how Leo held the chick.'),
    pick('adverb', 'The lion roared ___ at the hyenas.', 'fiercely', ['fierce', 'fierceness'], 'Fiercely is an adverb. It tells us how the lion roared.'),
    pick('adverb', 'Priya ___ finished her puzzle.', 'quickly', ['quick', 'quickness'], 'Quickly is an adverb. It tells us how Priya finished her puzzle.')] },
  { id: 'now-or-then', name: 'Now or Then?', tip: 'The present tense tells us about now. The past tense tells us about something that has already happened. Lots of past tense verbs end in e, d, like jumped, but some change, like run and ran.', items: [
    sort('Bonnie sleeps in her basket.', 'present', 'Sleeps is in the present tense. In the past, it would be slept.'),
    sort('Mia painted a picture.', 'past', 'Painted is in the past tense. It has already happened.'),
    sort('Leo rides his bike.', 'present', 'Rides is in the present tense. In the past, it would be rode.'),
    sort('The bus stopped at the lights.', 'past', 'Stopped is in the past tense. It has already happened.'),
    sort('The cat sits on the wall.', 'present', 'Sits is in the present tense. In the past, it would be sat.'),
    sort('Ava found a gold coin.', 'past', 'Found is the past tense of find. It has already happened.'),
    pick('tense', 'Yesterday, Tom ___ over the puddle.', 'jumped', ['jumps', 'jumping'], 'Yesterday tells us it is in the past, so jumps changes to jumped.', 'Today, Tom jumps over the puddle.'),
    pick('tense', 'Last week, Ava ___ with her kite.', 'played', ['plays', 'playing'], 'Last week tells us it is in the past, so plays changes to played.', 'Today, Ava plays with her kite.'),
    pick('tense', 'Yesterday, we ___ to the beach.', 'went', ['go', 'goed'], 'Go is a tricky verb. In the past, it changes to went.', 'Today, we go to the beach.'),
    pick('tense', 'Last summer, Priya ___ in the sea.', 'swam', ['swims', 'swimmed'], 'Swim is a tricky verb. In the past, it changes to swam.', 'Today, Priya swims in the sea.'),
    pick('tense', 'Mia opened the box and ___ inside.', 'looked', ['looks', 'looking'], 'Opened is in the past, so looked needs to be in the past too.'),
    pick('tense', 'Jack sat down and ___ his lunch.', 'ate', ['eats', 'eating'], 'Sat is in the past, so ate needs to be in the past too.'),
    pick('tense', 'The bell rings and the children ___ outside.', 'run', ['ran', 'running'], 'Rings is in the present, so run needs to be in the present too.')] },
  { id: 'caught-in-the-act', name: 'Caught in the Act', tip: 'We use am, is or are for something happening now, like Tom is running. We use was or were for something that was happening before, like Tom was running.', items: [
    pick('ing', 'Yesterday, Bonnie ___ digging in the sand.', 'was', ['is', 'were'], 'Yesterday is in the past, and there is one Bonnie, so we use was.'),
    pick('ing', 'Right now, the ducks ___ swimming.', 'are', ['is', 'were'], 'It is happening now, and there is more than one duck, so we use are.'),
    pick('ing', 'Right now, Tom ___ reading a book.', 'is', ['was', 'are'], 'It is happening now, and there is one Tom, so we use is.'),
    pick('ing', 'Last night, the stars ___ shining.', 'were', ['are', 'was'], 'Last night is in the past, and there is more than one star, so we use were.'),
    pick('ing', 'Right now, I ___ brushing my teeth.', 'am', ['is', 'was'], 'It is happening now, and we say I am, so we use am.'),
    pick('ing', 'Yesterday, the girls ___ singing a song.', 'were', ['are', 'was'], 'Yesterday is in the past, and there is more than one girl, so we use were.'),
    pick('ing', 'Last week, Leo ___ staying with Gran.', 'was', ['is', 'were'], 'Last week is in the past, and there is one Leo, so we use was.'),
    pick('ing', 'Right now, the cat ___ climbing the curtains!', 'is', ['are', 'was'], 'It is happening now, and there is one cat, so we use is.'),
    pick('ing', 'Right now, we ___ playing a game.', 'are', ['is', 'were'], 'It is happening now, and we means more than one person, so we use are.'),
    pick('ing', 'Yesterday, it ___ raining all day.', 'was', ['is', 'were'], 'Yesterday is in the past, and we say it was, so we use was.'),
    pick('ing', 'Last summer, the bees ___ buzzing in the garden.', 'were', ['are', 'was'], 'Last summer is in the past, and there is more than one bee, so we use were.'),
    pick('ing', 'Last night, the owl ___ hooting in the tree.', 'was', ['is', 'were'], 'Last night is in the past, and there is one owl, so we use was.')] },
];

const PROMPTS = {
  noun: 'Find the two nouns. Nouns are naming words.',
  verb: 'Find the verb. A verb is a doing word.',
  adjective: 'Find the adjective. An adjective is a describing word.',
  adverb: 'Find the adverb. It tells us how something is done.',
  sort: 'Is this sentence in the present or the past?',
  pickadjective: 'Choose an adjective to grow a noun phrase.',
  pickadverb: 'Choose the adverb that tells us how.',
  picktense: 'Choose the verb that fits the sentence.',
  picking: 'Choose the word that fits the sentence.',
};
const SAY = {
  noun: 'Not that one. Does it name a person, an animal, a place or a thing?',
  verb: 'Not that one. Which word tells us what somebody does?',
  adjective: 'Not that one. Which word tells us what something is like?',
  adverb: 'Not that one. Which word tells us how it was done?',
  sort: 'Look at the verb again. Is it happening now, or has it already happened?',
  pickadjective: 'That word does not tell us what it is like. Try another!',
  pickadverb: 'Read it with that word in. Does it sound right? Lots of how words end in l, y.',
  picktense: 'Look for clues. Is the sentence about now, or about the past?',
  picking: 'Is it happening now, or before? And is it one, or more than one?',
  oneMore: 'Yes! Now find the other one.',
  reread: 'Listen carefully, then have another go!',
  narrow: "I've made some of the words that can't be it paler.",
  takeAway: "I've taken away one answer that doesn't fit.",
  shiny: 'Tap the shiny answer!',
};
const keyFor = it => it.kind === 'tap' ? it.cls : it.kind === 'sort' ? 'sort' : 'pick' + it.ask;
const clean = w => w.replace(/[^A-Za-z']/g, '');
const full = it => it.kind === 'pick' ? it.s.replace('___', it.answer) : it.s;
const heard = it => (it.from ? it.from.replace(/([^.!?])$/, '$1.') + ' ' : '') + it.s.replace('___', '...');
/* What Bonnie says when it's right: the finished sentence (when there was a gap), then why. */
const solved = it => it.kind === 'pick' && it.ask !== 'adjective' ? `${full(it)} ${it.why}` : it.why;

const flower = col => `<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M20 52 V24" stroke="#4C7E4A" stroke-width="4" stroke-linecap="round"/><path d="M20 42 q-12 -2 -13 -12 q12 0 13 12 M20 38 q12 -2 13 -12 q-12 0 -13 12" fill="#7DB862"/>
  <ellipse class="gg-bud" cx="20" cy="20" rx="5" ry="8" fill="#7DB862"/><g class="gg-bloom">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="20" cy="7" rx="6.5" ry="8.5" fill="${col}" transform="rotate(${a} 20 16)"/>`).join('')}<circle cx="20" cy="16" r="5" fill="#F7D24A"/></g></svg>`;
const COLS = ['#F07CA8', '#F08A3C', '#B58BE0'];

const CSS = `
/* ---------- Grammar Garden (every class starts gg-, so nothing leaks into another world) ---------- */
.gg-prompt{text-align:center;font-family:var(--font-read);font-size:1.3rem;margin:0 0 8px}
.gg-line{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 6px;padding:16px;border-radius:20px 20px 0 0;background:#F7F0E2;border:3px solid #E5D6BA;border-bottom:0;margin:14px 0 0;font-family:var(--font-read);font-size:1.6rem;font-weight:700;line-height:1.4;color:#3B2A1A}
.gg-line.gg-text{display:block;text-align:center}
.gg-from{text-align:center;font-family:var(--font-read);font-size:1.25rem;margin:8px 0 0}
.gg-word{font:inherit;color:inherit;background:#fff;border:2px solid var(--card-edge);border-bottom-width:4px;border-radius:12px;padding:4px 10px;min-width:44px;min-height:46px}
.gg-word.right{background:#D8F0C6;border-color:var(--leaf-dark)}
.gg-word.right::after{content:"";display:inline-block;width:1em;height:1em;vertical-align:-.14em;margin-left:.25em;background:var(--pic-tick) center/contain no-repeat}
.gg-word.wrong{text-decoration:line-through 3px;opacity:.5}
.gg-word.pale{opacity:.35}
.gg-gap{display:inline-block;min-width:86px;border-bottom:4px dashed var(--accent);text-align:center;color:#2F5F2E;line-height:1.2}
.gg-bed{display:flex;justify-content:center;gap:18px;height:58px;padding-top:4px;border-radius:0 0 20px 20px;border:3px solid #E5D6BA;border-top:0;background:linear-gradient(#F7F0E2 0 42px,#8A5A36 42px)}
.gg-bed svg{width:40px;height:50px;overflow:visible}
.gg-bloom{transform:scale(0);transform-origin:20px 18px;transition:transform .45s cubic-bezier(.3,1.6,.5,1)}
.gg-bed .open .gg-bloom{transform:scale(1)}
.gg-choices{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px}
.gg-choices.two{grid-template-columns:1fr 1fr}
.gg-choice{font-family:var(--font-read);font-size:1.35rem;font-weight:700;padding:10px 8px;min-height:60px;border-radius:24px;background:linear-gradient(180deg,#FFF,#F3EADA);border:3px solid var(--card-edge);border-bottom-width:6px;color:#3B2A1A;overflow-wrap:anywhere}
.gg-choice small{display:block;font-family:var(--font-ui);font-size:1rem;font-weight:600;color:#5E5548}
.gg-choice.wrong{opacity:.45;text-decoration:line-through 3px}
.gg-choice.right{background:linear-gradient(180deg,#D8F0C6,#A9D58C);border-color:var(--leaf-dark)}
.gg-choice.right::before{content:"";display:inline-block;width:1em;height:1em;vertical-align:-.14em;margin-right:.25em;background:var(--pic-tick) center/contain no-repeat}
.gg-word.glow,.gg-choice.glow{box-shadow:0 0 0 5px rgba(242,193,78,.85)}
.gg-why{margin-top:14px;padding:12px 16px;border-radius:16px;background:#EAF5E1;border:2px solid var(--leaf);font-family:var(--font-read);font-size:1.15rem;line-height:1.45;color:#3B2A1A}
@media (max-width:560px){
  .gg-prompt{font-size:1.1rem;line-height:1.35}
  .gg-line{font-size:1.35rem;padding:12px 8px;margin-top:10px}
  .gg-word{padding:3px 8px}
  .gg-choice{font-size:1.1rem;padding:8px 4px;min-height:54px}
  .gg-choices{gap:8px;margin-top:10px}
  .gg-why{font-size:1.05rem;padding:10px 12px;margin-top:10px}
}
@media (prefers-reduced-motion:reduce){.gg-bloom{transition:none}}
`;

function play(it, ctx) {
  const k = keyFor(it), prompt = PROMPTS[k], hearText = heard(it), nFlowers = it.kind === 'tap' ? it.targets.length : 1;
  ctx.area.innerHTML = `<p class="gg-prompt">${MeadowArt.pic('tulip')} ${esc(prompt)}</p>
    <div class="row-btns"><button class="btn small" id="hear">${MeadowArt.pic('sound-light')} Hear it</button></div>
    ${it.from ? `<p class="gg-from">${esc(it.from)} <span aria-hidden="true">${MeadowArt.pic('arrow-down')}</span></p>` : ''}
    <div id="ggLine"></div>
    <div class="gg-bed" id="ggBed" aria-hidden="true">${Array.from({ length: nFlowers }, (_, i) => `<span>${flower(COLS[(ctx.index + i) % COLS.length])}</span>`).join('')}</div>
    <div id="ggWork"></div><div id="ggWhy"></div>`;
  const line = $('#ggLine');
  const bloom = () => { const f = $$('#ggBed span').find(x => !x.classList.contains('open')); if (f) f.classList.add('open'); };
  const done = el => { bloom(); $('#ggWhy').innerHTML = `<div class="gg-why" role="status">${MeadowArt.pic('bulb')} ${esc(it.why)}</div>`; Meadow.correct(el, { sayFirst: solved(it).replace(/[.!?]$/, ''), hold: 3000 }); };
  const cross = b => { b.classList.remove('glow'); b.classList.add('wrong'); b.disabled = true; b.setAttribute('aria-label', `${b.dataset.w}, not this one`); };
  const tick = b => { b.classList.remove('glow'); b.classList.add('right'); b.disabled = true; b.setAttribute('aria-label', `${b.dataset.w}, correct`); };
  let buttons, isRight, narrow;

  if (it.kind === 'tap') {
    const ws = it.s.split(' ');
    line.className = 'gg-line';
    line.innerHTML = ws.map(w => `<button class="gg-word" data-w="${esc(clean(w))}" aria-label="${esc(clean(w))}">${esc(w)}</button>`).join('');
    buttons = () => $$('#ggLine .gg-word'); isRight = b => it.targets.includes(b.dataset.w);
    narrow = () => { shuffle(buttons().filter(b => !isRight(b) && !b.disabled)).slice(0, -1).forEach(b => { b.classList.add('pale'); b.disabled = true; }); return SAY.narrow; };
  } else {
    const choices = it.kind === 'sort' ? [['present', 'Present', 'happening now'], ['past', 'Past', 'already happened']] : shuffle([it.answer, ...it.wrong]).map(w => [w, w, '']);
    const answer = it.kind === 'sort' ? it.tense : it.answer;
    line.className = 'gg-line gg-text';
    line.innerHTML = it.kind === 'sort' ? esc(it.s) : esc(it.s).replace('___', '<span class="gg-gap" id="ggGap"><span aria-hidden="true">?</span><span class="sr">blank</span></span>');
    $('#ggWork').innerHTML = `<div class="gg-choices ${choices.length === 2 ? 'two' : ''}">${choices.map(([v, t, sub]) => `<button class="gg-choice" data-w="${esc(v)}">${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`).join('')}</div>`;
    buttons = () => $$('#ggWork .gg-choice'); isRight = b => b.dataset.w === answer;
    // with two choices, taking one away would give the answer: Bonnie rereads the tip's question instead
    narrow = () => { if (it.kind === 'sort') return SAY.sort; const b = buttons().find(b => !isRight(b) && !b.disabled); if (b) cross(b); return SAY.takeAway; };
  }
  buttons().forEach(b => { b.onclick = () => {
    if (Meadow.isBusy() || b.disabled) return;
    if (!isRight(b)) { cross(b); Meadow.wrong(SAY[k]); return; }
    tick(b);
    if (it.kind === 'tap' && buttons().some(x => isRight(x) && !x.classList.contains('right'))) { bloom(); sfx.pop(); bubble(SAY.oneMore); return; }
    if (it.kind === 'pick') $('#ggGap').textContent = it.answer;
    if (it.kind !== 'tap') buttons().forEach(x => { x.disabled = true; });
    done(it.kind === 'tap' ? b : line);
  }; });
  $('#hear').onclick = () => say(hearText, { rate: .8 });
  ctx.hints([
    () => { later(() => say(hearText, { rate: .75 }), 1400); return SAY.reread; },
    () => esc(ctx.level.tip),
    () => esc(narrow()),
    () => { buttons().filter(b => isRight(b) && !b.disabled).forEach(b => b.classList.add('glow')); return esc(`${it.why} ${SAY.shiny}`); },
  ]);
  bubble(fmt(ctx.index === 0 ? `Let's get growing, {N}! ${prompt}` : rand(["Here's another one!", 'Can you do this one?', "Let's grow another flower!"])), false);
  later(() => say(`${prompt} ... ${hearText}`, { rate: .85 }), 300);
}

/* Every line Bonnie can say in this world (for tools/make-voice.mjs). */
function lines() {
  const out = [], add = (...xs) => xs.forEach(x => out.push(fmt(x)));
  const hint = (tier, html) => add(text(`<b>${HINTS[tier]}</b> ${html}`));
  hint(0, SAY.reread); hint(2, esc(SAY.narrow)); hint(2, esc(SAY.takeAway)); hint(2, SAY.sort); add(SAY.oneMore);
  GARDEN.forEach(L => {
    hint(1, esc(L.tip));
    L.items.forEach(it => {
      const k = keyFor(it), h = heard(it);
      add(`${PROMPTS[k]} ... ${h}`, h, SAY[k], solved(it).replace(/[.!?]$/, '') + '!');
      hint(3, esc(`${it.why} ${SAY.shiny}`));
    });
  });
  return out;
}

Meadow.registerWorld({
  id: 'y2-english-grammar', subject: 'english', year: 2,
  name: 'Grammar Garden', tag: 'Nouns, verbs & tenses', icon: 'tulip', color: '#D9596B', tint: '#FBE3E6',
  perLevel: 6, praise: PRAISE, hintNames: HINTS, css: CSS, play, lines,
  levels: GARDEN,
});
})();
