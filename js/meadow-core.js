/* =========================================================
   Meadow core: the shared engine for every Meadow game.

   It owns everything that must be the same in every game:
   the save (meadow-save-v1) and the one-off copy from the old saves,
   the star and bone rules, the world map and level picker, the
   level-complete screen, the Bone Shop, the grown-ups area, Bonnie's
   drawing, sounds, confetti and the top bar.

   A world file only describes content and calls this API:
     Meadow.registerWorld(world)        add a world (see README for the shape)
     Meadow.startGame({ subject, … })   draw the game on the page
     Meadow.correct(el)                 a right answer (1 bone)
     Meadow.wrong(msg)                  a wrong answer (counts as a mistake)
     Meadow.helped(tier)                Bonnie's help reached this tier
     Meadow.askedBonnie(el)             the child asked Bonnie (first time in a level: +1 bone)
     Meadow.finishLevel()               end the level now (normally automatic)

   The old saves (harvey-splitter-v1, meadowWords_english_v1,
   meadowClubhouse_sound) are only ever READ, never changed.
   ========================================================= */
(() => {
'use strict';

const SAVE_VERSION = 1;
const DEFAULT_KEY = 'meadow-save-v1';
const OLD_KEYS = { shared: 'harvey-splitter-v1', words: 'meadowWords_english_v1', club: 'meadowClubhouse_sound' };

/* ---------- the rules (Bones v1.1) ----------
   Practice is never limited; only how fast bones come in on repeat plays.
   The first NORMAL_RUNS_PER_DAY plays of a level each day are normal runs: a bone per right answer.
   Later plays that day are extra practice runs: no answer bones, EXTRA_RUN_BONES for finishing.
   New best stars and asking Bonnie pay on every run. There is no daily cap across the game. */
const RULES = {
  ANSWER_BONES: 1,        // every right answer in a normal run, flat; no multipliers
  ASK_BONES: 1,           // the first time Bonnie is asked in a run (any run)
  BONES_PER_NEW_STAR: 3,  // level complete: 3 bones for each star better than the best so far (any run)
  NORMAL_RUNS_PER_DAY: 2, // per level, per day
  EXTRA_RUN_BONES: 3,     // finishing an extra practice run
  // Bigger streaks (1.2): extra bones for right answers in a row without Bonnie's help, in normal runs and walks only
  // (extra practice pays none, so replaying an easy level can't farm them). 5 in a row: 2; 10, 15, 20…: 3 each.
  streakBones: n => (n === 5 ? 2 : n >= 10 && n % 5 === 0 ? 3 : 0),
  starsFor: ({ mistakes, helps }) => (mistakes <= 1 && helps === 0 ? 3 : mistakes <= 4 && helps <= 1 ? 2 : 1),
  starBonus: (stars, prevBest) => RULES.BONES_PER_NEW_STAR * Math.max(0, stars - prevBest),
};

/* ---------- old saves stored progress by position; these are the new, stable ids ----------
   The world files must use exactly these ids (they are never renamed or reused). */
const OLD_IDS = {
  english: [
    ['y2-english-phonics', ['a-e', 'i-e-o-e', 'u-e-e-e', 'ai-ay', 'ee-ea-igh-ie']],
    ['y2-english-tricky-words', ['trail-starters', 'where-there', 'would-could-should', 'water-money', 'big-tricky-words']],
    ['y2-english-sentences', ['capital-letters', 'full-stop-or-question', 'exclamation', 'word-order', 'super-sentences']],
    ['y2-english-stories', ['rhyme-time', 'who', 'where-and-what', 'mixed-questions', 'longer-stories']],
  ],
  maths: [
    ['y2-maths-partitioning', ['teen-numbers', 'tens-and-ones', 'missing-parts', 'hundreds', 'tricky-zeros', 'split-another-way', 'thousands', 'partition-to-add']],
    ['y2-maths-number-lines', ['full-tick-trails', 'stepping-stones', 'midpoint-explorers', 'tens-boundaries', 'froggy-jumps']],
    ['y2-maths-arrays', ['bone-groups', 'grid-builder', 'swapping-tree', 'times-tables-harvest', 'word-problems']],
    ['y2-maths-sharing', ['equal-sharing', 'grouping', 'half-a-pond', 'quarter-splitting', 'inverse-check']],
  ],
};

/* ---------- shop stock (prices unchanged) ---------- */
const STARTER_PRIZES = [
  [30, 'Choose the after-school snack', 'You pick the snack.'],
  [40, 'Stay up 10 mins late', 'Ten extra minutes before bed.'],
  [50, 'Be the DJ for the car journey', 'You choose the music.'],
  [100, '15 mins extra gaming/screen time', 'A bit more screen time.'],
  [120, 'Choose tonight’s dessert', 'You pick the pudding.'],
  [150, '30 minutes later bedtime', 'Half an hour later to bed.'],
  [300, 'Special treat from the corner shop', 'Pick a treat at the shop.'],
  [400, 'Choose the Friday night family movie', 'You pick the film.'],
  [500, 'Small toy or trading card pack', 'For example Pokémon or other collectible cards.'],
  [1000, 'Trip to the bowling alley', 'A family bowling trip.'],
  [1200, 'Small buildable toy set', 'Choose a small building set.'],
  [1500, 'Special weekend outing with a parent', 'A big day out together.'],
].map(([cost, title, desc], i) => ({ id: 'u' + i, cost, title, desc }));
/* Bonnie's gear (the Bone Shop's Gear tab). Each item goes in one slot, so she can wear a hat, something on her
   face and something round her neck all at once. The save keeps them in hat, face and neck
   (1.3 added a toy beside her, kept in toy; owned ones are all listed in owned.hats, the name it had before there were slots). */
const SLOTS = [
  { id: 'head', key: 'hat', name: 'Hats and helmets', off: 'Take it off' },
  { id: 'face', key: 'face', name: 'Glasses and eyepatches', off: 'Take them off' },
  { id: 'neck', key: 'neck', name: 'Collars, capes and jetpacks', off: 'Take it off' },
  { id: 'toy', key: 'toy', name: 'Toys by her side', off: 'Put it away' }, // 1.3
];
const HATS = [
  { id: 'collar-red', slot: 'neck', name: 'Red Collar', cost: 30 },
  { id: 'collar-blue', slot: 'neck', name: 'Blue Collar', cost: 40 },
  { id: 'eyepatch', slot: 'face', name: 'Pirate Eyepatch', cost: 50 },
  { id: 'sunglasses', slot: 'face', name: 'Cool Sunglasses', cost: 60 },
  { id: 'bandana', slot: 'neck', name: 'Spotty Bandana', cost: 60 },
  { id: 'specs', slot: 'face', name: 'Clever Specs', cost: 70 },
  { id: 'bowtie', slot: 'neck', name: 'Purple Bow Tie', cost: 70 },
  { id: 'ninja', slot: 'head', name: 'Ninja Headband', cost: 75 },
  { id: 'party', slot: 'head', name: 'Party Hat', cost: 75 },
  { id: 'bobble', slot: 'head', name: 'Bobble Hat', cost: 80 },
  { id: 'flowers', slot: 'head', name: 'Flower Crown', cost: 90 },
  { id: 'pixelshades', slot: 'face', name: 'Pixel Shades', cost: 100 },
  { id: 'wizardspecs', slot: 'face', name: 'Wizard Glasses', cost: 120 }, // 1.2: big round wire specs (kept generic: no scar, no names)
  { id: 'scarf', slot: 'neck', name: 'Christmas Scarf', cost: 100 },
  { id: 'chef', slot: 'head', name: 'Chef’s Hat', cost: 110 },
  { id: 'santa', slot: 'head', name: 'Santa Hat', cost: 120 },
  { id: 'headphones', slot: 'head', name: 'DJ Headphones', cost: 130 },
  { id: 'headset', slot: 'head', name: 'Gaming Headset', cost: 140 },
  { id: 'wizard', slot: 'head', name: 'Wizard Hat', cost: 150 },
  { id: 'cape', slot: 'neck', name: 'Superhero Cape', cost: 180 },
  { id: 'cowboy', slot: 'head', name: 'Cowboy Hat', cost: 200 },
  { id: 'space', slot: 'head', name: 'Space Helmet', cost: 220 },
  { id: 'knight', slot: 'head', name: 'Knight’s Helmet', cost: 240 },
  { id: 'medal', slot: 'neck', name: 'Gold Medal', cost: 250 },
  { id: 'jetpack', slot: 'neck', name: 'Jetpack', cost: 280 },
  { id: 'crown', slot: 'head', name: 'Crown', cost: 300 },
  // 1.3: more to dress up in, and toys
  { id: 'garland', slot: 'neck', name: 'Flower Garland', cost: 65 },
  { id: 'hearts', slot: 'face', name: 'Heart Glasses', cost: 80 },
  { id: 'propeller', slot: 'head', name: 'Propeller Cap', cost: 85 },
  { id: 'starspecs', slot: 'face', name: 'Star Glasses', cost: 90 },
  { id: 'frog', slot: 'head', name: 'Froggy Hat', cost: 95 },
  { id: 'unicorn', slot: 'head', name: 'Unicorn Horn', cost: 160 },
  { id: 'clever', slot: 'head', name: 'Clever Cap', cost: 170 },
  { id: 'dino', slot: 'head', name: 'Dinosaur Hood', cost: 190 },
  { id: 'wings', slot: 'neck', name: 'Butterfly Wings', cost: 210 },
  { id: 'ball', slot: 'toy', name: 'Tennis Ball', cost: 40 },
  { id: 'duck', slot: 'toy', name: 'Squeaky Duck', cost: 55 },
  { id: 'football', slot: 'toy', name: 'Football', cost: 75 },
  { id: 'teddy', slot: 'toy', name: 'Cuddly Teddy', cost: 100 },
  { id: 'drum', slot: 'toy', name: 'Marching Drum', cost: 130 },
  { id: 'rocket', slot: 'toy', name: 'Toy Rocket', cost: 180 },
  { id: 'robot', slot: 'toy', name: 'Robot Friend', cost: 220 },
];
const itemOf = id => HATS.find(h => h.id === id);
const slotKey = id => { const it = itemOf(id); return it ? SLOTS.find(x => x.id === it.slot).key : null; };
const THEMES = [
  { id: 'day', name: 'Daytime Meadow', cost: 0, sw: 'linear-gradient(#F6EBD3,#E7D9B8)' },
  { id: 'sunset', name: 'Sunset Trail', cost: 100, sw: 'linear-gradient(#F7968C,#FFBE6E)' },
  { id: 'sea', name: 'Under the Sea', cost: 200, sw: 'radial-gradient(circle at 70% 35%,rgba(255,255,255,.85) 0 6%,transparent 7%),radial-gradient(circle at 58% 62%,rgba(255,255,255,.7) 0 4%,transparent 5%),linear-gradient(#D4F3F1,#4FA3C0)' },
  { id: 'night', name: 'Spooky Moonlit Night', cost: 250, sw: 'radial-gradient(circle at 75% 30%,#FFF6D5 0 10%,transparent 11%),linear-gradient(#1E2340,#3A3F6B)' },
  { id: 'christmas', name: 'Christmas Lights', cost: 350, sw: 'radial-gradient(circle at 22% 32%,#FF5A4E 0 8%,transparent 9%),radial-gradient(circle at 50% 24%,#FFD24A 0 8%,transparent 9%),radial-gradient(circle at 78% 32%,#6EDB7A 0 8%,transparent 9%),radial-gradient(circle at 30% 75%,#fff 0 3%,transparent 4%),radial-gradient(circle at 68% 68%,#fff 0 3%,transparent 4%),linear-gradient(#173B2C,#2E5E44)' },
  { id: 'snow', name: 'Winter Snow', cost: 400, sw: 'linear-gradient(#EEF5FB,#B4D4F0)' },
  { id: 'pixel', name: '8-Bit Meadow', cost: 150, sw: 'linear-gradient(90deg,transparent 0 20%,#fff 20% 45%,transparent 45%) 0 22%/100% 10% no-repeat,linear-gradient(#8ED3FF 0 62%,#63C74D 62% 80%,#4FA83D 80%)' },
  { id: 'autumn', name: 'Autumn Woods', cost: 180, sw: 'radial-gradient(circle at 24% 34%,#C9532B 0 9%,transparent 10%),radial-gradient(circle at 70% 26%,#E08A3C 0 11%,transparent 12%),radial-gradient(circle at 52% 60%,#B5722C 0 8%,transparent 9%),linear-gradient(#FBE6C2,#E5B878)' },
  { id: 'rainbow', name: 'Rainbow Sky', cost: 280, sw: 'radial-gradient(circle at 50% 100%,#CDEBFA 0 38%,#A98BD8 39% 45%,#6FB2E8 46% 52%,#8BCB76 53% 59%,#FFE07A 60% 66%,#F6A35C 67% 73%,#EE7A7A 74% 80%,transparent 81%),linear-gradient(#BFE6F8,#EAF7FD)' },
  { id: 'candy', name: 'Candy Land', cost: 380, sw: 'repeating-linear-gradient(45deg,#FFD3E4 0 12px,#FFF3F8 12px 24px)' },
  { id: 'space', name: 'Outer Space', cost: 300, sw: 'radial-gradient(circle at 72% 32%,#F6B66A 0 14%,transparent 15%),radial-gradient(circle at 25% 70%,#fff 0 2%,transparent 3%),radial-gradient(circle at 45% 25%,#fff 0 2%,transparent 3%),linear-gradient(#0F1430,#2A2470)' },
  { id: 'volcano', name: 'Volcano Island', cost: 450, sw: "url('data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%2290%22><rect width=%22160%22 height=%2290%22 fill=%22%232A1A17%22/><circle cx=%2280%22 cy=%2290%22 r=%2270%22 fill=%22%23FF7A30%22 opacity=%22.35%22/><path d=%22M20 90 L66 30 H94 L140 90 Z%22 fill=%22%235A3A32%22/><path d=%22M66 30 H94 L88 38 Q84 34 80 44 Q76 34 72 38 Z%22 fill=%22%23FF8A3D%22/><path d=%22M80 44 Q78 60 72 70 Q82 62 84 48 Z%22 fill=%22%23FF8A3D%22/><circle cx=%2272%22 cy=%2218%22 r=%225%22 fill=%22%236B4A44%22/><circle cx=%2284%22 cy=%2210%22 r=%227%22 fill=%22%236B4A44%22/><circle cx=%2296%22 cy=%2216%22 r=%225%22 fill=%22%236B4A44%22/></svg>') center/cover" },
];
/* Bonnie's coat colours (Bone Shop). Each sets the three fur colours she is drawn with.
   Chocolate is the real Bonnie, so everyone starts with it. */
const COATS = [
  { id: 'chocolate', name: 'Chocolate (the real Bonnie)', line: 'chocolate coat', cost: 0, fur: '#9a6440', dk: '#74472a', lt: '#c99568' },
  { id: 'golden', name: 'Golden', line: 'golden coat', cost: 60, fur: '#d6a24a', dk: '#a8772f', lt: '#f0cf8a' },
  { id: 'apricot', name: 'Apricot', line: 'apricot coat', cost: 75, fur: '#e0975a', dk: '#b26c34', lt: '#f7c99a' },
  { id: 'red', name: 'Fox Red', line: 'fox red coat', cost: 90, fur: '#b5532e', dk: '#86391e', lt: '#dc9067' },
  { id: 'cream', name: 'Cream', line: 'cream coat', cost: 120, fur: '#e6cfa6', dk: '#c2a273', lt: '#f7ead2' },
  { id: 'black', name: 'Black', line: 'black coat', cost: 150, fur: '#4b403a', dk: '#2e2622', lt: '#8e7d70' },
  { id: 'silver', name: 'Silver Grey', line: 'silver grey coat', cost: 200, fur: '#9d9893', dk: '#706b66', lt: '#cdc9c4' },
  // 1.3: two for fun
  { id: 'blueberry', name: 'Blueberry', line: 'blueberry coat', cost: 180, fur: '#6f8fc9', dk: '#48659c', lt: '#b4c8ec' },
  { id: 'candyfloss', name: 'Candyfloss Pink', line: 'candyfloss coat', cost: 220, fur: '#eb9dbd', dk: '#c26d92', lt: '#fbd3e2' },
];
const coatOf = id => COATS.find(c => c.id === id) || COATS[0];
const coatVars = c => `--fur:${c.fur};--fur-dk:${c.dk};--fur-lt:${c.lt}`;
const PRIZE_TIERS = [[0, 'Little treats'], [100, 'Small prizes'], [300, 'Medium prizes'], [1000, 'Big goals']];
const tierOf = cost => PRIZE_TIERS.filter(([min]) => cost >= min).pop()[1];
const SAVED = MeadowArt.pic('tick') + ' Saved'; // shown beside a grown-ups box once it's kept
const prizePic = t => { t = String(t).toLowerCase();
  return /snack/.test(t) ? 'cookie' : /dj|music/.test(t) ? 'note' : /screen|gaming|tablet/.test(t) ? 'tv' : /dessert|pudding/.test(t) ? 'ice-cream'
    : /bed|stay up|late/.test(t) ? 'moon' : /shop|treat/.test(t) ? 'sweets' : /movie|film/.test(t) ? 'film' : /bowling/.test(t) ? 'bowling'
    : /build|lego/.test(t) ? 'bricks' : /toy|card/.test(t) ? 'teddy' : /outing|trip|park/.test(t) ? 'park' : /dinner/.test(t) ? 'pizza' : 'gift'; };

/* ---------- Bonnie's words that are the same in every game ---------- */
const LINES = {
  praise: ['Pawsome, {N}!', 'Woof! Brilliant!', 'Tail-waggingly good!', 'Super job, {N}!', 'Bone-tastic!', 'Wow! Clever clogs!'],
  watched: 'Well done for watching and learning, {N}!',
  oops: ['Nearly! Have another sniff.', 'Ooh, so close! Try again.', "That's okay — mistakes help our brains grow!", 'Not quite. You can do it, {N}!'],
  // tapping Bonnie: a friendly hello (changed 23 November 2026 from tickling lines, some of which read badly to grown-ups)
  tickles: ['Woof! Hello, {N}!', 'Boop! You found my nose!', 'High paw, {N}!', 'My ears went all flippy-floppy!', 'Woof! Is it snack time yet?',
    'Ooh, are we playing a game?', 'Sniff sniff… I smell a clever explorer!', 'Woof! I was just thinking about bones!', 'You make me so happy, {N}!',
    'Ooh, that makes my tail wag!', 'Hee hee! My paws have gone all wiggly!', 'Ha ha! My whiskers are wobbling!'],
  // the Easter egg: tap her lots of times quickly and she does a spinning jump
  tickleEgg: ['Okay, okay! Watch my super spin!', 'So much fun! Time for a happy dance!', "Woof! You're my best buddy, {N}!"],
  finish: { 3: "WOW, {N}! Three stars! You're a superstar!", 2: 'Brilliant work, {N}! Two shiny stars!', 1: 'You did it, {N}! Every try makes you stronger!' },
  already3: 'You already have 3 stars here: great practice!',
  stillBest: { 1: 'Your best here is still 1 star. Great practice!', 2: 'Your best here is still 2 stars. Great practice!' },
  // Bones v1.1: the 3rd and later plays of a level in a day
  extraPractice: "You came back for more, {N}! This one's extra practice. Finish it for 3 bonus bones!",
  extraDone: '3 extra practice bones for you!',
  // maths levels start with 2 easy warm-up questions that don't count for stars
  warmUp: "Let's warm up with two easy ones, {N}!",
  // Bonnie's Walk
  walkStart: ['Walkies! Come on {N}, five quick questions on our walk!', "Woof! Lead the way, {N}! Let's see what we find on our walk."],
  walkOops: ["Hmm, let's sniff that one out together!", "Ooh, tricky! Let's have another look together.", "Let's work it out together, {N}!"],
  walkDone: ['What a lovely walk, {N}! Thank you for coming with me!', 'Walk done! My paws are so happy, {N}!', 'Hooray! We did the whole walk together, {N}!'],
  walkStop: "Stop the walk? That's okay, I'll wait for you!",
  levelStop: 'Leave this level? Your bones are safe. Finish it another time to win the stars!',
  locked: 'Finish the level before to unlock this one!',
  paid: 'This level is in the full game. Go and get a grown-up!',
  fullGame: 'Woof! Every world is open now! Thank you!',
  shownAll: "I've shown you the answer, {N}! Now you have a go.",
  shopWelcome: 'Welcome to my shop, {N}! Bones from Meadow Maths and Meadow Words all go in the same bone bowl.', // until something is bought
  shopBack: ['Welcome back to my shop, {N}!', 'Ooh, what shall we look at today?', 'Hello again, {N}! Have a look around.'],
  // the shop's lines come in lists, so a child trying things on doesn't hear the same words every time
  hatOn: ['Do I look smart?', 'How do I look?', 'Ooh, I like this one!', 'Ta-da! What do you think?', 'Is this me, {N}?', 'Very fancy!'],
  hatOff: ['Ahh, that feels breezy!', 'Back to plain old me!', "Ahh, that's comfy too!"],
  toyOut: ['Ooh, can we play?', 'My favourite!', 'Shall we play, {N}?'], // 1.3
  toyOff: ['Tidy-up time!', 'All put away!'],
  race: { hello: 'Can you beat your own best time?', go: 'Ready, steady, go!', first: 'Brilliant! Now you have a time to beat.', // Beat your time (1.3)
    best: 'Wow, {N}! That is your fastest ever!', same: 'The same as your best! So close!', done: 'Great running! Your best time is still there to beat.' },
  // Bonnie's Big Quiz (1.3, js/meadow-quiz.js). "next" is said whether the answer was right or not, so it must never say which
  quiz: { hello: "It's time for my Big Quiz! Ten questions, and no rush at all.",
    next: ['Answer in! Here comes the next one.', 'Thank you! On we go.', 'Stamped! Next question.', 'Popped in my bag! Ready for another?'],
    skip: "That's okay! We'll look at that one together later.", half: 'Half way there! Have a wiggle if you like.', last: 'Here comes the very last one!',
    end: { all: 'Ten out of ten, {N}! You knew every single one!', most: 'Wow, {N}! You knew so many of those!', some: 'Well done, {N}! You finished my whole quiz!',
      few: "You kept going right to the end, {N}. I'm so proud of you!" },
    look: "Let's look at the tricky ones together. You can ask me for help now!", looked: 'We worked them all out together! Great teamwork, {N}!',
    stop: "Stop the quiz? That's okay, we can do a new one another day." },
  theme: ["Ooh, it's beautiful! Thank you, {N}!", 'Wow, my room looks amazing!', 'I love it in here, {N}!'],
  grownUp: 'Go and get a grown-up! They hold the button to say yes.',
  prize: 'Hooray, {N}! Go and tell your grown-up what you unlocked!',
  testVoice: 'Hello {N}! I am Bonnie. Shall we play together?',
  // Bonnie's first-time help: each is said once per player, with a glowing ring on the thing to tap
  tipWalk: 'Start here! Come for a walk with me.',
  tipAsk: "Stuck? Tap Ask Bonnie and we'll do it together.",
  tipShop: "You've got bones! Come and see my shop.",
  // Ranks (1.2): a new rank, at the end of a level or walk. One for each rank from Pup 2 (index 1) to Legend 3 (index 11).
  // The steps are said as words ("Ranger two"), so each is one recorded line; the badge shows "Ranger 2".
  rankUp: [null, "Woof! You're Pup two now, {N}!", "Woof woof! You're Pup three now, {N}!",
    "Hooray, {N}! You're an Explorer now!", "Brilliant, {N}! You're Explorer two now!", "Super, {N}! You're Explorer three now!",
    "Wow, {N}! You're a Ranger now!", "Amazing, {N}! You're Ranger two now!", "Fantastic, {N}! You're Ranger three now!",
    "WOW, {N}! You're a Legend now! My tail can't stop wagging!", "Legendary, {N}! You're Legend two now!", "The very top, {N}! You're Legend three! A true meadow Legend!"],
  // the rank badge (the maps) and the journal's Ranks page: where you are and how far to the next (cut at the number)
  rankNow: (rank, n, next) => `You're ${rank}! ${n} more ${n === 1 ? 'bone' : 'bones'} to ${next}.`,
  rankTop: "You're Legend three, the very top rank! A true meadow Legend!",
};
const TIP_IDS = ['walk', 'ask', 'shop']; // Bonnie's first-time help (see BONNIE'S FIRST-TIME HELP)
const DEFAULT_HINTS = ['Sniff Clue', 'Scout Tip!', 'Paw Help', 'Watch Me!'];

/* ---------- tiny helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rand = a => a[Math.floor(Math.random() * a.length)];
const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* A name always starts with a capital, like Bonnie's: "harvey" → "Harvey", "mary-jane o'neil" → "Mary-Jane O'Neil". */
const nameCase = n => String(n).replace(/(^|[\s'’-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());
const nameOf = () => (S && S.name) || 'friend';
const fmt = s => String(s).replaceAll('{N}', nameOf());
/* STORY CHARACTERS: the children in the questions and stories, like the Sarah and Jack of a school textbook.
   The player's own name ({N}) is only for greetings and praise. It is never part of a question, so every
   child gets the same questions and Bonnie can always read them in her own voice (a sentence about Sarah is
   recorded with her name in it).
   A question picks its character when it is made (Meadow.character()), so what is written, what is said and
   the answer all name the same child. Use the same bank in every world and every year. */
const CHARACTERS = [
  { name: 'Sarah', pronoun: 'she', their: 'her' }, { name: 'Jack', pronoun: 'he', their: 'his' },
  { name: 'Lucy', pronoun: 'she', their: 'her' }, { name: 'Oliver', pronoun: 'he', their: 'his' },
  { name: 'Mia', pronoun: 'she', their: 'her' }, { name: 'Tom', pronoun: 'he', their: 'his' },
  { name: 'Priya', pronoun: 'she', their: 'her' }, { name: 'Ben', pronoun: 'he', their: 'his' },
  { name: 'Ava', pronoun: 'she', their: 'her' }, { name: 'Leo', pronoun: 'he', their: 'his' },
];
/* When tools/make-voice.mjs lists the lines to record, a question names a stand-in, and the tool then makes the
   line for every character. Otherwise a rarely made question could miss some characters' recordings. */
const STAND_IN = { name: 'Qqstorynameqq', pronoun: 'Qqstorypronounqq', their: 'Qqstorytheirqq' };
const character = () => (typeof window !== 'undefined' && window.__VOICE_LINES_ONLY__ ? STAND_IN : CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]);
const wait = ms => new Promise(r => setTimeout(r, ms));
const todayGB = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/* Bones v1.1: the device's local date as YYYY-MM-DD. clock() can be swapped by the tests (Meadow.setClock). */
let clock = () => new Date();
const pad2 = n => String(n).padStart(2, '0');
const localDay = (d = clock()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
/* A new day clears the counts. If the date has gone backwards, the stored day and its counts are kept. */
function rollDay(s) {
  const t = localDay();
  if (!s.daily.day || t > s.daily.day) s.daily = { day: t, normalRuns: {} };
  return s.daily;
}
/* How many normal runs this level has had today (without changing the save). */
function runsToday(s, key) {
  const t = localDay(), d = s.daily;
  return d.day && t <= d.day ? d.normalRuns[key] || 0 : 0;
}
/* The Monday that starts this week (local date), as YYYY-MM-DD. */
function weekStart(d = clock()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return localDay(x);
}
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/* A YYYY-MM-DD day moved by n days (local time). */
function shiftDay(day, n) { const [y, m, d] = day.split('-').map(Number); return localDay(new Date(y, m - 1, d + n)); }
const WALK_DAYS_KEPT = 90, BONE_DAYS_KEPT = 21, PENDING_VISITORS = 10;
const STARTS_DAYS_KEPT = 90, STARTS_MAX = 2000; // level starts, for the grown-ups "this week" panel
const START_VIAS = ['map', 'again', 'next'];     // how a level was started: its stone on the map, or Play again / Next level
const QUIZZES_MAX = 100; // finished Big Quizzes kept for the grown-ups page, both games together
const STAR_LOG_MAX = 500; // plenty for a year of new stars; the oldest go first
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const int = (v, lo = 0, hi = Infinity) => Math.min(hi, Math.max(lo, Math.floor(+v || 0)));

/* =========================================================
   SAVE: one object in meadow-save-v1
   ========================================================= */
let KEY = DEFAULT_KEY;
let S = null; // the save, always re-read before a change

// Bonnie's Treasure Chest: the 6 treasures a dig can find (stable ids, saved in s.treasures; see keepTreasure)
const TREASURE_IDS = ['golden-bone', 'lost-ball', 'teddy-bear', 'shiny-jewel', 'gold-coin', 'tiny-crown'];
function readJSON(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
function blankSave() {
  return {
    version: SAVE_VERSION, name: null, bones: 0, hat: null, face: null, neck: null, toy: null, theme: 'day', coat: 'chocolate',
    sound: true, voice: true, readAloud: false, voiceRate: 0.9, clubSound: true, music: true,
    owned: { hats: [], themes: ['day'], coats: ['chocolate'] },
    rewards: STARTER_PRIZES.map(r => ({ ...r })), redeemed: [],
    stars: {}, logs: {},
    settings: { unlockAll: {}, years: null },
    daily: { day: null, normalRuns: {} }, // Bones v1.1: normal runs per level today (local date)
    starLog: [], // each time a level's best stars went up: { key, from, to, day }
    walks: { days: {}, last: null, streak: 0, topic: null }, // Bonnie's Walk: finished walks per day, the streak, the last walk's first maths world
    earned: 0, rankBest: 0, rankSeen: 0, // Ranks (1.2): every bone ever earned, the highest rank reached, the highest already celebrated (see RANKS)
    times: {}, // Beat your time (1.3): { runId: { best (seconds), day, runs, last } } (js/meadow-race.js)
    boneDays: {}, // bones earned each day (1.3), for the family leaderboard; the last BONE_DAYS_KEPT days
    visitors: { n: 0, last: null, cards: {}, show: [] }, // the daily visitor (1.3): see js/meadow-visitors.js
    quizzes: [], // Bonnie's Big Quiz (1.3): [{ day, subject, qs: [[world/level, 1 or 0], …] }], newest last (js/meadow-quiz.js)
    bosses: {}, // Boss levels (1.2): { worldId: { day, wins } } for each Captain Croak beaten (see BOSS)
  };
}
const cleanPrize = (r, i) => ({ id: String(r.id || 'p' + i), title: String(r.title || 'Prize').slice(0, 60), desc: String(r.desc || '').slice(0, 120), cost: int(r.cost, 1, 9999) || 1 });
/* Makes any loaded save safe to use: right shapes, sensible numbers. */
function normalise(raw) {
  const s = Object.assign(blankSave(), isObj(raw) ? raw : {});
  s.version = SAVE_VERSION;
  s.name = typeof s.name === 'string' && s.name.trim() ? nameCase(s.name.trim().slice(0, 30)) : null;
  s.bones = int(s.bones, 0, 99999);
  // the eyepatch used to be worn as a hat: it moves to the face slot
  if (slotKey(s.hat) === 'face' && !s.face) s.face = s.hat;
  ['hat', 'face', 'neck', 'toy'].forEach(k => { s[k] = slotKey(s[k]) === k ? s[k] : null; });
  s.theme = THEMES.some(t => t.id === s.theme) ? s.theme : 'day';
  ['sound', 'voice', 'clubSound', 'music'].forEach(k => { s[k] = s[k] !== false; });
  s.readAloud = !!s.readAloud;
  s.voiceRate = Math.min(1.2, Math.max(0.6, +s.voiceRate || 0.9));
  const o = isObj(s.owned) ? s.owned : {};
  s.owned = { hats: [...new Set((o.hats || []).filter(h => itemOf(h)))],
    themes: [...new Set(['day', ...(o.themes || []).filter(t => THEMES.some(x => x.id === t))])],
    coats: [...new Set(['chocolate', ...(o.coats || []).filter(c => COATS.some(x => x.id === c))])] };
  s.coat = s.owned.coats.includes(s.coat) ? s.coat : 'chocolate';
  s.rewards = Array.isArray(s.rewards) ? s.rewards.filter(isObj).map(cleanPrize) : STARTER_PRIZES.map(r => ({ ...r }));
  s.redeemed = Array.isArray(s.redeemed) ? s.redeemed.filter(isObj) : [];
  const stars = {}; if (isObj(s.stars)) Object.entries(s.stars).forEach(([k, v]) => { v = int(v, 0, 3); if (v) stars[k] = v; });
  s.stars = stars;
  s.logs = isObj(s.logs) ? s.logs : {};
  const d = isObj(s.daily) ? s.daily : {}, runs = {};
  if (isObj(d.normalRuns)) Object.entries(d.normalRuns).forEach(([k, v]) => { v = int(v, 0, 99); if (v) runs[k] = v; });
  s.daily = { day: typeof d.day === 'string' && DAY_RE.test(d.day) ? d.day : null, normalRuns: runs };
  s.starLog = (Array.isArray(s.starLog) ? s.starLog : []).filter(e => isObj(e) && typeof e.key === 'string' && typeof e.day === 'string' && DAY_RE.test(e.day))
    .map(e => ({ key: e.key, from: int(e.from, 0, 3), to: int(e.to, 0, 3), day: e.day })).filter(e => e.to > e.from).slice(-STAR_LOG_MAX);
  s.levelStarts = (Array.isArray(s.levelStarts) ? s.levelStarts : []).filter(e => isObj(e) && typeof e.key === 'string' && typeof e.day === 'string' && DAY_RE.test(e.day))
    .map(e => ({ key: e.key, day: e.day, via: START_VIAS.includes(e.via) ? e.via : 'map' })).slice(-STARTS_MAX);
  const wk = isObj(s.walks) ? s.walks : {}, wdays = {};
  if (isObj(wk.days)) Object.entries(wk.days).forEach(([k, v]) => { v = int(v, 0, 999); if (DAY_RE.test(k) && v) wdays[k] = v; });
  s.walks = { days: wdays, last: typeof wk.last === 'string' && DAY_RE.test(wk.last) ? wk.last : null, streak: int(wk.streak, 0, 9999),
    topic: typeof wk.topic === 'string' ? wk.topic : null };
  // Bonnie's Treasure Chest: { id: how many found }, known ids only (an old save or backup without it has an empty chest)
  s.treasures = Object.fromEntries(Object.entries(isObj(s.treasures) ? s.treasures : {}).map(([k, v]) => [k, int(v, 0, 9999)]).filter(([k, v]) => TREASURE_IDS.includes(k) && v > 0));
  s.tips = Object.fromEntries(Object.entries(isObj(s.tips) ? s.tips : {}).filter(([k, v]) => TIP_IDS.includes(k) && v === true));
  // Ranks (1.2): never less than the balance plus everything spent, so a save from before 1.2 starts with what it has
  // already earned; never lower than before, so a rank never goes down (see RANKS)
  s.earned = Math.max(int(s.earned, 0, 9999999), Math.min(9999999, s.bones + spentOf(s)));
  s.rankBest = Math.max(int(s.rankBest, 0, RANKS.length - 1), rankFor(s.earned));
  s.rankSeen = int(s.rankSeen, 0, RANKS.length - 1);
  // Boss levels (1.2): each world's showdown won, with the day of the first win and how many wins
  s.bosses = Object.fromEntries(Object.entries(isObj(s.bosses) ? s.bosses : {}).filter(([k, v]) => typeof k === 'string' && isObj(v) && typeof v.day === 'string' && DAY_RE.test(v.day))
    .map(([k, v]) => [k, { day: v.day, wins: int(v.wins, 1, 99999) }]));
  // 1.3: best times, and the bones earned each day
  const dayOk = v => typeof v === 'string' && DAY_RE.test(v);
  s.times = Object.fromEntries(Object.entries(isObj(s.times) ? s.times : {}).filter(([, v]) => isObj(v) && int(v.best) > 0)
    .map(([k, v]) => [k, { best: int(v.best, 1, 99999), day: dayOk(v.day) ? v.day : null, runs: int(v.runs, 1, 99999), last: dayOk(v.last) ? v.last : null }]));
  s.boneDays = Object.fromEntries(Object.entries(isObj(s.boneDays) ? s.boneDays : {}).map(([k, v]) => [k, int(v, 0, 99999)]).filter(([k, v]) => DAY_RE.test(k) && v)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-BONE_DAYS_KEPT));
  // 1.3: the daily visitors met (ids are kept even if this version doesn't know them, so a newer backup loses nothing)
  { const v = isObj(s.visitors) ? s.visitors : {}, cards = Object.fromEntries(Object.entries(isObj(v.cards) ? v.cards : {}).filter(([k, c]) => /^[a-z][a-z0-9-]{0,30}$/.test(k) && isObj(c) && int(c.n) > 0)
      .map(([k, c]) => [k, { n: int(c.n, 1, 99999), day: dayOk(c.day) ? c.day : null }]));
    s.visitors = { n: Math.max(int(v.n, 0, 99999), Object.values(cards).reduce((a, c) => a + c.n, 0)), last: dayOk(v.last) ? v.last : null, cards,
      show: (Array.isArray(v.show) ? v.show : []).filter(k => typeof k === 'string' && cards[k]).slice(-PENDING_VISITORS) }; }
  s.quizzes = (Array.isArray(s.quizzes) ? s.quizzes : []).filter(q => isObj(q) && dayOk(q.day) && typeof q.subject === 'string' && Array.isArray(q.qs))
    .map(q => ({ day: q.day, subject: q.subject, qs: q.qs.filter(x => Array.isArray(x) && typeof x[0] === 'string').slice(0, 20).map(x => [x[0], x[1] ? 1 : 0]) })).filter(q => q.qs.length).slice(-QUIZZES_MAX);
  const st = isObj(s.settings) ? s.settings : {};
  s.settings = { ...st, unlockAll: isObj(st.unlockAll) ? st.unlockAll : {},
    years: Array.isArray(st.years) && st.years.length ? [...new Set(st.years.map(Number).filter(Number.isFinite))] : null,
    warmUps: st.warmUps !== false, teachBonnie: st.teachBonnie !== false, race: st.race !== false, walkMix: WALK_MIXES[st.walkMix] ? st.walkMix : 'gentle',
    prizesEdited: st.prizesEdited === true }; // the grown-up has changed the prizes at least once (until then the editor stays open)
  return s;
}

/* The old saves, read-only. */
function readOld() {
  let club = null; try { club = localStorage.getItem(OLD_KEYS.club); } catch (e) {}
  return { shared: readJSON(OLD_KEYS.shared), words: readJSON(OLD_KEYS.words), club };
}

/* One-off copy from the old saves into the new format. Pure: it never writes anything. */
function migrate(old = readOld()) {
  const raw = isObj(old.shared) ? old.shared : {}, words = isObj(old.words) ? old.words : {};
  const s = blankSave();
  // copied exactly
  if (typeof raw.name === 'string') s.name = raw.name;
  if (raw.bones != null) s.bones = raw.bones;
  if (raw.hat) s.hat = raw.hat;
  if (raw.theme) s.theme = raw.theme;
  if (raw.sound === false) s.sound = false;
  if (raw.readAloud) s.readAloud = true;
  if (Array.isArray(raw.rewards)) s.rewards = raw.rewards;
  if (Array.isArray(raw.redeemed)) s.redeemed = raw.redeemed;
  if (isObj(raw.owned)) s.owned = raw.owned;
  if (isObj(raw.words) && raw.words.voiceRate) s.voiceRate = raw.words.voiceRate;
  if (old.club === '0') s.clubSound = false;
  s.settings.unlockAll = { maths: !!raw.unlockAll, english: !!(isObj(raw.words) && raw.words.unlockAll) };
  // Words: each level's stars onto the new ids
  OLD_IDS.english.forEach(([wid, lids], w) => {
    const arr = isObj(words['w' + w]) && Array.isArray(words['w' + w].stars) ? words['w' + w].stars : [];
    lids.forEach((lid, l) => { const v = int(arr[l], 0, 3); if (v) s.stars[wid + '/' + lid] = v; });
  });
  // Maths: every finished level gets 1 star (replay for more).
  // World 2 was rebuilt once: Maths ignores done2/log2 unless w2v is 2, so we do too.
  const done1 = Object.assign({}, isObj(raw.done) ? raw.done : {});
  if (isObj(raw.stars)) Object.keys(raw.stars).forEach(k => { if (raw.stars[k] > 0) done1[k] = true; }); // an even older format
  const maths = [[done1, raw.log], [raw.w2v === 2 ? raw.done2 : null, raw.w2v === 2 ? raw.log2 : null], [raw.done3, raw.log3], [raw.done4, raw.log4]];
  OLD_IDS.maths.forEach(([wid, lids], w) => {
    const [done, log] = maths[w];
    lids.forEach((lid, l) => {
      const k = wid + '/' + lid;
      if (isObj(done) && done[l]) s.stars[k] = Math.max(s.stars[k] || 0, 1);
      const e = isObj(log) && log[l];
      if (isObj(e) && Array.isArray(e.tiers)) s.logs[k] = { tiers: e.tiers.map(n => int(n)), eased: int(e.eased), when: String(e.when || '') };
    });
  });
  s.migratedFrom = [OLD_KEYS.shared, OLD_KEYS.words, OLD_KEYS.club].filter(k => (k === OLD_KEYS.shared ? old.shared : k === OLD_KEYS.words ? old.words : old.club) != null);
  s.migratedAt = new Date().toISOString();
  return normalise(s);
}

/* ---------- keeping up with the old saves ----------
   The old games may still be played after the new save was made: before go-live (the beta),
   or offline on an iPad that still has the old pages saved. So every load checks whether the
   old saves have changed since we last looked (a short fingerprint of their text), and if so
   copies the new progress across. The old saves are still only read.
     - stars: the best of both; logs: kept, missing ones filled in
     - dress-up and themes: everything owned in either
     - bones: the first time (a save from the beta) the live bones are used, because beta bones
       were only for trying things out; after that, whatever the old game earned or spent since. */
function oldPrint() {
  const raw = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const t = raw(OLD_KEYS.shared) + '|' + raw(OLD_KEYS.words);
  let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return t.length + ':' + h.toString(36);
}
function catchUp(s, old = readOld(), print = oldPrint()) {
  const seen = isObj(s.oldSeen) ? s.oldSeen : null;
  if (seen && seen.print === print) return false;
  const live = migrate(old);
  if (seen) s.bones = Math.max(0, s.bones + live.bones - int(seen.bones));
  else { s.bones = live.bones; s.rewards = live.rewards; s.redeemed = live.redeemed; s.liveCopiedAt = new Date().toISOString(); }
  if (seen) { const had = new Set(s.redeemed.map(r => JSON.stringify(r))); live.redeemed.forEach(r => { if (!had.has(JSON.stringify(r))) s.redeemed.push(r); }); }
  Object.entries(live.stars).forEach(([k, v]) => { s.stars[k] = Math.max(s.stars[k] || 0, v); });
  Object.entries(live.logs).forEach(([k, v]) => { if (!s.logs[k]) s.logs[k] = v; });
  s.owned = { hats: [...new Set([...s.owned.hats, ...live.owned.hats])], themes: [...new Set([...s.owned.themes, ...live.owned.themes])], coats: s.owned.coats }; // coats only exist in the new save
  if (!s.name && live.name) s.name = live.name;
  s.oldSeen = { print, bones: live.bones };
  return true;
}

function write(s) {
  if (Object.values(OLD_KEYS).includes(KEY)) throw new Error('Meadow core must never write the old saves');
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
}
function load() {
  const raw = readJSON(KEY), extra = isExtraPlayerKey(KEY); // an added player never reads the old saves
  if (isObj(raw) && raw.version) {
    const s = normalise(raw);
    if (extra) return s;
    if (!s.name) { // the Clubhouse still sets the name in the old save (until it moves onto the core)
      const old = readJSON(OLD_KEYS.shared);
      if (isObj(old) && typeof old.name === 'string' && old.name.trim()) { s.name = old.name.trim().slice(0, 30); write(s); }
    }
    if (catchUp(s)) { const t = normalise(s); write(t); return t; }
    return s;
  }
  if (extra) { const s = normalise(blankSave()); write(s); return s; }
  const s = migrate(); s.oldSeen = { print: oldPrint(), bones: s.bones }; write(s); return s;
}

/* =========================================================
   PLAYERS (App Store app): up to 4 children, each with their own save
   The first player is the save that was always there (meadow-save-v1). Each added player gets a
   save of their own (meadow-save-v1-p2, -p3 …) and starts fresh: name, bones, stars, outfits.
   PLAYERS_KEY remembers who is in the list and who is playing. The full-game purchase is shared.
   ========================================================= */
const PLAYERS_KEY = 'meadow-players', MAX_PLAYERS = 4;
const playerKey = id => (id === 'p1' ? DEFAULT_KEY : DEFAULT_KEY + '-' + id);
const isExtraPlayerKey = k => /^meadow-save-v1-p\d+$/.test(k);
function playersRaw() {
  const r = readJSON(PLAYERS_KEY), ok = id => /^p[1-9]\d*$/.test(id);
  const list = isObj(r) && Array.isArray(r.list) ? [...new Set(r.list.filter(ok))].slice(0, MAX_PLAYERS) : [];
  if (!list.length) list.push('p1');
  const next = Math.max(int(isObj(r) && r.next), ...list.map(id => +id.slice(1) + 1), 2);
  return { current: isObj(r) && list.includes(r.current) ? r.current : list[0], list, next };
}
function writePlayers(p) { try { localStorage.setItem(PLAYERS_KEY, JSON.stringify(p)); } catch (e) {} }
function playerInfo(id) {
  const s = readJSON(playerKey(id));
  return { id, name: isObj(s) && typeof s.name === 'string' ? s.name : '', bones: isObj(s) ? int(s.bones) : 0 };
}
/* The family leaderboard (1.3): the named players on this device, most bones earned since Monday first. Players with the
   same number share a place. Spending bones changes nothing. It never leaves the device. */
function familyBoard() {
  const from = weekStart(), to = localDay();
  const rows = playerList().filter(p => p.name).map(p => {
    const s = readJSON(playerKey(p.id)), days = isObj(s) && isObj(s.boneDays) ? s.boneDays : {};
    return { ...p, week: Object.entries(days).filter(([d]) => d >= from && d <= to).reduce((n, [, v]) => n + int(v), 0) };
  }).sort((a, b) => b.week - a.week);
  return rows.map(r => ({ ...r, place: 1 + rows.filter(x => x.week > r.week).length }));
}
function playerList() { const p = playersRaw(); return p.list.map(id => ({ ...playerInfo(id), current: id === p.current })); }
function usePlayer(id) {
  KEY = playerKey(id); S = load();
  if (GAME && $('#boneNum')) { renderHud(); applyTheme(); }
  return S;
}
function dropSave(id) { try { localStorage.removeItem(playerKey(id)); } catch (e) {} }
/* Switch to a player in the list. Players who were added but never given a name are tidied away. */
function switchPlayer(id) {
  const p = playersRaw(); if (!p.list.includes(id)) return false;
  p.list.filter(x => x !== id && !playerInfo(x).name).forEach(x => { dropSave(x); p.list = p.list.filter(y => y !== x); });
  p.current = id; writePlayers(p); usePlayer(id); return true;
}
/* Add a player and switch to them. They have no name yet (the Clubhouse asks for it). The grown-ups'
   choices (prizes, sound, school years, walk mix) are copied from the player before. Returns the id, or null when full. */
function addPlayer() {
  const p = playersRaw(); if (p.list.length >= MAX_PLAYERS) return null;
  const from = load(), id = 'p' + p.next;
  p.list.push(id); p.current = id; p.next += 1; writePlayers(p);
  dropSave(id); usePlayer(id);
  mutate(s => {
    s.rewards = from.rewards.map(r => ({ ...r }));
    s.sound = from.sound; s.voice = from.voice; s.voiceRate = from.voiceRate; s.readAloud = from.readAloud; s.clubSound = from.clubSound; s.music = from.music;
    s.settings = { ...s.settings, years: from.settings.years, warmUps: from.settings.warmUps, teachBonnie: from.settings.teachBonnie, walkMix: from.settings.walkMix, prizesEdited: from.settings.prizesEdited };
  });
  return id;
}
/* Take a player off the list and delete their save (never the last one). */
function removePlayer(id) {
  const p = playersRaw(); if (!p.list.includes(id) || p.list.length < 2) return false;
  p.list = p.list.filter(x => x !== id);
  const wasCurrent = p.current === id; if (wasCurrent) p.current = p.list[0];
  writePlayers(p); dropSave(id);
  if (wasCurrent) usePlayer(p.current);
  return true;
}
KEY = playerKey(playersRaw().current); // the player who was playing last time
/* Always re-read before changing, so another open game never loses bones. */
function mutate(fn) { S = load(); fn(S); S = normalise(S); write(S); renderHud(); return S; }

/* =========================================================
   BONNIE'S FIRST-TIME HELP (1.1, 17 November 2026)
   Not a tour: Bonnie points something out once, at the moment it matters, with a glowing ring on the thing
   to tap and a spoken line. Each shows once per player (S.tips), and a player who has already done the
   thing (been on a walk, bought something) never gets it. The ring goes when it is tapped, and holds
   still with Reduce Motion on.
     walk  the Clubhouse, first visit with a name: the ring is on Bonnie's Walk
     ask   the first wrong answer in a level: the ring is on Ask Bonnie
     shop  back on the world list or a map once there are bones: the ring is on the Bone Shop
   The grown-ups area has its own one-time card (GROWNUPS_TIP_KEY, once per device: it's the grown-up's).
   ========================================================= */
const GROWNUPS_TIP_KEY = 'meadow-tip-grownups';
function tipDue(id) {
  const s = S || load();
  if (s.tips && s.tips[id]) return false;
  if (id === 'walk') return !(s.walks && s.walks.last);
  if (id === 'shop') return s.bones > 0 && !s.redeemed.length && !s.owned.hats.length && s.owned.themes.length < 2 && s.owned.coats.length < 2;
  return true;
}
function ringOn(el) {
  el.classList.add('tip-ring');
  const off = () => { el.classList.remove('tip-ring'); el.removeEventListener('click', off); };
  el.addEventListener('click', off);
}
/* Put the ring on el if this tip is due and el is on screen. Answers whether it did (the caller says the line). */
function tipAt(id, el) {
  if (!el || el.hidden || !el.getClientRects().length || !tipDue(id)) return false;
  mutate(s => { s.tips = { ...s.tips, [id]: true }; });
  ringOn(el);
  return true;
}
const TIP_CSS = `.tip-ring{outline:4px solid #F2B53A;outline-offset:4px;animation:tipRing 1.4s ease-in-out infinite}
@keyframes tipRing{50%{outline-offset:9px;outline-color:rgba(242,181,58,.55)}}
@media (prefers-reduced-motion:reduce){.tip-ring{animation:none}}`;

/* =========================================================
   RANKS (1.2, December 2026)
   Pup, Explorer, Ranger and Legend, each in 3 steps (Pup 1 … Legend 3), from every bone ever earned: s.earned.
   Spending bones (the shop, real prizes) never lowers it, nor does a grown-up lowering the balance or resetting
   stars, so a rank never goes down. s.earned goes up with every bone added (addBones). A save from before 1.2 starts
   from what it has already earned: the balance plus every bone spent (s.redeemed keeps each purchase and prize with
   its cost); normalise() keeps s.earned at least that much, which also counts bones a grown-up adds or an old game
   adds. s.rankBest is the highest rank reached (kept even if the steps below change one day) and s.rankSeen the
   highest one already celebrated: when a level or a walk ends above it, the rank card shows (fanfare, Bonnie, her
   line), never in the middle of a question.
   Steps: about 30 to 40 bones a day of steady play, so Explorer in the first week or so, Ranger in about a month,
   Legend after two or three months, Legend 3 after about five. Check against real saves (the grown-ups Rewards page
   shows "bones earned in all") and change RANK_AT if they're too quick or too slow: a rank already reached is kept.
   ========================================================= */
const RANK_TIERS = [
  { id: 'pup', name: 'Pup', a: 'a' }, { id: 'explorer', name: 'Explorer', a: 'an' },
  { id: 'ranger', name: 'Ranger', a: 'a' }, { id: 'legend', name: 'Legend', a: 'a' },
];
const RANK_AT = [0, 50, 120, 200, 320, 480, 700, 950, 1250, 1600, 2100, 2700]; // bones earned in all, for Pup 1 … Legend 3
const STEP_WORDS = ['one', 'two', 'three']; // Bonnie says "Ranger two" (a recorded line), the badge shows "Ranger 2"
const RANKS = RANK_AT.map((at, i) => {
  const tier = RANK_TIERS[Math.floor(i / 3)], step = i % 3 + 1;
  return { i, id: tier.id + '-' + step, tier: tier.id, name: tier.name, step, at, label: `${tier.name} ${step}`, said: `${tier.name} ${STEP_WORDS[step - 1]}` };
});
const spentOf = s => (Array.isArray(s.redeemed) ? s.redeemed : []).reduce((n, r) => n + (isObj(r) ? int(r.cost, 0, 99999) : 0), 0);
const rankFor = earned => { let i = 0; while (i + 1 < RANKS.length && earned >= RANKS[i + 1].at) i++; return i; };
/* The player's rank now: { ...the rank, earned, next (the rank after, or null), toNext (bones still to earn) } */
function rankOf(s = S || load()) {
  const r = RANKS[Math.max(int(s.rankBest, 0, RANKS.length - 1), rankFor(int(s.earned)))], next = RANKS[r.i + 1] || null;
  return { ...r, earned: int(s.earned), next, toNext: next ? Math.max(1, next.at - int(s.earned)) : 0 };
}
/* What VoiceOver says with the name: "Sam, Ranger 2" */
const rankLabel = (s = S || load()) => (s.name ? `${s.name}, ` : '') + rankOf(s).label;

/* ---------- the badge: a round wooden seal in the meadow style, its tier's picture, and a star for each step ---------- */
const RANK_LOOK = {
  pup: { rim: '#9A6440', dk: '#6E4428', face: '#F6E7CC', ink: '#7A4E2E' },
  explorer: { rim: '#4C7E4A', dk: '#2F5530', face: '#E6F1D8', ink: '#2F5530' },
  ranger: { rim: '#2F6F86', dk: '#1E4B5C', face: '#DCEEF3', ink: '#1E4B5C' },
  legend: { rim: '#D9A425', dk: '#A8771A', face: '#FFF3C9', ink: '#8A5C0E' },
};
const starPath = (x, y, r) => { let d = ''; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .45 : r; d += (k ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(1) + ' ' + (y + rr * Math.sin(a)).toFixed(1); } return d + 'Z'; };
function rankEmblem(tier, c) {
  if (tier === 'pup') return `<g fill="${c.ink}"><ellipse cx="0" cy="6" rx="12" ry="10"/><ellipse cx="-14" cy="-8" rx="5" ry="6.5" transform="rotate(-20 -14 -8)"/><ellipse cx="-5" cy="-16" rx="5" ry="6.5" transform="rotate(-6 -5 -16)"/><ellipse cx="5" cy="-16" rx="5" ry="6.5" transform="rotate(6 5 -16)"/><ellipse cx="14" cy="-8" rx="5" ry="6.5" transform="rotate(20 14 -8)"/></g>`;
  if (tier === 'explorer') return `<circle r="20" fill="#fff" stroke="${c.ink}" stroke-width="3.5"/>${[0, 90, 180, 270].map(a => `<path d="M0 -20 V-15" stroke="${c.ink}" stroke-width="3" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}
    <g transform="rotate(35)"><path d="M0 -15 L5 0 L-5 0 Z" fill="#D2473B"/><path d="M0 15 L5 0 L-5 0 Z" fill="${c.ink}"/></g><circle r="2.6" fill="#fff" stroke="${c.ink}" stroke-width="1.6"/>`;
  if (tier === 'ranger') return `<g transform="translate(0 2)"><rect x="-3" y="12" width="6" height="9" rx="1" fill="#7A4E2E"/><path d="M0 -24 L12 -8 H6 L16 4 H8 L19 15 H-19 L-8 4 H-16 L-6 -8 H-12 Z" fill="${c.ink}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/></g>`;
  return `<path d="M-20 10 L-23 -12 L-11 -1 L0 -20 L11 -1 L23 -12 L20 10 Z" fill="#F2C14E" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/><rect x="-21" y="9" width="42" height="8" rx="3" fill="#F2C14E" stroke="${c.ink}" stroke-width="3"/>
    <circle cx="0" cy="-3" r="3.6" fill="#D2473B"/><circle cx="-12" cy="4" r="2.6" fill="#4FA3C0"/><circle cx="12" cy="4" r="2.6" fill="#4FA3C0"/>`;
}
/* The badge for rank i (a Pup 1 to Legend 3). got false: still to win (pale and dashed, like a stamp not yet stamped). */
function rankBadgeSVG(i, { got = true, cls = 'rank-badge' } = {}) {
  const r = RANKS[i] || RANKS[0], c = got ? RANK_LOOK[r.tier] : { rim: '#CBBDA3', dk: '#A8977C', face: '#F6F0E2', ink: '#BBAA8C' };
  const bumps = Array.from({ length: 16 }, (_, k) => { const a = k * Math.PI / 8; return `<circle cx="${(44 * Math.cos(a)).toFixed(1)}" cy="${(44 * Math.sin(a)).toFixed(1)}" r="8"/>`; }).join('');
  const stars = [0, 1, 2].map(k => { const x = (k - 1) * 13, on = k < r.step; return `<path d="${starPath(x, 31, on ? 6.2 : 5)}" fill="${on ? (got ? '#F2C14E' : '#E8DDC6') : 'none'}" stroke="${on ? c.dk : c.rim}" stroke-width="${on ? 1.6 : 1.4}" stroke-linejoin="round"${on ? '' : ' opacity=".55"'}/>`; }).join('');
  return `<svg class="${cls}" viewBox="-56 -56 112 112" aria-hidden="true">
    <g fill="${c.rim}">${bumps}<circle r="45"/></g>
    <circle r="38" fill="${c.face}" stroke="${c.dk}" stroke-width="3"${got ? '' : ' stroke-dasharray="6 5"'}/>
    <circle r="32" fill="none" stroke="${c.rim}" stroke-width="1.4" stroke-dasharray="3 3" opacity=".7"/>
    <g transform="translate(0 -6) scale(.92)"${got ? '' : ' opacity=".55"'}>${rankEmblem(r.tier, c)}</g>
    <path d="M-27 24 Q0 34 27 24 L25 38 Q0 46 -25 38 Z" fill="${c.face}" stroke="${c.dk}" stroke-width="2"/>${stars}</svg>`;
}

/* ---------- the rank card ----------
   up: a new rank (fanfare, confetti, Bonnie's line); otherwise the player's rank and how far to the next (the maps' badge). */
const RANK_CSS = `.modal-bg.rank-bg{z-index:120}
.rank-card .rank-top{display:flex;align-items:center;justify-content:center;gap:6px;margin:0 auto 4px}
.rank-card .rank-big{width:150px;height:150px;flex:none}
.rank-card .bonnie.small{width:96px;height:96px;flex:none;margin:0}
.rank-card h2{margin:2px 0 0}
.rank-card .rank-name{display:block;font:700 2rem/1.15 var(--font-ui,Fredoka,system-ui,sans-serif);color:var(--wood-dark,#7A4E2E);margin:2px 0 6px}
.rank-card .rank-bar{display:block;height:16px;border-radius:99px;background:#EFE5D0;overflow:hidden;margin:8px auto 4px;max-width:300px;border:2px solid #E3D6BB}
.rank-card .rank-bar i{display:block;height:100%;background:#6FAE5F;border-radius:99px}
.rank-card .rank-next{font-family:var(--font-ui,Fredoka,system-ui,sans-serif);font-size:1rem;color:var(--ink-soft,#7A6A5E);margin:2px 0}
.rank-card.up .rank-big{animation:rankIn .8s cubic-bezier(.3,1.5,.5,1) both}
@keyframes rankIn{0%{transform:scale(.2) rotate(-25deg);opacity:0}60%{transform:scale(1.1) rotate(4deg);opacity:1}100%{transform:none}}
@media (prefers-reduced-motion:reduce){.rank-card.up .rank-big{animation:none}}`;
function rankCSS() {
  if (typeof document === 'undefined' || document.getElementById('rank-css')) return;
  const st = document.createElement('style'); st.id = 'rank-css'; st.textContent = RANK_CSS; document.head.appendChild(st);
}
const rankUpLine = r => fmt(LINES.rankUp[r.i] || LINES.rankUp[LINES.rankUp.length - 1]);
const rankNowLine = r => fmt(r.next ? LINES.rankNow(r.said, r.toNext, r.next.said) : LINES.rankTop);
function rankFanfare() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i > 4 ? .34 : .2, 'triangle', .16, 0, i * .13)); }
function showRankCard({ up = false, onClose } = {}) {
  rankCSS();
  const s = S || load(), r = rankOf(s), from = r.next ? RANKS[r.i].at : 0;
  const pct = r.next ? Math.round(100 * (r.earned - from) / (r.next.at - from)) : 100, line = up ? rankUpLine(r) : rankNowLine(r);
  const bg = modal(`<div class="rank-card${up ? ' up' : ''}">
      <div class="rank-top">${rankBadgeSVG(r.i, { cls: 'rank-big' })}${up ? bonnieHTML('small', 'rankBonnie') : ''}</div>
      <h2>${up ? 'New rank!' : `${esc(s.name || 'Your')}${s.name ? '’s' : ''} rank`}</h2>
      <span class="rank-name">${esc(r.label)}</span>
      <p>${esc(line)}</p>
      ${r.next ? `<span class="rank-bar" role="img" aria-label="${esc(`${r.earned - from} of ${r.next.at - from} bones to ${r.next.label}`)}"><i style="width:${Math.max(4, Math.min(100, pct))}%"></i></span>
      <p class="rank-next">${plural(r.toNext, 'more bone')} to ${esc(r.next.label)}</p>` : '<p class="rank-next">The very top rank!</p>'}
      <div class="btns"><button class="btn green" data-a="ok">${up ? 'Hooray!' : 'OK'}</button></div></div>`, () => { if (onClose) onClose(); });
  bg.classList.add('rank-bg');
  if (up) {
    rankFanfare(); confetti(30);
    const rb = $('#rankBonnie'); if (rb) animate(rb, 'happy', 600);
  }
  say(line);
  return bg;
}
/* At the end of a level or a walk: a new rank since the last card? Show it once Bonnie has finished her words, unless
   a new level or walk has started by then (it waits for the next ending). */
function rankUpDue() { const s = S || load(); return rankOf(s).i > int(s.rankSeen) ? rankOf(s) : null; }
function rankCheck() {
  if (!rankUpDue()) return;
  const g = G;
  setTimeout(() => whenQuiet(() => {
    if (G !== g || (G && !G.done) || !rankUpDue() || $('.rank-bg')) return;
    const r = rankOf(); mutate(s => { s.rankSeen = r.i; s.rankBest = Math.max(int(s.rankBest), r.i); });
    showRankCard({ up: true });
  }), 900);
}

/* =========================================================
   BOSS LEVELS (1.2, December 2026): Captain Croak's showdown
   The last level of every world (Maths and Words) is a showdown with Captain Croak, the cheeky frog pirate from
   Captain's Cove. The questions are the level's own; only the moment around them is bigger:
     - before the first question, a card with Captain Croak and his challenge (his recorded voice), and "Let's go!"
     - a boss bar in the top bar, one notch for each question still to answer. A right answer knocks a notch off; a wrong
       answer never puts one back, so he can't be lost to, only beaten more slowly. Bonnie's help works as usual.
       Warm-up questions don't touch it. He says something when he's half beaten and with one notch left.
     - at the end, "You beat Captain Croak!": his beaten line, boss bones and, the first time, a stamp in the journal.
   Boss bones (see the README): BOSS.FIRST_BONES the first time a world's boss is beaten (in any run), then
   BOSS.AGAIN_BONES for each later win in a normal run, and none in an extra practice run (which already pays its 3).
   A whole 8-question level pays 8 answer bones and up to 9 star bones, so even a first win doesn't swamp it.
   Saved: s.bosses = { worldId: { day: first win (local date), wins } }. Never taken away, not touched by resetting stars.
   The free taster's locked levels stay locked: a boss level is still just a level to the unlock rules.
   Captain Croak's lines are recorded in his own voice (audio/captain.json); a line with no clip stays on screen in his
   speech bubble and he says nothing in the app (BonnieVoice), so the showdown never waits on a recording.
   ========================================================= */
const CROAK = 'Captain Croak';
/* Captain Croak: a frog pirate on a lily-pad raft. mood: 'claim' (pointing), 'holds' (proud), 'busted' (beaten). */
function croakSVG(mood = 'claim') {
  const busted = mood === 'busted', proud = mood === 'holds';
  const G = '#5DA34B', arm = d => `<path d="${d}" fill="none" stroke="${G}" stroke-width="10" stroke-linecap="round"/>`;
  const arms = mood === 'claim' ? arm('M128 128 Q150 112 158 90') + `<circle cx="159" cy="86" r="7" fill="${G}"/>`
    : busted ? arm('M126 130 Q148 120 150 98') + arm('M72 130 Q52 120 50 98') + `<circle cx="148" cy="94" r="7" fill="${G}"/><circle cx="52" cy="94" r="7" fill="${G}"/>`
    : arm('M128 132 Q146 140 136 150') + arm('M72 132 Q54 140 64 150');
  const mouth = busted ? '<ellipse cx="100" cy="112" rx="9" ry="7" fill="#7A2E3B"/>'
    : `<path d="M78 ${proud ? 106 : 108} Q100 ${proud ? 128 : 122} 122 ${proud ? 106 : 108}" fill="none" stroke="#2F5B2A" stroke-width="4" stroke-linecap="round"/>`;
  const eye = x => proud ? `<path d="M${x - 9} 78 q9 -8 18 0" fill="none" stroke="#2B2B2B" stroke-width="3.5" stroke-linecap="round"/>`
    : `<circle cx="${x}" cy="78" r="10" fill="#fff"/><circle cx="${busted ? x : x + 2}" cy="${busted ? 78 : 79}" r="${busted ? 3.2 : 5}" fill="#2B2B2B"/>`;
  return `<svg viewBox="0 0 200 200" role="img" aria-label="${CROAK}">
    <ellipse cx="100" cy="176" rx="86" ry="18" fill="#3F8B5C"/><ellipse cx="100" cy="172" rx="82" ry="15" fill="#6CB86A"/>
    <path d="M100 172 L148 160 L154 168 Z" fill="#CFE6F5"/>
    <rect x="30" y="92" width="4" height="78" rx="2" fill="#8A5A36"/><path d="M34 96 Q62 112 34 146 Z" fill="#9CCB6B"/>
    <ellipse cx="100" cy="140" rx="40" ry="30" fill="${G}"/><ellipse cx="100" cy="146" rx="26" ry="20" fill="#DCEFB5"/>
    <ellipse cx="74" cy="164" rx="16" ry="7" fill="#4C8E3D"/><ellipse cx="126" cy="164" rx="16" ry="7" fill="#4C8E3D"/>
    ${arms}
    <path d="M74 122 Q100 134 126 122 L120 130 Q100 140 80 130 Z" fill="#D9534F"/><path d="M112 130 l10 14 l-12 -4 z" fill="#C2413D"/>
    <ellipse cx="100" cy="100" rx="38" ry="28" fill="${G}"/><circle cx="80" cy="78" r="15" fill="${G}"/><circle cx="120" cy="78" r="15" fill="${G}"/>
    ${eye(80)}${eye(120)}
    <circle cx="76" cy="106" r="5" fill="#F2A3A3" opacity=".7"/><circle cx="124" cy="106" r="5" fill="#F2A3A3" opacity=".7"/>
    ${mouth}
    ${busted ? '<path d="M150 60 l6 -10 M160 66 l10 -4 M146 52 l0 -12" stroke="#E0A500" stroke-width="3" stroke-linecap="round"/>' : ''}
    <g transform="${busted ? 'rotate(-14 100 62) translate(-4 -6)' : 'rotate(-4 100 62)'}">
      <path d="M58 66 Q100 22 142 66 Q100 56 58 66 Z" fill="#2E2A3A"/><path d="M50 66 Q100 50 150 66 Q100 76 50 66 Z" fill="#3B3650"/>
      <path d="M100 40 l4 8 l8 1 l-6 6 l2 8 l-8 -4 l-8 4 l2 -8 l-6 -6 l8 -1 z" fill="#FFC83D"/>
    </g></svg>`;
}
const BOSS = {
  intro: true,     // the challenge card before the first question (test pages that play levels quickly turn it off)
  FIRST_BONES: 10, // the first win in each world
  AGAIN_BONES: 2,  // each later win in a normal run (none in extra practice)
  // Each list is a bag: he says every line in it once before any comes round again.
  says: {
    hello: [ // the challenge, on the card before the first question
      'Ahoy, matey! Beat me if you can!',
      'Arr! Nobody beats Captain Croak!',
      'Ho ho! Ready for a showdown?',
      'Arr! Let’s see how clever you really are!',
      'Yo ho ho! This is my meadow now!',
    ],
    half: [ // half his bar knocked off
      'Arr! You’re stronger than you look!',
      'Croak! That one wobbled my hat!',
      'Shiver me lily pads! Slow down, matey!',
      'Barnacles! You’re catching up!',
    ],
    last: [ // one notch left
      'Uh oh! One more and I’m sunk!',
      'Arr! Just one more? Oh no!',
      'Croak! I’m hanging on by a whisker!',
    ],
    beaten: [ // the level is done
      'You beat me fair and square, matey!',
      'Shiver me lily pads! I’m beaten!',
      'Arr, you win! Have some of my treasure!',
      'Croak! You’re the champion of the meadow!',
      'Blow me down! You’re too good for me!',
    ],
  },
};
// his head and hat only, for the small boss bar
const croakHead = mood => croakSVG(mood).replace('viewBox="0 0 200 200"', 'viewBox="42 22 116 116"');
const bossLines = () => Object.values(BOSS.says).flat();
/* Is this level a showdown? The last level of a world with more than one level. A world can opt out with noBoss: true. */
const isBoss = (w, i) => !!w && !w.noBoss && Array.isArray(w.levels) && w.levels.length > 1 && i === w.levels.length - 1;
const bossWon = (wid, s = S || load()) => !!(isObj(s.bosses) && s.bosses[wid]);
const bossBones = (first, extra) => (first ? BOSS.FIRST_BONES : extra ? 0 : BOSS.AGAIN_BONES);
const bossBag = {}; // which lines of each bag are still to come
function bossLine(kind) {
  const all = BOSS.says[kind] || [];
  if (!bossBag[kind] || !bossBag[kind].length) bossBag[kind] = shuffle(all.slice());
  return bossBag[kind].pop() || all[0] || '';
}
/* Captain Croak says a line: in his speech bubble (where there is one) and in his own voice. */
function croakSay(text, opts = {}) {
  const b = 'bubble' in opts ? opts.bubble : $('#bossSay');
  if (b) { b.textContent = text; b.hidden = false; animate(b, 'pop', 350); clearTimeout(croakSay.t); croakSay.t = setTimeout(() => { if (b.isConnected) b.hidden = true; }, 4200); }
  if (opts.quiet || (S && S.voice === false)) return null;
  return Voice().say(text, { who: 'captain', pitch: .7, rate: .85 });
}
/* The boss bar in the top bar: Captain Croak's head and one notch for each question still to answer. */
function bossBarHTML() {
  return `<div class="boss" id="boss" role="img">
      <span class="boss-croak" id="bossCroak" aria-hidden="true">${croakHead('claim')}</span>
      <span class="boss-meter"><span class="boss-name" aria-hidden="true">${CROAK}</span><span class="boss-bar" id="bossBar" aria-hidden="true"></span></span>
      <span class="boss-say" id="bossSay" aria-live="polite" hidden></span>
    </div>`;
}
function renderBoss() {
  if (!G || !G.boss || !$('#bossBar')) return;
  const { left } = G.boss, n = G.count;
  $('#bossBar').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('');
  $('#boss').setAttribute('aria-label', left ? `${CROAK}'s showdown: ${plural(left, 'more right answer')} to beat him` : `${CROAK} is beaten!`);
}
/* A right answer in a showdown (not a warm-up): knock a notch off. Returns his line, when he has one to say. */
function bossHit() {
  const B = G && G.boss; if (!B || G.qWarm || B.left <= 0) return null;
  B.left--; renderBoss();
  const c = $('#bossCroak');
  if (c) { if (!reduceMotion()) animate(c, 'boss-hit', 600); if (!B.left) c.innerHTML = croakHead('busted'); }
  tone(330, .1, 'square', .07, -120, .05); tone(220, .14, 'triangle', .1, -60, .12);
  if (B.left === 1 && G.count > 2 && !B.saidLast) { B.saidLast = true; return bossLine('last'); }
  if (B.left <= G.count / 2 && B.left > 1 && !B.saidHalf) { B.saidHalf = true; return bossLine('half'); }
  return null;
}
/* The card before the first question. then() runs once it closes, however it closes (Let's go!, or a test page
   clearing cards away), so the level always goes on. */
function bossIntro(then) {
  const g = G, line = bossLine('hello');
  let done = false;
  const go = () => { if (done) return; done = true; obs.disconnect(); if (G === g && !G.done) { G.busy = false; then(); } };
  const bg = modal(`<div class="boss-card">
      <div class="boss-big" id="bossBig" aria-hidden="true">${croakSVG('claim')}</div>
      <h2>Showdown!</h2>
      <p class="boss-line" id="bossIntroSay">“${esc(line)}”</p>
      <p class="note">Knock down ${CROAK}’s bar with right answers. Bonnie can still help!</p>
      <div class="btns"><button class="btn green" data-a="go">Let’s go!</button></div></div>`, () => { hush(); go(); });
  bg.classList.add('boss-bg');
  const obs = new MutationObserver(() => { if (!bg.isConnected) go(); });
  obs.observe(document.body, { childList: true });
  G.busy = true; // nothing is answered behind the card
  [196, 262, 330, 392].forEach((f, i) => tone(f, .18, 'square', .06, 0, i * .11)); // a pirate's "dun dun dun DUN"
  if (!reduceMotion()) animate($('#bossBig'), 'boss-in', 700);
  croakSay(line, { bubble: null });
}
/* Beating him: saved at once (in the same save as the level's stars), then shown on the level-complete card. */
function bossWin(w) {
  let first = false; const day = localDay();
  mutate(s => { const b = s.bosses[w.id]; first = !b; s.bosses[w.id] = { day: b ? b.day : day, wins: (b ? b.wins : 0) + 1 }; });
  return { first, bones: bossBones(first, G && G.extra) };
}
const BOSS_CSS = `.game-top .boss{position:relative;display:flex;align-items:center;gap:8px;margin-left:auto;min-width:0}
.game-top.boss-on .pips{display:none}
.boss-croak{width:58px;height:58px;flex:none;margin:-10px 0 -8px}
.boss-croak svg,.boss-big svg{width:100%;height:100%;display:block}
.boss-meter{display:flex;flex-direction:column;gap:3px;min-width:0}
.boss-name{font:700 .85rem Fredoka,system-ui,sans-serif;color:var(--on-bg);letter-spacing:.02em;line-height:1}
.boss-bar{display:flex;gap:3px;padding:3px;border-radius:10px;background:#3B3650;box-shadow:0 2px 0 rgba(0,0,0,.18)}
.boss-bar i{display:block;width:22px;height:14px;border-radius:5px;background:#5A546E;transition:background .3s,transform .3s}
.boss-bar i.on{background:linear-gradient(#7CC36A,#4C8E3D)}
.boss-say{position:absolute;right:0;top:calc(100% + 8px);z-index:40;width:max-content;max-width:min(300px,80vw);padding:8px 12px;border-radius:14px;
  background:#fff;color:var(--ink);font-weight:600;font-size:1rem;line-height:1.3;box-shadow:0 4px 14px rgba(0,0,0,.18);border:2px solid #3B3650}
.boss-say::before{content:"";position:absolute;right:22px;top:-9px;border:8px solid transparent;border-top:0;border-bottom:9px solid #3B3650}
.boss-hit{animation:bossHit .6s ease-out}
@keyframes bossHit{0%{transform:none}20%{transform:translateX(-5px) rotate(-8deg)}45%{transform:translateX(5px) rotate(6deg)}70%{transform:translateX(-3px) rotate(-3deg)}100%{transform:none}}
.boss-card{text-align:center}
.boss-card .boss-big{width:170px;height:170px;margin:-6px auto 0}
.boss-card h2{margin:0}
.boss-card .boss-line{font-size:1.25rem;font-weight:700;margin:8px 0}
.boss-in{animation:bossIn .7s cubic-bezier(.3,1.5,.5,1)}
@keyframes bossIn{from{transform:translateY(40px) scale(.6);opacity:0}}
.boss-end{display:flex;align-items:flex-end;justify-content:center;gap:4px}
.boss-end .bonnie{margin:0!important}
.boss-end .boss-croak{width:96px;height:96px;margin:0}
.boss-kicker{margin:4px 0 0;font-weight:700;color:var(--leaf-dark,#3F8B5C);text-transform:uppercase;letter-spacing:.06em;font-size:.9rem}
.boss-stamp{display:inline-block;margin:2px 0 6px;padding:4px 12px;border-radius:999px;background:#FFF3C9;border:2px solid #E0A500;font-weight:700}
@media (max-width:560px){
  .game-top.boss-on .boss{gap:6px}
  .boss-croak{width:38px;height:38px;margin:-6px 0 -4px}
  .boss-name{display:none}
  .boss-bar{gap:2px;padding:2px}
  .boss-bar i{width:16px;height:11px;border-radius:4px}
  .boss-say{left:0;right:auto}.boss-say::before{left:14px;right:auto}
  .boss-card .boss-big{width:130px;height:130px}
}
.stone .boss-tag{display:inline-block;margin-left:6px;padding:1px 10px;border-radius:999px;background:#3B3650;color:#fff;font-size:.85rem;vertical-align:middle}
@media (prefers-reduced-motion:reduce){.boss-hit,.boss-in{animation:none!important}}`;

/* =========================================================
   WORLDS
   ========================================================= */
const WORLDS = [];
function checkLevels(w, levels, fail) {
  const seen = new Set();
  levels.forEach((L, i) => {
    if (!L || typeof L.id !== 'string' || !L.id) fail(`level ${i + 1} needs an id`);
    if (seen.has(L.id)) fail(`level id "${L.id}" is used twice`); seen.add(L.id);
    if (!Array.isArray(L.items) && typeof L.make !== 'function') fail(`level "${L.id}" needs items or make()`);
    if (typeof (L.play || w.play) !== 'function') fail(`level "${L.id}" needs a play() function (on the level or the world)`);
  });
}
/* A file can add levels to the end of a world another file made (load it after that world).
   Stars are saved by level id, so the levels already there keep theirs. */
function addLevels(worldId, levels) {
  const w = WORLDS.find(x => x.id === worldId);
  const fail = msg => { throw new Error(`Meadow.addLevels(${worldId}): ${msg}`); };
  if (!w) fail('no world has that id (load its file first)');
  if (!Array.isArray(levels) || !levels.length) fail('no levels to add');
  checkLevels(w, [...w.levels, ...levels], fail);
  w.levels.push(...levels);
  return w;
}
function registerWorld(w) {
  const fail = msg => { throw new Error(`Meadow.registerWorld(${w && w.id}): ${msg}`); };
  if (!isObj(w) || typeof w.id !== 'string' || !w.id) fail('a world needs an id');
  if (WORLDS.some(x => x.id === w.id)) fail('that id is already used');
  if (!w.subject) fail('a world needs a subject');
  if (!Number.isFinite(w.year)) fail('a world needs a school year (a number)');
  if (!Array.isArray(w.levels) || !w.levels.length) fail('a world needs levels');
  checkLevels(w, w.levels, fail);
  WORLDS.push(w);
  if (w.css && typeof document !== 'undefined' && document.head) addStyle(w.css, 'meadow-world-' + w.id);
  return w;
}
const keyOf = (w, L) => w.id + '/' + L.id;
const worldById = id => WORLDS.find(w => w.id === id);
const starsOf = (w, L) => (S.stars[keyOf(w, L)] || 0);
const worldStars = w => w.levels.reduce((n, L) => n + starsOf(w, L), 0);
const subjectWorlds = subject => WORLDS.filter(w => !subject || w.subject === subject);
const yearsWithWorlds = subject => [...new Set(subjectWorlds(subject).map(w => w.year))].sort((a, b) => a - b);
/* Which school years show: the grown-ups' choice, or the highest year that has worlds. */
function shownYears(subject) {
  const have = yearsWithWorlds(subject), chosen = (S.settings.years || []).filter(y => have.includes(y));
  return chosen.length ? chosen : have.slice(-1);
}
function visibleWorlds(subject) {
  const ys = shownYears(subject);
  return subjectWorlds(subject).filter(w => ys.includes(w.year)).sort((a, b) => b.year - a.year);
}
function levelUnlocked(w, i) { return !!S.settings.unlockAll[w.subject] || i === 0 || starsOf(w, w.levels[i - 1]) > 0; }
/* For the Clubhouse cards: stars earned / possible for the years being shown. */
function starSummary(subject) {
  if (!S) S = load();
  const ws = visibleWorlds(subject);
  return { earned: ws.reduce((n, w) => n + worldStars(w), 0), possible: ws.reduce((n, w) => n + w.levels.length * 3, 0) };
}
/* For the Clubhouse cards: stars gained this week (Monday to today, local time) in the years being shown. */
function starsThisWeek(subject) {
  if (!S) S = load();
  const from = weekStart(), to = localDay(), ids = visibleWorlds(subject).map(w => w.id + '/');
  return S.starLog.filter(e => e.day >= from && e.day <= to && ids.some(p => e.key.startsWith(p))).reduce((n, e) => n + e.to - e.from, 0);
}
/* =========================================================
   THE FULL GAME (App Store app only)
   The app is free with a taster: Bonnie's Walk and the first FREE_LEVELS level(s) of every world,
   so a child can try them all. One purchase opens every other level. On the website nothing is locked. The answer is kept in FULL_KEY so it works with no
   internet, and is checked against the App Store each time a page opens (so a refund locks again).
   The App Store side is the MeadowStore plugin in ios/App/App/AppDelegate.swift.
   ========================================================= */
const SUPPORT_EMAIL = 'anthony@holmeshouse.co.uk'; // the same as support.html and the App Store listing
const APP_STORE_ID = '6833979390'; // the app's Apple ID (a number) from App Store Connect, for "Rate the app"; the button hides while this is empty
const FREE_LEVELS = 1; // how many levels at the start of each world are free
const FULL_KEY = 'meadow-full-game';
const inApp = () => typeof window !== 'undefined' && !!window.MEADOW_IN_APP;
const hasFullGame = () => { if (!inApp()) return true; try { return localStorage.getItem(FULL_KEY) === '1'; } catch (e) { return false; } };
const setFullGame = on => { try { if (on) localStorage.setItem(FULL_KEY, '1'); else localStorage.removeItem(FULL_KEY); } catch (e) {} };
const paidLevel = (w, i) => !!w && i >= FREE_LEVELS && !hasFullGame();
function storePlugin() {
  if (window.MeadowStoreTest) return window.MeadowStoreTest; // the test page's pretend App Store
  const cap = window.Capacitor; if (!cap) return null;
  return (cap.Plugins && cap.Plugins.MeadowStore) || (cap.registerPlugin ? cap.registerPlugin('MeadowStore') : null);
}
/* Ask the App Store something: 'status', 'buy' or 'restore'. Each answers { owned, available, price, pending, cancelled }. */
async function storeCall(method) {
  const p = storePlugin(); if (!p) throw new Error('no store');
  const r = (await p[method]()) || {};
  if (typeof r.owned === 'boolean') setFullGame(r.owned);
  return r;
}
/* When a page opens: check with the App Store, and redraw the world list if the answer has changed
   (a purchase approved later, a refund, or a purchase made on another device). */
function checkFullGame() {
  if (!inApp()) return;
  const redraw = was => { if (was !== hasFullGame() && !G && $('.worlds')) homeScreen(); };
  const p = storePlugin(); if (!p) return;
  const was = hasFullGame();
  storeCall('status').then(() => redraw(was)).catch(() => {});
  if (p.addListener) p.addListener('changed', r => { const w = hasFullGame(); if (r && typeof r.owned === 'boolean') setFullGame(r.owned); redraw(w); });
}

/* =========================================================
   WEEKLY REMINDERS (App Store app only, added for 1.1)
   A gentle note from Bonnie on the grown-up's chosen day and time, but only if nobody has opened the
   app for REMIND_GAP_DAYS days, so it never arrives while a family is playing or has just played.
   Every time the app opens (or comes back to the front) the pending reminders are cancelled and the
   next REMIND_IDS.length are scheduled again, so if a family ignores a month of them they stop.
   On by default; iOS's own "allow notifications?" question is only asked once a grown-up has
   answered the sum, never to a child alone. Everything stays on the device (local notifications,
   Capacitor's Local Notifications plugin): nothing is sent anywhere.
   The settings are shared by every player, in their own key.
   The daily visitor's reminder (1.3) is a second one, off until a grown-up turns it on: each day at their time, from the
   day after the app was last opened, for DAILY_IDS.length days; then the weekly one takes over, so the two never come
   together and a family that has stopped playing isn't told every day.
   ========================================================= */
const REMIND_KEY = 'meadow-reminders';
const REMIND_IDS = [7101, 7102, 7103, 7104]; // fixed ids: no doubles after an update or a restart
const REMIND_GAP_DAYS = 5;
const REMIND_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const REMIND_HOURS = [9, 10, 12, 16, 18];
const REMIND_TITLE = 'Bonnie';
const REMIND_LINES = [ // warm and low-pressure: never a name, progress, a streak or a sad Bonnie
  "Bonnie's ready for another adventure!",
  'Fancy a quick game in the meadow? Bonnie has saved you a spot.',
  "Bonnie's wagging her tail. Time for a meadow adventure?",
  "Bonnie's found her ball. Ready to play?",
];
const DAILY_IDS = [7201, 7202, 7203, 7204, 7205, 7206, 7207];
const DAILY_HOURS = [8, 9, 12, 15, 16, 17, 18];
const DAILY_LINES = [ // curious, never a telling-off: nothing is lost by missing a day
  "Someone's left footprints by the pond…",
  "There's a rustle in the bush. Who could it be?",
  'A visitor is hiding in the meadow. Can you guess who?',
  'Bonnie can smell someone new. Come and see!',
];
const hourName = h => (h % 12 || 12) + (h < 12 ? 'am' : 'pm');
function reminderSettings() {
  let r = {};
  try { r = JSON.parse(localStorage.getItem(REMIND_KEY) || '{}') || {}; } catch (e) {}
  return { on: r.on !== false, day: REMIND_DAY_NAMES[r.day] ? +r.day : 6, hour: REMIND_HOURS.includes(+r.hour) ? +r.hour : 10, asked: r.asked === true,
    daily: r.daily === true, dailyHour: DAILY_HOURS.includes(+r.dailyHour) ? +r.dailyHour : 16 };
}
function saveReminderSettings(change) {
  const r = Object.assign(reminderSettings(), change);
  try { localStorage.setItem(REMIND_KEY, JSON.stringify(r)); } catch (e) {}
  return r;
}
function notifyPlugin() {
  if (window.MeadowNotifyTest) return window.MeadowNotifyTest; // the test page's pretend plugin
  if (!inApp()) return null;
  const cap = window.Capacitor; if (!cap) return null;
  return (cap.Plugins && cap.Plugins.LocalNotifications) || (cap.registerPlugin ? cap.registerPlugin('LocalNotifications') : null);
}
const weeklyGap = r => (r.daily ? DAILY_IDS.length + 1 : REMIND_GAP_DAYS); // the weekly one waits for the daily ones to finish
/* The daily visitor's reminders: the chosen time, from tomorrow. */
const dailyDates = (from = clock(), r = reminderSettings()) => DAILY_IDS.map((_, i) => new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1 + i, r.dailyHour, 0, 0, 0));
/* The next reminders: the chosen day and time, starting at least weeklyGap() days after `from`. */
function reminderDates(from = clock(), r = reminderSettings()) {
  const earliest = new Date(from.getTime() + weeklyGap(r) * 864e5);
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate(), r.hour, 0, 0, 0);
  while (d.getDay() !== r.day || d < earliest) d.setDate(d.getDate() + 1);
  return REMIND_IDS.map((_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * i, r.hour, 0, 0, 0));
}
/* What iOS says: 'granted', 'denied' or 'prompt' (not asked yet). null when there are no notifications here. */
async function reminderPermission() {
  const p = notifyPlugin(); if (!p) return null;
  try { return ((await p.checkPermissions()) || {}).display || 'prompt'; } catch (e) { return null; }
}
/* Cancel the pending reminders and schedule the next ones. Answers what happened: 'scheduled', 'off',
   'denied', 'prompt' (iOS hasn't been asked yet, so nothing is scheduled: scheduling would ask) or 'none'. */
let remindJob = Promise.resolve();
function scheduleReminders() {
  remindJob = remindJob.catch(() => {}).then(async () => {
    const p = notifyPlugin(); if (!p) return 'none';
    try { await p.cancel({ notifications: [...REMIND_IDS, ...DAILY_IDS].map(id => ({ id })) }); } catch (e) {}
    const r = reminderSettings(); if (!r.on && !r.daily) return 'off';
    const perm = await reminderPermission(); if (perm !== 'granted') return perm || 'none';
    const week = d => Math.floor(d.getTime() / (7 * 864e5)); // the line changes from week to week
    const one = (id, body, at) => ({ id, title: REMIND_TITLE, body, schedule: { at, allowWhileIdle: true } });
    await p.schedule({ notifications: [
      ...(r.on ? reminderDates(clock(), r).map((at, i) => one(REMIND_IDS[i], REMIND_LINES[week(at) % REMIND_LINES.length], at)) : []),
      ...(r.daily ? dailyDates(clock(), r).map((at, i) => one(DAILY_IDS[i], DAILY_LINES[at.getDate() % DAILY_LINES.length], at)) : [])] });
    return 'scheduled';
  });
  return remindJob;
}
/* A grown-up has just answered the sum: the first time, ask iOS (reminders are on unless they turned them off). */
async function askReminders() {
  const r = reminderSettings(), p = notifyPlugin();
  if (!p || r.asked) return null;
  saveReminderSettings({ asked: true });
  if (!r.on && !r.daily) return null;
  try { if ((await reminderPermission()) === 'prompt') await p.requestPermissions(); } catch (e) {}
  const done = await scheduleReminders();
  remindersSay(); // the grown-ups area may already be showing
  return done;
}
/* The grown-ups area's Reminders section, and its words under the switch. */
function remindersHTML() {
  if (!notifyPlugin()) return '';
  const r = reminderSettings();
  return `<section><h3>${MeadowArt.pic('bell')} Reminders</h3>
    <label class="tick"><input type="checkbox" id="pRemind" ${r.on ? 'checked' : ''}><span>A weekly reminder from Bonnie</span></label>
    <div class="row-btns remind-when" style="justify-content:flex-start${r.on ? '' : ';display:none'}">
      <label>Day <select id="pRemindDay">${REMIND_DAY_NAMES.map((n, i) => `<option value="${i}" ${i === r.day ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Time <select id="pRemindHour">${REMIND_HOURS.map(h => `<option value="${h}" ${h === r.hour ? 'selected' : ''}>${hourName(h)}</option>`).join('')}</select></label></div>
    <p class="note" id="remindSay" aria-live="polite"></p>
    <p class="note">The weekly reminder only comes if nobody has played for <span id="remindGap">${weeklyGap(r)}</span> days, so never while you're playing. If ${REMIND_IDS.length} in a row go unanswered they stop, until the app is next opened.</p>
    <label class="tick"><input type="checkbox" id="pDaily" ${r.daily ? 'checked' : ''}><span>A daily reminder that a visitor is hiding in the meadow</span></label>
    <div class="row-btns remind-when daily-when" style="justify-content:flex-start${r.daily ? '' : ';display:none'}">
      <label>Time <select id="pDailyHour">${DAILY_HOURS.map(h => `<option value="${h}" ${h === r.dailyHour ? 'selected' : ''}>${hourName(h)}</option>`).join('')}</select></label></div>
    <p class="note" id="dailySay" aria-live="polite"></p>
    <p class="note">For example: “${esc(DAILY_LINES[0])}” It starts the day after the app was last opened, and stops after ${DAILY_IDS.length} days without playing. Missing a day never loses anything. Both are one setting for every player on this device.</p></section>`;
}
async function remindersSay() {
  const el = $('#remindSay'); if (!el) return;
  const r = reminderSettings(), perm = await reminderPermission();
  let t = '';
  if (!r.on) t = 'Reminders are off.';
  else if (perm === 'denied') t = "Notifications are turned off for Meadow Club in this device's Settings app (Settings → Apps → Meadow Club → Notifications). Turn them on there to get reminders.";
  else if (perm === 'granted') { const d = reminderDates()[0]; t = `Next reminder: ${REMIND_DAY_NAMES[d.getDay()]} ${d.getDate()} ${d.toLocaleString('en-GB', { month: 'long' })}, ${hourName(d.getHours())}, if nobody plays before then.`; }
  if ($('#remindSay')) $('#remindSay').textContent = t;
  if ($('#remindGap')) $('#remindGap').textContent = weeklyGap(r);
  if ($('#dailySay')) $('#dailySay').textContent = !r.daily ? '' : perm === 'granted' ? `Next one: tomorrow at ${hourName(r.dailyHour)}, unless someone opens the app before then.` : perm === 'denied' ? "Notifications are turned off for Meadow Club in this device's Settings app." : '';
}
function remindersWire() {
  if (!$('#pRemind')) return;
  const changed = async change => {
    const r = saveReminderSettings(change);
    $('.remind-when').style.display = r.on ? '' : 'none'; $('.daily-when').style.display = r.daily ? '' : 'none';
    if ((r.on || r.daily) && (await reminderPermission()) === 'prompt') { saveReminderSettings({ asked: true }); try { await notifyPlugin().requestPermissions(); } catch (e) {} }
    await scheduleReminders(); remindersSay();
  };
  $('#pRemind').onchange = e => changed({ on: e.target.checked });
  $('#pDaily').onchange = e => changed({ daily: e.target.checked });
  $('#pDailyHour').onchange = e => changed({ dailyHour: +e.target.value });
  $('#pRemindDay').onchange = e => changed({ day: +e.target.value });
  $('#pRemindHour').onchange = e => changed({ hour: +e.target.value });
  remindersSay();
}
// Every time the app opens, or comes back to the front: start the 5 days again.
if (typeof document !== 'undefined' && inApp()) {
  setTimeout(() => scheduleReminders(), 0);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleReminders(); });
}

/* A level counts as played once it has been finished (its stars or its help log). */
const playedLevel = (w, L) => starsOf(w, L) > 0 || !!S.logs[keyOf(w, L)];

/* =========================================================
   QUIET DIFFICULTY (from Meadow Maths)
   Two hard questions in a row (help counted) → rung -1: make() gets eased:true.
   Two clean in a row → back to 0. Nothing on screen shows this.
   ========================================================= */
const learner = {
  recent: [], rung: 0,
  note(hard) {
    this.recent.push(hard ? 'hard' : 'clean'); if (this.recent.length > 4) this.recent.shift();
    const [a, b] = this.recent.slice(-2);
    if (this.rung === 0 && a === 'hard' && b === 'hard') this.rung = -1;
    else if (this.rung < 0 && a === 'clean' && b === 'clean') this.rung = 0;
  },
};

/* =========================================================
   SOUND (Web Audio, no files) and VOICE (bonnie-voice.js)
   ========================================================= */
let AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, d = .12, type = 'sine', vol = .18, slide = 0, delay = 0) {
  if (!S || !S.sound) return; const a = ac(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + .02);
}
const sfx = {
  tap: () => tone(700, .04, 'triangle', .05),
  pick: () => tone(520, .06, 'triangle', .12),
  snap: () => { tone(300, .05, 'square', .07); tone(640, .09, 'triangle', .14, 0, .03); },
  pop: () => tone(700, .08, 'sine', .15, 300),
  correct: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .16, 'triangle', .16, 0, i * .07)),
  wrong: () => { tone(260, .16, 'sine', .14, -60); tone(200, .2, 'sine', .1, -40, .1); },
  coin: () => { tone(988, .07, 'square', .07); tone(1319, .14, 'square', .07, 0, .06); },
  fanfare: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, .22, 'triangle', .16, 0, i * .12)),
  giggle: () => [800, 1000, 850, 1100, 900].forEach((f, i) => tone(f, .07, 'sine', .12, 120, i * .08)),
  // Bigger streaks (1.2): heat 1 at 3 in a row, 2 at 5, 3 at 10 and every 5 after; each one bigger than the last
  streak: (heat = 1) => {
    tone(150, .18, 'sine', .2, -90); // a thump underneath
    const run = [659, 880, 1175, 1568, 1976, 2349].slice(0, 3 + heat);
    run.forEach((f, i) => { tone(f, .12, 'square', .07, 0, i * .055); tone(f / 2, .12, 'triangle', .08, 0, i * .055); });
    const top = run.length * .055;
    if (heat >= 2) [2093, 2637].forEach((f, i) => tone(f, .18, 'sine', .08, 200, top + i * .08)); // a sparkle
    if (heat >= 3) [1047, 1319, 1568].forEach(f => tone(f, .45, 'triangle', .1, 0, top + .18)); // and a big chord to finish
  },
  woof: () => { tone(260, .07, 'sawtooth', .05, -70); tone(280, .07, 'sawtooth', .05, -80, .2); },
};
const Voice = () => window.BonnieVoice || { say: () => {}, hush: () => {}, whenQuiet: fn => fn(), hasClips: () => false, load: () => {} };
function say(text, opts) { if ((S && S.voice === false) || (G && G.quiz && G.quiz.mute)) return null; return Voice().say(fmt(text), opts); }
function hush() { Voice().hush(); }
function whenQuiet(fn) { Voice().whenQuiet(fn); }
// background music (js/meadow-music.js): the maps and level maps only
const music = () => window.MeadowMusic || { setup: () => {}, screen: () => {}, refresh: () => {}, leave: () => {} };

/* =========================================================
   BONNIE
   ========================================================= */
function curls(cx, cy, R, n, r) {
  let s = '';
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s += `<circle cx="${(cx + Math.cos(a) * R).toFixed(1)}" cy="${(cy + Math.sin(a) * R).toFixed(1)}" r="${r}"/>`; }
  return s;
}
const ear = (x, dir) => [[0, 42, 10], [dir * 3, 53, 10], [dir * 1, 64, 9.5], [dir * 4, 74, 8.5], [dir * 1, 82, 7]]
  .map(([dx, y, r]) => `<circle cx="${x + dx}" cy="${y}" r="${r}"/>`).join('');
function hatSVG(h) {
  switch (h) {
    case 'party': return '<g class="hat"><path d="M44 27 L63 -6 L78 25 Z" fill="#3BA8D9" stroke="#3E2F27" stroke-width="2" stroke-linejoin="round"/><path d="M50 16 L72 19 M56 5 L68 7" stroke="#FFE07A" stroke-width="4" stroke-linecap="round"/><circle cx="63" cy="-7" r="5" fill="#FFE07A" stroke="#3E2F27" stroke-width="2"/></g>';
    case 'crown': return '<g class="hat"><path d="M40 29 L42 9 L51 20 L60 4 L69 20 L78 9 L80 29 Z" fill="#F4C25B" stroke="#8A5A14" stroke-width="2" stroke-linejoin="round"/><circle cx="60" cy="22" r="3.2" fill="#E2574C"/><circle cx="49" cy="25" r="2.3" fill="#3B7FC4"/><circle cx="71" cy="25" r="2.3" fill="#3F8B5C"/></g>';
    case 'wizard': return '<g class="hat"><path d="M40 30 Q60 35 80 30 L58 -16 Z" fill="#6C4BB4" stroke="#3A2470" stroke-width="2" stroke-linejoin="round"/><ellipse cx="60" cy="30" rx="27" ry="6" fill="#6C4BB4" stroke="#3A2470" stroke-width="2"/><path d="M60 4l1.6 3.4 3.6.4-2.7 2.4.8 3.6-3.3-1.8-3.3 1.8.8-3.6-2.7-2.4 3.6-.4z" fill="#FFE07A"/><circle cx="52" cy="20" r="1.6" fill="#FFE07A"/><circle cx="67" cy="17" r="1.3" fill="#FFE07A"/></g>';
    case 'santa': return '<g class="hat"><path d="M38 29 C40 10 58 -2 78 1 C90 3 96 12 95 24 C90 17 82 13 75 14 C79 19 82 24 82 29 Z" fill="#D9443A" stroke="#8E2A22" stroke-width="2" stroke-linejoin="round"/><rect x="35" y="23" width="50" height="11" rx="5.5" fill="#fff" stroke="#D8D2CC" stroke-width="1.5"/><circle cx="95" cy="25" r="6" fill="#fff" stroke="#D8D2CC" stroke-width="1.5"/></g>';
    case 'bobble': return '<g class="hat"><path d="M38 30 Q37 3 60 3 Q83 3 82 30 Z" fill="#3B7FC4" stroke="#245A91" stroke-width="2"/><path d="M41 14 H79 M39 21 H81" stroke="#fff" stroke-width="3.5"/><rect x="35" y="25" width="50" height="10" rx="5" fill="#245A91"/><circle cx="60" cy="2" r="7" fill="#fff" stroke="#C9D6E3" stroke-width="1.5"/></g>';
    case 'flowers': return `<g class="hat"><path d="M34 33 Q60 20 86 33" stroke="#5FA35A" stroke-width="3" fill="none"/>${[[38, 30, '#F07CA8'], [49, 25, '#FFE07A'], [60, 23, '#B58BE0'], [71, 25, '#F07CA8'], [82, 30, '#FFE07A']].map(([x, y, c]) => `<g fill="${c}">${curls(x, y, 3.6, 5, 3.2)}</g><circle cx="${x}" cy="${y}" r="2.4" fill="#F4A13A"/>`).join('')}</g>`;
    case 'chef': return '<g class="hat"><g fill="#fff" stroke="#CFC8BF" stroke-width="1.6"><circle cx="47" cy="13" r="10"/><circle cx="60" cy="7" r="11"/><circle cx="73" cy="13" r="10"/><rect x="45" y="14" width="30" height="17" rx="2"/></g><path d="M45 25 H75" stroke="#CFC8BF" stroke-width="1.5"/></g>';
    case 'headphones': return '<g class="hat"><path d="M30 46 Q30 8 60 8 Q90 8 90 46" stroke="#2F3542" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="22" y="38" width="14" height="22" rx="6" fill="#E2574C" stroke="#2F3542" stroke-width="2"/><rect x="84" y="38" width="14" height="22" rx="6" fill="#E2574C" stroke="#2F3542" stroke-width="2"/></g>';
    case 'ninja': return '<g class="hat"><path d="M87 35 Q98 33 104 24 M87 39 Q99 42 106 36" stroke="#C0392B" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M33 35 Q60 26 87 35 L87 43 Q60 34 33 43 Z" fill="#D9443A" stroke="#7E1F16" stroke-width="1.8" stroke-linejoin="round"/><circle cx="88" cy="38" r="4" fill="#C0392B" stroke="#7E1F16" stroke-width="1.5"/></g>';
    case 'headset': return '<g class="hat"><path d="M30 46 Q30 8 60 8 Q90 8 90 46" stroke="#22252E" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M40 14 Q60 4 80 14" stroke="#3BD16F" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="20" y="36" width="16" height="26" rx="7" fill="#2F3542" stroke="#15171C" stroke-width="2"/><rect x="84" y="36" width="16" height="26" rx="7" fill="#2F3542" stroke="#15171C" stroke-width="2"/><rect x="24" y="42" width="8" height="14" rx="4" fill="#3BD16F"/><rect x="88" y="42" width="8" height="14" rx="4" fill="#3BD16F"/><path d="M28 60 Q30 74 44 73" stroke="#22252E" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="45" cy="73" r="3.6" fill="#22252E"/></g>';
    case 'space': return '<g class="hat"><path d="M60 19 V6" stroke="#9AA5B1" stroke-width="2.5"/><circle cx="60" cy="5" r="4" fill="#E2574C" stroke="#8E2A22" stroke-width="1.5"/><circle cx="60" cy="54" r="36" fill="rgba(200,230,255,.22)" stroke="#E3ECF5" stroke-width="3.5"/><circle cx="60" cy="54" r="36" fill="none" stroke="#9AA5B1" stroke-width="1.2"/><path d="M36 36 Q42 26 54 23" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/><path d="M30 80 Q60 96 90 80 L92 88 Q60 104 28 88 Z" fill="#E3ECF5" stroke="#9AA5B1" stroke-width="1.8" stroke-linejoin="round"/><rect x="54" y="88" width="12" height="6" rx="2" fill="#3B7FC4"/></g>';
    case 'knight': return '<g class="hat"><path d="M60 9 Q70 -6 86 -2 Q76 2 72 10" fill="#D9443A" stroke="#8E2A22" stroke-width="1.6" stroke-linejoin="round"/><path d="M32 44 Q30 8 60 8 Q90 8 88 44 L80 44 Q79 26 60 26 Q41 26 40 44 Z" fill="#B8C0C8" stroke="#5E6670" stroke-width="2" stroke-linejoin="round"/><path d="M38 24 Q60 14 82 24" stroke="#5E6670" stroke-width="1.6" fill="none"/><circle cx="44" cy="20" r="1.6" fill="#5E6670"/><circle cx="76" cy="20" r="1.6" fill="#5E6670"/><path d="M57 26 H63 V47 Q60 50 57 47 Z" fill="#B8C0C8" stroke="#5E6670" stroke-width="1.8" stroke-linejoin="round"/></g>';
    case 'cowboy': return '<g class="hat"><path d="M44 29 Q41 6 52 7 Q60 12 68 7 Q79 6 76 29 Z" fill="#B5763A" stroke="#6E4520" stroke-width="2" stroke-linejoin="round"/><rect x="44" y="21" width="32" height="5" fill="#5A3A1A"/><path d="M22 27 Q60 40 98 27 Q100 33 92 34 Q60 42 28 34 Q20 33 22 27 Z" fill="#A0662E" stroke="#6E4520" stroke-width="2" stroke-linejoin="round"/></g>';
    // 1.3
    case 'propeller': return '<g class="hat"><path d="M37 30 Q37 6 60 6 Q83 6 83 30 Z" fill="#E2574C" stroke="#3E2F27" stroke-width="2" stroke-linejoin="round"/><path d="M50 7.5 Q44 16 45 30 H60 V6 Q54 6 50 7.5 Z" fill="#FFE07A"/><path d="M60 6 V30 H75 Q76 16 70 7.5 Q66 6 60 6 Z" fill="#6CB8E6"/><path d="M34 29 Q60 38 86 29 Q88 35 80 36 Q60 41 40 36 Q32 35 34 29 Z" fill="#3B7FC4" stroke="#3E2F27" stroke-width="1.8" stroke-linejoin="round"/><path d="M60 6 V-3" stroke="#3E2F27" stroke-width="2.4"/><ellipse cx="49" cy="-4" rx="11" ry="3.6" fill="#7DB862" stroke="#3E2F27" stroke-width="1.6"/><ellipse cx="71" cy="-4" rx="11" ry="3.6" fill="#7DB862" stroke="#3E2F27" stroke-width="1.6"/><circle cx="60" cy="-4" r="2.8" fill="#FFE07A" stroke="#3E2F27" stroke-width="1.4"/></g>';
    case 'frog': return '<g class="hat"><g fill="#7DB862" stroke="#2F5530" stroke-width="2"><circle cx="46" cy="7" r="9"/><circle cx="74" cy="7" r="9"/><path d="M34 33 Q32 8 60 8 Q88 8 86 33 Q60 24 34 33 Z" stroke-linejoin="round"/></g><path d="M43 12 Q60 4 77 12" stroke="#7DB862" stroke-width="7" fill="none"/><circle cx="46" cy="6" r="5" fill="#fff"/><circle cx="74" cy="6" r="5" fill="#fff"/><circle cx="47" cy="6.6" r="2.6" fill="#24160e"/><circle cx="73" cy="6.6" r="2.6" fill="#24160e"/><path d="M48 19 Q60 26 72 19" stroke="#2F5530" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="43" cy="21" r="2.6" fill="#F4A7B9"/><circle cx="77" cy="21" r="2.6" fill="#F4A7B9"/></g>';
    case 'unicorn': return '<g class="hat"><path d="M52 25 L60 -16 L68 25 Z" fill="#FFE9A8" stroke="#B98A12" stroke-width="2" stroke-linejoin="round"/><path d="M54.5 14 L66.5 9 M56.5 3 L64.5 -1 M53 23 L68 18" stroke="#E0A93A" stroke-width="2.4" stroke-linecap="round"/><path d="M36 33 Q60 19 84 33" stroke="#B58BE0" stroke-width="4" fill="none" stroke-linecap="round"/><g>' + [[42, 29, '#F07CA8'], [51, 26, '#B58BE0'], [69, 26, '#6CC0E0'], [78, 29, '#F07CA8']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="5" fill="${c}"/><circle cx="${x}" cy="${y}" r="1.9" fill="#FFF3B0"/>`).join('') + '</g></g>';
    case 'clever': return '<g class="hat"><path d="M40 20 V31 Q60 40 80 31 V20 Z" fill="#2F3A6B" stroke="#1A2145" stroke-width="2" stroke-linejoin="round"/><path d="M60 3 L98 16 L60 29 L22 16 Z" fill="#3E4C8A" stroke="#1A2145" stroke-width="2" stroke-linejoin="round"/><path d="M60 16 Q82 17 89 21 V33" stroke="#F4C25B" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M85.5 32 h7 l1.4 10 h-9.8 z" fill="#F4C25B" stroke="#8A5A14" stroke-width="1.3" stroke-linejoin="round"/><circle cx="60" cy="16" r="2.6" fill="#F4C25B"/></g>';
    case 'dino': return '<g class="hat"><path d="M41 10 L45 -4 L53 5 L60 -10 L67 5 L75 -4 L79 10 Z" fill="#F6A35C" stroke="#A9551A" stroke-width="1.8" stroke-linejoin="round"/><path d="M29 56 Q25 6 60 5 Q95 6 91 56 L82 54 Q84 28 60 28 Q36 28 38 54 Z" fill="#5BAE8A" stroke="#2C6B50" stroke-width="2" stroke-linejoin="round"/><g fill="#8AD0B0"><circle cx="38" cy="26" r="3"/><circle cx="82" cy="26" r="3"/><circle cx="33" cy="41" r="2.2"/><circle cx="87" cy="41" r="2.2"/></g><circle cx="50" cy="16" r="3.4" fill="#fff"/><circle cx="70" cy="16" r="3.4" fill="#fff"/><circle cx="50.6" cy="16.6" r="1.7" fill="#24160e"/><circle cx="69.4" cy="16.6" r="1.7" fill="#24160e"/><path d="M42 28 l3 5 l3 -6 M72 27 l3 6 l3 -5" fill="#fff" stroke="#2C6B50" stroke-width="1" stroke-linejoin="round"/></g>';
  }
  return '';
}
/* A toy beside her, at her feet on the left (1.3). Each is drawn round 0,0, standing on y = 14. */
const TOYS = {
  ball: '<circle cy="2" r="12" fill="#C9E24A" stroke="#7E9424" stroke-width="2"/><path d="M-10.5 -4 q10 6 0 12 M10.5 -4 q-10 6 0 12" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  duck: '<path d="M-14 3 Q-13 14 0 14 Q13 14 14 1 Q9 5 4 0 L-6 0 Q-12 0 -14 3 Z" fill="#FFD84A" stroke="#B98A12" stroke-width="1.8" stroke-linejoin="round"/><circle cx="-3" cy="-6" r="8.5" fill="#FFD84A" stroke="#B98A12" stroke-width="1.8"/><path d="M-10 -6 L-18 -4 L-10 -1 Z" fill="#F08A3C" stroke="#A9551A" stroke-width="1.4" stroke-linejoin="round"/><circle cx="-5" cy="-8" r="1.6" fill="#24160e"/><path d="M2 5 q5 4 8 -1" stroke="#B98A12" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  football: '<circle cy="1" r="13" fill="#fff" stroke="#3E2F27" stroke-width="2"/><path d="M0 -5 L5.7 -.9 L3.5 5.8 H-3.5 L-5.7 -.9 Z" fill="#3E2F27"/><path d="M0 -5 V-11 M5.7 -.9 L11.5 -3 M3.5 5.8 L7 11 M-3.5 5.8 L-7 11 M-5.7 -.9 L-11.5 -3" stroke="#3E2F27" stroke-width="1.8" stroke-linecap="round"/>',
  teddy: '<g fill="#C68B52" stroke="#7E5128" stroke-width="1.6"><circle cx="-7" cy="-15" r="4"/><circle cx="7" cy="-15" r="4"/><ellipse cx="-9" cy="3" rx="4" ry="6"/><ellipse cx="9" cy="3" rx="4" ry="6"/><ellipse cy="5" rx="9" ry="9"/><ellipse cx="-6" cy="12" rx="5" ry="3.6"/><ellipse cx="6" cy="12" rx="5" ry="3.6"/><circle cy="-8" r="9.5"/></g><ellipse cy="-5" rx="4" ry="3" fill="#F0D2AA"/><circle cx="-3.6" cy="-10" r="1.4" fill="#24160e"/><circle cx="3.6" cy="-10" r="1.4" fill="#24160e"/><circle cy="-6" r="1.4" fill="#24160e"/><path d="M0 2 L-5 -.6 V4.6 Z M0 2 L5 -.6 V4.6 Z" fill="#D9443A"/>',
  drum: '<path d="M-9 -17 L4 -5 M11 -17 L-1 -5" stroke="#B5763A" stroke-width="2.6" stroke-linecap="round"/><circle cx="-10" cy="-18" r="2.6" fill="#F4C25B"/><circle cx="12" cy="-18" r="2.6" fill="#F4C25B"/><path d="M-14 -3 V9 Q0 18 14 9 V-3 Z" fill="#D9443A" stroke="#7E1F16" stroke-width="1.8" stroke-linejoin="round"/><path d="M-13 0 L-7 11 L0 3 L7 11 L13 0" stroke="#FFE07A" stroke-width="2" fill="none" stroke-linejoin="round"/><ellipse cy="-3" rx="14" ry="5" fill="#FFF6E2" stroke="#7E1F16" stroke-width="1.8"/>',
  rocket: '<path d="M-7 4 L-14 13 H-5 Z M7 4 L14 13 H5 Z" fill="#3B7FC4" stroke="#245A91" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 -26 Q11 -12 7 11 H-7 Q-11 -12 0 -26 Z" fill="#F4F6F8" stroke="#5E6670" stroke-width="1.8" stroke-linejoin="round"/><path d="M0 -26 Q5 -20 7 -13 H-7 Q-5 -20 0 -26 Z" fill="#D9443A"/><circle cy="-5" r="4.2" fill="#9ED3F0" stroke="#5E6670" stroke-width="1.6"/><path d="M-5 11 h10 v3 h-10 z" fill="#5E6670"/>',
  robot: '<path d="M0 -20 V-26" stroke="#5E6670" stroke-width="2"/><circle cy="-27" r="2.6" fill="#D9443A"/><rect x="-10" y="-20" width="20" height="14" rx="4" fill="#9ED3D8" stroke="#2F6F86" stroke-width="1.8"/><circle cx="-4" cy="-14" r="2.4" fill="#fff"/><circle cx="4" cy="-14" r="2.4" fill="#fff"/><circle cx="-4" cy="-14" r="1.1" fill="#24160e"/><circle cx="4" cy="-14" r="1.1" fill="#24160e"/><path d="M-3 -9.4 q3 2 6 0" stroke="#2F6F86" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M-9 -2 L-14 3 M9 -2 L14 3" stroke="#5E6670" stroke-width="2.6" stroke-linecap="round"/><rect x="-8.5" y="-5" width="17" height="14" rx="3" fill="#6FBCC4" stroke="#2F6F86" stroke-width="1.8"/><circle cx="-3" cy="1" r="1.7" fill="#FFE07A"/><circle cx="3" cy="1" r="1.7" fill="#F07CA8"/><rect x="-7" y="9.5" width="5" height="4.5" rx="1.4" fill="#5E6670"/><rect x="2" y="9.5" width="5" height="4.5" rx="1.4" fill="#5E6670"/>',
};
const toySVG = id => TOYS[id] ? `<g class="toy" transform="translate(14 107)"><ellipse cy="14" rx="15" ry="3" fill="#3E2F27" opacity=".14"/>${TOYS[id]}</g>` : '';
/* Neck things sit under her chin; the cape hangs behind her. */
function neckSVG(id, back) {
  if (back && id === 'wings') return '<g stroke="#5B3F8C" stroke-width="2" stroke-linejoin="round"><path d="M46 92 Q22 48 4 60 Q-8 74 10 90 Q24 98 46 94 Z M74 92 Q98 48 116 60 Q128 74 110 90 Q96 98 74 94 Z" fill="#B58BE0"/><path d="M46 95 Q18 94 10 108 Q12 124 28 118 Q40 112 47 98 Z M74 95 Q102 94 110 108 Q108 124 92 118 Q80 112 73 98 Z" fill="#F07CA8"/></g><g fill="#FFE9A8"><circle cx="13" cy="73" r="5"/><circle cx="107" cy="73" r="5"/><circle cx="20" cy="109" r="3.4"/><circle cx="100" cy="109" r="3.4"/></g>';
  if (back) return id === 'cape' ? '<path d="M40 84 Q18 104 22 122 Q60 128 98 122 Q102 104 80 84 Z" fill="#D9443A" stroke="#8E2A22" stroke-width="2" stroke-linejoin="round"/>'
    : id === 'jetpack' ? '<g class="jet"><path d="M5 110 Q13 132 21 110 Z M99 110 Q107 132 115 110 Z" fill="#FF8A2A"/><path d="M9 110 Q13 124 17 110 Z M103 110 Q107 124 111 110 Z" fill="#FFE27A"/><rect x="4" y="76" width="18" height="36" rx="8" fill="#9AA5B1" stroke="#4B5563" stroke-width="2"/><rect x="98" y="76" width="18" height="36" rx="8" fill="#9AA5B1" stroke="#4B5563" stroke-width="2"/><rect x="4" y="76" width="18" height="10" rx="5" fill="#E2574C" stroke="#4B5563" stroke-width="2"/><rect x="98" y="76" width="18" height="10" rx="5" fill="#E2574C" stroke="#4B5563" stroke-width="2"/><rect x="7" y="104" width="12" height="6" rx="2" fill="#4B5563"/><rect x="101" y="104" width="12" height="6" rx="2" fill="#4B5563"/><path d="M22 96 H34 M86 96 H98" stroke="#4B5563" stroke-width="5"/></g>' : '';
  const collar = (c, d) => `<path d="M36 85 Q60 98 84 85" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M36 85 Q60 98 84 85" stroke="${d}" stroke-width="1.6" fill="none" stroke-dasharray="2 5" stroke-linecap="round"/>`;
  switch (id) {
    case 'collar-red': return collar('#D9443A', '#FFD2CC') + '<circle cx="60" cy="98" r="4.5" fill="#F4C25B" stroke="#8A5A14" stroke-width="1.5"/>';
    case 'collar-blue': return collar('#3B7FC4', '#CFE3F7') + '<path d="M60 102 l-4.2-4.2a2.6 2.6 0 0 1 4.2-3 2.6 2.6 0 0 1 4.2 3z" fill="#F4C25B" stroke="#8A5A14" stroke-width="1.3"/>';
    case 'bandana': return '<path d="M35 84 Q60 95 85 84 L60 113 Z" fill="#E2574C" stroke="#9E2F27" stroke-width="1.6" stroke-linejoin="round"/><g fill="#fff"><circle cx="48" cy="91" r="1.8"/><circle cx="60" cy="96" r="1.8"/><circle cx="72" cy="91" r="1.8"/><circle cx="56" cy="104" r="1.6"/><circle cx="64" cy="104" r="1.6"/></g>';
    case 'bowtie': return '<path d="M60 92 L46 84 L46 100 Z M60 92 L74 84 L74 100 Z" fill="#8E6CD0" stroke="#3A2470" stroke-width="1.6" stroke-linejoin="round"/><circle cx="60" cy="92" r="4" fill="#6C4BB4" stroke="#3A2470" stroke-width="1.6"/>';
    case 'scarf': return '<path d="M34 83 Q60 97 86 83 L86 92 Q60 106 34 92 Z" fill="#C0392B" stroke="#7E1F16" stroke-width="1.5"/><path d="M45 89 v8 M58 92 v9 M71 89 v9" stroke="#fff" stroke-width="3"/><g transform="rotate(-12 72 96)"><rect x="66" y="94" width="11" height="22" rx="2" fill="#C0392B" stroke="#7E1F16" stroke-width="1.5"/><path d="M66 102 h11 M66 109 h11" stroke="#fff" stroke-width="3"/><path d="M67 116 v4 M71 116 v4 M75 116 v4" stroke="#C0392B" stroke-width="1.6"/></g>';
    case 'medal': return '<path d="M46 83 L58 101 M74 83 L62 101" stroke="#3B7FC4" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="105" r="8" fill="#F4C25B" stroke="#8A5A14" stroke-width="1.8"/><path d="M60 100.5l1.4 2.9 3.2.4-2.3 2.2.6 3.2-2.9-1.6-2.9 1.6.6-3.2-2.3-2.2 3.2-.4z" fill="#FFF3B0"/>';
    case 'jetpack': return '<path d="M40 84 L45 112 M80 84 L75 112" stroke="#4B5563" stroke-width="4" stroke-linecap="round"/><rect x="52" y="94" width="16" height="10" rx="3" fill="#4B5563"/><circle cx="60" cy="99" r="2.6" fill="#3BD16F"/>';
    case 'garland': return [[37, 85, '#F07CA8'], [44, 90, '#FFE07A'], [52, 93.5, '#fff'], [60, 95, '#F07CA8'], [68, 93.5, '#B58BE0'], [76, 90, '#FFE07A'], [83, 85, '#F07CA8']].map(([x, y, c]) => `<g fill="${c}" stroke="rgba(62,47,39,.35)" stroke-width=".8">${curls(x, y, 3.4, 5, 3)}</g><circle cx="${x}" cy="${y}" r="2.2" fill="#F4A13A"/>`).join('');
    case 'cape': return '<circle cx="45" cy="86" r="3.5" fill="#F4C25B" stroke="#8A5A14" stroke-width="1.3"/><circle cx="75" cy="86" r="3.5" fill="#F4C25B" stroke="#8A5A14" stroke-width="1.3"/>';
  }
  return '';
}
/* Things on her face (drawn over her eyes). */
function faceSVG(id) {
  switch (id) {
    case 'eyepatch': return '<g class="hat"><path d="M37 38 Q60 30 85 44" stroke="#222" stroke-width="2.4" fill="none"/><ellipse cx="71.5" cy="52" rx="7.5" ry="6.5" fill="#222"/></g>';
    case 'sunglasses': return '<g class="hat"><path d="M38 48 L31 44 M82 48 L89 44" stroke="#111" stroke-width="2.2" stroke-linecap="round"/><rect x="38" y="44" width="21" height="14" rx="6" fill="#1E1E2A" stroke="#111" stroke-width="1.6"/><rect x="61" y="44" width="21" height="14" rx="6" fill="#1E1E2A" stroke="#111" stroke-width="1.6"/><path d="M59 49 h2" stroke="#111" stroke-width="3"/><path d="M42 48 l6 0 M65 48 l6 0" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55"/></g>';
    case 'pixelshades': return '<g class="hat" shape-rendering="crispEdges"><rect x="32" y="44" width="56" height="4" fill="#111"/><rect x="36" y="48" width="20" height="8" fill="#111"/><rect x="64" y="48" width="20" height="8" fill="#111"/><rect x="40" y="56" width="12" height="4" fill="#111"/><rect x="68" y="56" width="12" height="4" fill="#111"/><rect x="40" y="48" width="4" height="4" fill="#fff"/><rect x="44" y="52" width="4" height="4" fill="#fff"/><rect x="68" y="48" width="4" height="4" fill="#fff"/><rect x="72" y="52" width="4" height="4" fill="#fff"/></g>';
    // big perfectly round lenses in thin dark wire, a little arched bridge, and a twinkle of magic on one lens
    case 'wizardspecs': return '<g class="hat"><g fill="rgba(220,236,255,.22)" stroke="#2B2522" stroke-width="1.7"><circle cx="48" cy="52" r="10"/><circle cx="72" cy="52" r="10"/><path d="M58 51.5 Q60 47.5 62 51.5 M38.2 50 L32 46.5 M81.8 50 L88 46.5" fill="none" stroke-linecap="round"/></g><path d="M41.5 47.5 a8 8 0 0 1 5.5 -3.3 M65.5 47.5 a8 8 0 0 1 5.5 -3.3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/><path d="M78 43.2 l.9 2 2 .9 -2 .9 -.9 2 -.9 -2 -2 -.9 2 -.9 z" fill="#FFD95A"/></g>';
    case 'hearts': return '<g class="hat"><path d="M38 47 L31 44 M82 47 L89 44 M57 50 h6" stroke="#A93E4F" stroke-width="2.4" stroke-linecap="round"/><g fill="#F2708C" fill-opacity=".88" stroke="#A93E4F" stroke-width="1.8" stroke-linejoin="round"><path d="M48 62 L38.5 52 a5.4 5.4 0 0 1 9.5 -5.6 a5.4 5.4 0 0 1 9.5 5.6 Z"/><path d="M72 62 L62.5 52 a5.4 5.4 0 0 1 9.5 -5.6 a5.4 5.4 0 0 1 9.5 5.6 Z"/></g><path d="M42 49 l3 -1.6 M66 49 l3 -1.6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>';
    case 'starspecs': { const st = x => `<path d="M${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 5.8 : 11.5; return (x + Math.cos(a) * q).toFixed(1) + ' ' + (52.5 + Math.sin(a) * q).toFixed(1); }).join(' L')} Z"/>`;
      return `<g class="hat"><path d="M37 49 L31 45 M83 49 L89 45 M57 51 h6" stroke="#8A5A14" stroke-width="2.4" stroke-linecap="round"/><g fill="#FFD95A" fill-opacity=".9" stroke="#8A5A14" stroke-width="1.8" stroke-linejoin="round">${st(48)}${st(72)}</g><circle cx="48.5" cy="52" r="3.4" fill="#24160e"/><circle cx="71.5" cy="52" r="3.4" fill="#24160e"/><circle cx="49.6" cy="50.8" r="1.1" fill="#fff"/><circle cx="72.6" cy="50.8" r="1.1" fill="#fff"/></g>`; }
    case 'specs': return '<g class="hat" fill="rgba(255,255,255,.18)" stroke="#6B3E1F" stroke-width="2.2"><circle cx="48.5" cy="52" r="8.5"/><circle cx="71.5" cy="52" r="8.5"/><path d="M57 51 Q60 48.5 63 51 M40 50 L33 46 M80 50 L87 46" fill="none"/></g>';
  }
  return '';
}
/* One drawing of Bonnie for every game.
   look: leave out for what she is wearing, 'none' for nothing, or one item id (a shop picture). */
/* The bone: the game's money, drawn the same everywhere it is counted (the top bars, the Bone Shop, the level and walk
   totals, the grown-ups area). js/proto-map-art.js draws its bones with this too. 42 × 24 around 0,0. */
const BONE_D = 'M-8.1 -4.5 H8.1 A6.5 6.5 0 1 1 18 0 A6.5 6.5 0 1 1 8.1 4.5 H-8.1 A6.5 6.5 0 1 1 -18 0 A6.5 6.5 0 1 1 -8.1 -4.5 Z';
function bonePath(fill = '#FFF6E2', stroke = '#C9A777') {
  return `<path d="${BONE_D}" fill="${fill}" stroke="${stroke}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-7 -1.6 H7" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`;
}
const boneSVG = () => `<svg class="bone-i" viewBox="-22 -14 44 28" aria-hidden="true">${bonePath()}</svg>`;
function bonnieSVG(look) {
  let hat, face, neck, toy;
  if (look === undefined) ({ hat, face, neck, toy } = S || {});
  else { const k = slotKey(look); hat = k === 'hat' ? look : null; face = k === 'face' ? look : null; neck = k === 'neck' ? look : null; toy = k === 'toy' ? look : null; }
  return `<svg viewBox="0 0 120 124" aria-hidden="true">
    ${neckSVG(neck, true)}
    <g class="tail"><path d="M86 100 q20 -4 20 -24" fill="none" stroke="var(--fur-dk)" stroke-width="10" stroke-linecap="round"/><g fill="var(--fur-dk)">${curls(106, 74, 5, 5, 5)}</g></g>
    <g fill="var(--fur)"><ellipse cx="60" cy="102" rx="31" ry="19"/>${curls(60, 102, 22, 12, 7)}</g>
    <g fill="var(--fur-lt)" opacity=".55">${curls(60, 104, 10, 6, 4)}</g>
    ${neckSVG(neck)}
    <g class="head">
      <g fill="var(--fur-dk)"><g class="ear-l">${ear(33, -1)}</g><g class="ear-r">${ear(87, 1)}</g></g>
      <g fill="var(--fur)"><circle cx="60" cy="52" r="25"/>${curls(60, 50, 23, 14, 7.5)}</g>
      <g fill="var(--fur-lt)" opacity=".6">${curls(60, 30, 7, 6, 4.5)}</g>
      <ellipse cx="60" cy="66" rx="16" ry="12.5" fill="var(--fur-lt)"/>
      <g class="eyes"><circle cx="48.5" cy="52" r="4.2" fill="#24160e"/><circle cx="71.5" cy="52" r="4.2" fill="#24160e"/><circle cx="50" cy="50.4" r="1.4" fill="#fff"/><circle cx="73" cy="50.4" r="1.4" fill="#fff"/></g>
      <ellipse class="tongue" cx="60" cy="75" rx="4.6" ry="6.5" fill="#ef7b8f"/>
      <ellipse cx="60" cy="61" rx="5.8" ry="4.2" fill="#24160e"/><ellipse cx="58.2" cy="59.8" rx="1.6" ry="1" fill="#6b5446"/>
      <path d="M60 65.2v4M52.5 68.6q7.5 5.4 15 0" stroke="#24160e" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${faceSVG(face)}
      ${hatSVG(hat)}
    </g>
    ${toySVG(toy)}
  </svg>`;
}
const bonnieHTML = (cls = '', id = '', hat) => `<div class="bonnie ${cls}" ${id ? `id="${id}"` : ''} role="button" tabindex="0" aria-label="Bonnie the dog">${bonnieSVG(hat)}</div>`;

/* =========================================================
   FX
   ========================================================= */
function animate(el, cls, ms = 700) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
function hearts(el, name = 'heart', n = 4) {
  if (!el || reduceMotion()) return; const r = el.getBoundingClientRect();
  for (let i = 0; i < n; i++) { const h = document.createElement('div'); h.className = 'heart'; h.innerHTML = MeadowArt.pic(name);
    h.style.left = (r.left + r.width * (.2 + Math.random() * .6)) + 'px'; h.style.top = (r.top + r.height * .2) + 'px';
    h.style.animationDelay = (i * .12) + 's'; document.body.appendChild(h); setTimeout(() => h.remove(), 1600); }
}
/* Tickling Bonnie. Lots of quick tickles in a row (EGG_TAPS, each within 2 seconds of the last)
   set off the Easter egg: a spinning jump, a shower of bones, paws and stars, and a special line. */
const EGG_TAPS = 10;
let tickN = 0, tickAt = 0;
function tickleEgg() { const now = Date.now(); tickN = now - tickAt < 2000 ? tickN + 1 : 1; tickAt = now;
  if (tickN < EGG_TAPS) return false; tickN = 0; return true; }
function tickle(el) {
  if (tickleEgg()) {
    animate(el, 'bonnie-spin', 1300); sfx.fanfare();
    ['bone', 'paw', 'star', 'heart'].forEach((e, i) => setTimeout(() => hearts(el, e, 4), i * 150));
    return fmt(rand(LINES.tickleEgg));
  }
  animate(el, 'giggle', 900); sfx.giggle(); hearts(el); return fmt(rand(LINES.tickles));
}
function banner(text) { const b = document.createElement('div'); b.className = 'banner'; b.innerHTML = text; document.body.appendChild(b); setTimeout(() => b.remove(), 2500); }
function shakeScreen() { if (!reduceMotion()) animate($('#screen'), 'shake', 420); }
function confetti(n = 40) {
  if (reduceMotion()) return;
  const bits = ['bone', 'daisy', 'star', 'butterfly', 'blossom', 'leaf'];
  for (let i = 0; i < n; i++) { const c = document.createElement('div'); c.className = 'confetti'; c.innerHTML = MeadowArt.pic(rand(bits));
    c.style.left = Math.random() * 100 + 'vw'; c.style.animationDuration = (2.2 + Math.random() * 2) + 's'; c.style.animationDelay = (Math.random() * .8) + 's';
    document.body.appendChild(c); setTimeout(() => c.remove(), 5200); }
}
/* Adds bones to the bowl, with bones flying from the element to the counter.
   also(save) makes another change in the same save, so the two can never be split by a refresh. */
function addBones(n, fromEl, label, also) {
  if (n <= 0) return;
  mutate(s => { s.bones += n; s.earned = int(s.earned) + n; const t = localDay(); s.boneDays[t] = int(s.boneDays[t]) + n; if (also) also(s); });
  const chip = $('#boneChip'); if (!chip) return;
  if (fromEl && !reduceMotion()) {
    const r = fromEl.getBoundingClientRect(), t = chip.getBoundingClientRect();
    for (let i = 0; i < Math.min(n, 8); i++) {
      const b = document.createElement('div'); b.className = 'fly'; b.innerHTML = MeadowArt.pic('bone');
      b.style.left = (r.left + r.width / 2 - 14 + (Math.random() * 40 - 20)) + 'px'; b.style.top = (r.top + r.height / 2 - 14) + 'px';
      document.body.appendChild(b);
      setTimeout(() => { b.style.transform = `translate(${t.left - r.left - r.width / 2 + 20}px, ${t.top - r.top - r.height / 2}px) scale(.6) rotate(360deg)`; b.style.opacity = '.3'; }, 30 + i * 70);
      setTimeout(() => { b.remove(); animate(chip, 'bump', 450); sfx.coin(); }, 850 + i * 70);
    }
    const f = document.createElement('div'); f.className = 'float-plus'; f.innerHTML = `+${n} ${boneSVG()}${label ? ' ' + esc(label) : ''}`;
    f.style.left = (r.left + r.width / 2 - 30) + 'px'; f.style.top = (r.top - 10) + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 1100);
  } else { animate(chip, 'bump', 450); sfx.coin(); }
}

/* Drag or tap, with pointer events (mouse, touch and pen). For worlds that drag tiles. */
function draggable(el, { onTap, onDrop, dropSel, ignore }) {
  // VoiceOver and keyboards: anything you can drag is also a button you can tap (17 November 2026)
  if (!/^(BUTTON|A|INPUT)$/.test(el.tagName) && !el.hasAttribute('role')) { el.setAttribute('role', 'button'); if (!el.hasAttribute('tabindex')) el.tabIndex = 0; }
  let tapped = 0; // a finger tap already ran onTap: ignore the click that follows it
  if (onTap) {
    el.addEventListener('click', () => { if (Date.now() - tapped > 700) onTap(); });
    el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && el.getAttribute('role') === 'button') { e.preventDefault(); onTap(); } });
  }
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || (ignore && e.target.closest(ignore))) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, r = el.getBoundingClientRect(), offX = sx - r.left, offY = sy - r.top;
    let ghost = null, hover = null;
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    const move = ev => {
      if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
        ghost = el.cloneNode(true); ghost.classList.add('drag-ghost'); ghost.classList.remove('snap', 'glow');
        ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px'; document.body.appendChild(ghost);
        el.classList.add('dragging'); sfx.pick();
      }
      if (ghost) {
        ghost.style.left = (ev.clientX - offX) + 'px'; ghost.style.top = (ev.clientY - offY) + 'px';
        const under = document.elementFromPoint(ev.clientX, ev.clientY), t = under && under.closest(dropSel);
        if (t !== hover) { hover && hover.classList.remove('drop-hover'); hover = t; hover && hover.classList.add('drop-hover'); }
      }
    };
    const up = ev => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      hover && hover.classList.remove('drop-hover');
      tapped = Date.now(); // the click after a finger tap or a drag is not a second tap
      if (ghost) {
        ghost.remove(); el.classList.remove('dragging');
        if (ev.type === 'pointerup') { const under = document.elementFromPoint(ev.clientX, ev.clientY); onDrop && onDrop(under && under.closest(dropSel)); }
      } else if (ev.type === 'pointerup') onTap && onTap();
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  });
}

/* =========================================================
   PAGE FRAME: top bar, meadow, screens, modal
   ========================================================= */
let GAME = null;   // the game this page is showing (from startGame)
// the back arrow on the wooden signs (the same one the maps, the shop and the journal draw)
const CHEVRON = '<svg class="chev" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M7 -8 L-5 0 L7 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let G = null;      // the level being played
let streak = 0;    // right answers in a row without Bonnie's help; 5, 10, 15… pay streak bones (RULES.streakBones)
/* How hot the streak is: 0 below 3 in a row, 1 from 3, 2 from 5, 3 from 10. The top bar's flame grows with it. */
const heatOf = n => (n >= 10 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0);
const STREAK = { pays: true }; // the older bones tests set pays = false, so they check the v1.1 rules on their own

function addStyle(css, id) {
  if (id && document.getElementById(id)) return;
  const st = document.createElement('style'); if (id) st.id = id; st.textContent = css; document.head.appendChild(st);
}
function show(html) {
  if (document.body.classList.contains('in-level')) { // leaving a level: the streak and bones go back to the top bar
    document.body.classList.remove('in-level'); delete document.body.dataset.place;
    const hud = $('.hud'), at = $('#shopBtn');
    if (hud) ['#streakChip', '#boneChip'].forEach(c => { if ($(c)) hud.insertBefore($(c), at); });
  }
  hush(); const s = $('#screen'); s.innerHTML = html; window.scrollTo(0, 0); return s; }
function renderHud() {
  if (!GAME || !$('#boneNum')) return;
  $('#boneNum').textContent = S.bones;
  const title = GAME.walk ? GAME.title : `${nameOf()}'s ${GAME.title}`;
  // the player's name is its own part, so a phone can leave it out of the slim top bar
  $('#appTitle').innerHTML = GAME.walk ? esc(title) : `<span class="who">${esc(nameOf())}'s </span>${esc(GAME.title).replace(/^Meadow /, '<span class="mw">Meadow </span>')}`; document.title = title;
  $('#streakNum').textContent = streak;
  const chip = $('#streakChip'), heat = heatOf(streak);
  chip.classList.toggle('hot', heat > 0); chip.dataset.heat = heat;
}
function applyTheme() {
  document.body.dataset.theme = (S && S.theme) || 'day';
  // remembered for js/first-paint.js, which paints the next page in this colour before anything else
  try { localStorage.setItem('meadow-paint', document.body.dataset.theme); } catch (e) {}
  let st = document.getElementById('bonnie-coat');
  if (!st) { st = document.createElement('style'); st.id = 'bonnie-coat'; document.head.appendChild(st); }
  st.textContent = `body, body .mm { ${coatVars(coatOf(S && S.coat))} }`;
}
function refreshBonnies() { $$('.bonnie').forEach(b => { if (!b.closest('.hatprev')) b.innerHTML = bonnieSVG(); }); }

function modal(inner, onAction) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="card modal" role="dialog" aria-modal="true" tabindex="-1">${inner}</div>`;
  document.body.appendChild(bg);
  // VoiceOver reads the card's heading as its name, and starts inside the card (a box to type in is focused by its caller)
  const card = bg.firstElementChild, h = card.querySelector('h1, h2, h3');
  if (h) { h.id = h.id || 'modal-h-' + Date.now(); card.setAttribute('aria-labelledby', h.id); }
  setTimeout(() => { if (bg.isConnected && !card.contains(document.activeElement)) try { card.focus({ preventScroll: true }); } catch (e) {} }, 0);
  bg.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const keep = onAction ? onAction(b.dataset.a, bg) : false; if (keep !== true) bg.remove(); });
  return bg;
}
/* A button a grown-up has to hold for 3 seconds (letting go early resets it). */
const holdBtn = label => `<button class="btn hold" type="button" data-hold data-label="${esc(label)}"><span class="fill"></span><span class="lbl">${esc(label)}</span></button>`;
function wireHold(root, onDone) {
  let el = null, t = null;
  const cancel = () => { if (!el) return; clearTimeout(t); el.classList.remove('holding'); $('.lbl', el).textContent = el.dataset.label; el = null; };
  root.addEventListener('pointerdown', e => {
    const h = e.target.closest('[data-hold]'); if (!h) return;
    e.preventDefault(); cancel(); el = h;
    try { h.setPointerCapture(e.pointerId); } catch (_) {}
    h.classList.add('holding'); $('.lbl', h).textContent = 'Keep holding…';
    t = setTimeout(() => { const x = el; el = null; if (x) x.classList.remove('holding'); onDone(); }, 3000);
  });
  root.addEventListener('pointerup', cancel); root.addEventListener('pointercancel', cancel);
  root.addEventListener('contextmenu', e => { if (e.target.closest('[data-hold]')) e.preventDefault(); });
}

/* =========================================================
   HOME (pick a world) and WORLD MAP (pick a level)
   ========================================================= */
/* The shop's hello: the bone bowl explained until something has been bought, then a shorter one (the same all visit) */
let shopHi = null;
function shopHello() {
  const s = S || load(), fresh = !s.redeemed.length && !s.owned.hats.length && s.owned.themes.length < 2 && s.owned.coats.length < 2;
  return fresh ? LINES.shopWelcome : (shopHi = shopHi || rand(LINES.shopBack));
}
function shopTip() {
  setTimeout(() => { if (!G && tipAt('shop', $('#shopBtn'))) whenQuiet(() => { if (!G) say(LINES.tipShop); }); }, 400);
}
function homeScreen() {
  G = null; shopTip(); music().screen('map');
  const greet = fmt(rand(GAME.greets));
  const ws = visibleWorlds(GAME.subject);
  show(`
    <div class="card hero">
      ${bonnieHTML('big', 'homeBonnie')}
      <div>
        <h1>${esc(nameOf())}'s ${esc(GAME.title)}</h1>
        <p id="homeSay">${esc(greet)}</p>
        <p class="note" style="font-family:var(--font-ui);margin-top:8px">Tap Bonnie to tickle her! ${MeadowArt.pic('paw')}</p>
      </div>
    </div>
    <div class="worlds">
      ${ws.map((w, i) => { const s = worldStars(w), max = w.levels.length * 3; return `
        <button class="card world-card" data-w="${esc(w.id)}">
          ${s === max ? '<span class="ribbon">MASTERED</span>' : ''}
          <div class="wicon" style="background:${w.tint || '#F4ECDC'}">${MeadowArt.icon(w.icon || 'daisy')}</div>
          <h3>World ${i + 1}: ${esc(w.name)}</h3>
          <div class="sub">${esc(w.tag || w.blurb || '')}</div>
          ${ws.some(x => x.year !== w.year) ? `<div class="note">Year ${w.year}</div>` : ''}
          <div class="wstars">${MeadowArt.pic('star')} ${s} / ${max}</div>
          ${paidLevel(w, FREE_LEVELS) && w.levels.length > FREE_LEVELS ? '<div class="free-note">Level 1 is free to play</div>' : ''}
        </button>`; }).join('') || '<p class="note on-bg">No worlds to show yet.</p>'}
    </div>
    <div class="home-actions">
      <button class="btn green" id="goShop">${MeadowArt.pic('basket')} Bone Shop</button>
      <button class="btn ghost" id="goParent">${MeadowArt.pic('lock')} Grown-ups</button>
    </div>`);
  const hb = $('#homeBonnie');
  hb.onclick = () => { const t = tickle(hb); $('#homeSay').textContent = t; say(t, { pitch: 1.4 }); };
  $$('.world-card').forEach(b => b.onclick = () => { sfx.pop(); worldScreen(b.dataset.w); });
  $('#goShop').onclick = () => shopScreen({ welcome: true });
  $('#goParent').onclick = () => openGrownUps();
  setTimeout(() => say(greet), 250);
}

function worldScreen(id) {
  shopTip(); music().screen('levels');
  G = null;
  const w = worldById(id); if (!w) return homeScreen();
  show(`
    <div class="card map">
      <div class="map-head">
        <button class="icon-btn" id="back">‹ Worlds</button>
        <div style="font-size:2.4rem">${MeadowArt.icon(w.icon)}</div>
        <h2>${esc(w.name)}</h2>
      </div>
      ${w.intro ? `<p class="world-intro">${w.intro}</p>` : ''}
      <div class="path">
        ${w.levels.map((L, l) => { const paid = paidLevel(w, l), un = !paid && levelUnlocked(w, l), st = starsOf(w, L); return `
          <button class="stone ${paid ? 'paid' : un ? '' : 'locked'}" data-l="${l}" ${un ? '' : 'aria-disabled="true"'}
            aria-label="${esc(`Level ${l + 1}: ${L.name}. ${isBoss(w, l) ? `Showdown with ${CROAK}${bossWon(w.id) ? ', beaten' : ''}! ` : ''}${L.blurb ? L.blurb + '. ' : ''}${paid ? 'In the full game: ask a grown-up.' : !un ? 'Locked: finish the level before it first.' : playedLevel(w, L) ? plural(st, 'star') + '.' : 'New!'}`.replace(/([?!.])\. /g, '$1 '))}">
            <div class="num" style="background:${w.color || 'var(--leaf-dark)'};background:color-mix(in srgb,${w.color || 'var(--leaf-dark)'} 78%,#000)">${paid ? '<span class="padlock" aria-hidden="true"><i></i></span>' : un ? l + 1 : MeadowArt.pic('lock')}</div>
            <div><div class="lt">Level ${l + 1}: ${esc(L.name)}${isBoss(w, l) ? ` <span class="boss-tag">Showdown!</span>` : ''}</div>
            ${L.blurb ? `<div class="lb">${esc(L.blurb)}${L.eg ? ` <span class="eg">${esc(L.eg)}</span>` : ''}</div>` : ''}
            ${playedLevel(w, L) ? `<div class="ls" aria-label="${plural(st, 'star')}">${MeadowArt.pic('star').repeat(st)}${MeadowArt.pic('star-off').repeat(3 - st)}</div>` : paid ? '<div class="new-badge full">Full game</div>' : un ? '<div class="new-badge">New!</div>' : ''}</div>
          </button>`; }).join('')}
      </div>
    </div>`);
  $('#back').onclick = homeScreen;
  $$('.stone').forEach(b => b.onclick = () => {
    const l = +b.dataset.l;
    if (paidLevel(w, l)) { sfx.wrong(); animate(b, 'bad', 450); paidModal(w); return; }
    if (!levelUnlocked(w, l)) { sfx.wrong(); animate(b, 'bad', 450); say(LINES.locked); return; }
    sfx.pop(); startLevel(w.id, w.levels[l].id);
  });
}

/* =========================================================
   PLAYING A LEVEL
   ========================================================= */
function hintNames(w) { return w.hintNames || DEFAULT_HINTS; }
/* The help tier from which a question counts as "helped" for stars.
   Words: Bonnie shows the answer (tier 4). Maths sets helpFrom: 2 (step card or glowing buttons). */
function helpFrom(w) { return w.helpFrom || hintNames(w).length; }
function tierNames(w) { return w.tierNames || ['On their own', ...hintNames(w)]; }

function startLevel(worldId, levelId, via = 'map') {
  const w = worldById(worldId), li = w ? w.levels.findIndex(L => L.id === levelId) : -1;
  if (li < 0) return homeScreen();
  if (paidLevel(w, li)) { worldScreen(w.id); if (via === 'next') paidModal(w); return; } // "Next level" after the free one
  const L = w.levels[li];
  music().screen(isBoss(w, li) ? 'boss' : 'level'); // quiet while a child answers questions, except in a showdown with Captain Croak
  recordStart(keyOf(w, L), via);
  const count = L.count || (L.seq && L.seq.length) || w.perLevel || (L.items ? 6 : 8);
  const key = keyOf(w, L);
  S = load();
  // Bones v1.1: decided now, for the whole run. A normal run is only counted when it pays its first answer bone.
  const extra = runsToday(S, key) >= RULES.NORMAL_RUNS_PER_DAY;
  G = { w, L, li, key, i: 0, count, items: L.items ? shuffle(L.items).slice(0, count) : null,
    mistakes: 0, helps: 0, answerBones: 0, askBones: 0, asked: false, tiers: tierNames(w).map(() => 0), eased: 0, done: false,
    extra, counted: false, extraBones: 0, streakBones: 0, boss: isBoss(w, li) ? { left: 0 } : null };
  G.count = G.items ? G.items.length : count;
  if (G.boss) G.boss.left = G.count; // Boss levels (1.2): one notch on Captain Croak's bar for each question
  // maths warm-ups: 2 easy questions of this level's own types first; they don't count for stars
  G.warmN = !G.items && w.warmUps && S.settings.warmUps ? 2 : 0; G.warm = 0;
  G.warmTypes = L.seq ? shuffle([...new Set(L.seq)]).slice(0, 2) : [];
  while (G.warmTypes.length < G.warmN) G.warmTypes.push(L.seq ? G.warmTypes[0] : undefined);
  G.teachAt = !G.items && w.teach && S.settings.teachBonnie ? teachAt(G.count) : -1; G.taught = false;
  const full = w.layout === 'full';
  show(`
    <div class="game-top${G.boss ? ' boss-on' : ''}">
      <button class="icon-btn wood-tag" id="back" aria-label="Back to the map">${CHEVRON}<span>Map</span></button>
      <div class="gt">${MeadowArt.icon(w.icon)} ${esc(w.name).replace(/^The /, '<span class="gt-the">The </span>')}<span class="gt-lv"> · Level ${li + 1}</span></div>
      ${extra ? '<div class="chip extra" id="extraChip" title="Plays after the first 2 today: no bones per answer, 3 bonus bones for finishing">' + MeadowArt.pic('target') + ' Extra practice</div>' : ''}
      <div class="pips" id="pips" aria-hidden="true"></div>
      ${G.boss ? bossBarHTML() : ''}
      <div class="wood-chips" id="levelChips"></div>
    </div>
    <div class="game-main ${full ? 'full' : ''}">
      <section class="card play-card" id="area"></section>
      ${full ? '' : dockHTML(w)}
    </div>`);
  // (2026-12 nav bars) in a level the page's top bar is hidden, so there's no home or shop to tap by mistake mid-question:
  // the streak and the bones sit at the end of this row instead, and ← Map asks first
  document.body.classList.add('in-level'); document.body.dataset.place = w.id; // the world's own place stands behind its questions (js/meadow-backdrop.js)
  ['#streakChip', '#boneChip'].forEach(c => { if ($(c)) $('#levelChips').appendChild($(c)); });
  $('#back').onclick = () => stopLevel(() => worldScreen(w.id));
  if (!full) { $('#gameBonnie').onclick = askBonnie; $('#askBtn').onclick = askBonnie; }
  if (G.boss) { renderBoss(); if (BOSS.intro) bossIntro(nextQuestion); else nextQuestion(); } // Captain Croak's challenge first
  else nextQuestion();
}
/* Teach Bonnie in a maths level: which question (from the 2nd on) asks for one, or -1 for none (about half of levels).
   If that question can't be one (it isn't a single number answer), the next ones are asked instead. */
function teachAt(count) { return count > 1 && Math.random() < TEACH_LEVEL_CHANCE ? 1 + Math.floor(Math.random() * (count - 1)) : -1; }
const TEACH_LEVEL_CHANCE = 0.5;
/* Bonnie beside the question, with Ask Bonnie and the hint ladder (worlds that aren't full width). */
function dockHTML(w) {
  return `<aside class="card dock">
        <div class="bubble" id="bubble" aria-live="polite"></div>
        ${bonnieHTML('', 'gameBonnie')}
        <button class="btn small green" id="askBtn">${MeadowArt.pic('paw-light')} Ask Bonnie</button>
        <div class="ladder" title="Hint ladder" aria-hidden="true"><span>Hints</span>${hintNames(w).map((_, i) => `<span class="rung" data-r="${i + 1}">${i + 1}</span>`).join('')}</div>
      </aside>`;
}
function renderPips() {
  if (G && G.walk && $('#walkTrack')) return renderPath();
  if (!G || !$('#pips')) return;
  $('#pips').innerHTML = Array.from({ length: G.count }, (_, i) => `<span class="pip ${i < G.i ? 'done' : i === G.i && !G.qWarm ? 'now' : ''}"></span>`).join('');
  $$('.rung').forEach(r => r.classList.toggle('on', +r.dataset.r <= G.tier));
}
function bubble(text, speak = true) {
  const b = $('#bubble'); if (!b) return;
  b.innerHTML = text; animate(b, 'pop', 350);
  if (speak) say(b.textContent);
  revealOnPhone(b);
}
/* Phones (16 November 2026): Bonnie's card sits under the question, so when she answers a tap ("Not quite!", a clue)
   the page scrolls just far enough to show her words. Only for a tap on the question now showing (not the line she
   says as a question appears), and never if it would push a glowing answer off the top. Each new question starts at
   the top of the page again. */
const phone = () => typeof matchMedia === 'function' && matchMedia('(max-width:560px)').matches;
let lastTap = 0;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', () => { lastTap = Date.now(); }, true);
function revealOnPhone(el) {
  if (!el || !phone() || !G || !(lastTap > (G.shownAt || 0))) return;
  // the maths keys can be fixed along the bottom of a phone screen: what is behind them can't be seen
  const keys = document.querySelector('#controls'), under = keys && getComputedStyle(keys).position === 'fixed' ? keys.getBoundingClientRect().height : 0;
  const r = el.getBoundingClientRect(), down = r.bottom - (innerHeight - under);
  if (down <= 0 && r.top >= 0) return;
  const glow = $('#area .glow, #area .spot');
  if (down > 0 && glow && glow.getBoundingClientRect().top - down < 0) return;
  el.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
}
function questionShown() { if (!G) return; G.shownAt = Date.now(); if (phone() && window.scrollY > 0) window.scrollTo(0, 0); }
/* Run fn after ms, once Bonnie has finished talking, if the same question is still on screen. */
function later(fn, ms = 0) { const g = G, i = G && G.i; setTimeout(() => whenQuiet(() => { if (G && G === g && G.i === i && !G.busy) fn(); }), ms); }

function nextQuestion() {
  if (!G) return;
  if (G.step) return G.step(); // the Big Quiz, and looking at its missed questions (js/meadow-quiz.js)
  if (G.walk) return walkStep();
  if (G.i >= G.count) return finishLevel();
  questionShown();
  if (G.boss && $('#bossSay')) $('#bossSay').hidden = true; // Captain Croak's words never cover a new question
  const warm = G.warm < G.warmN;
  Object.assign(G, { tier: 0, qTier: 0, busy: false, hints: [], qWarm: warm });
  renderPips();
  const eased = warm || learner.rung < 0;
  // fresh: the first question of the run (a world can start its "no repeats" list again)
  const q = G.items ? G.items[G.i] : warm
    ? G.L.make({ eased: true, warm: true, fresh: G.warm === 0, index: G.warm, count: G.warmN, level: G.L, world: G.w, type: G.warmTypes[G.warm] })
    : G.L.make({ eased, fresh: G.i === 0 && !G.warmN, index: G.i, count: G.count, level: G.L, world: G.w, type: G.L.seq ? G.L.seq[G.i] : undefined,
      teach: !G.taught && G.teachAt > 0 && G.i >= G.teachAt });
  if (q && q.teach) G.taught = true;
  G.q = q; G.qEased = !G.items && !warm && eased;
  (G.L.play || G.w.play)(q, ctx());
  if (G.extra && G.i === 0 && G.warm === 0) bubble(esc(fmt(LINES.extraPractice)));
  if (warm && G.warm === 0 && !G.extra) say(LINES.warmUp);
}
/* What a world's play() gets, besides the Meadow API. */
function ctx() {
  const warm = !!G.qWarm;
  return { area: $('#area'), world: G.w, level: G.L, index: warm ? G.warm : G.i, count: warm ? G.warmN : G.count, eased: G.qEased, q: G.q,
    warm, first: warm ? G.warm === 0 : G.i === 0 && !G.warmN, walk: !!(G.walk || G.quiz), quiz: !!G.quiz,
    bubble, later, hints: list => { G.hints = list || []; } };
}
/* Bonnie's help ladder. A world can take over with onAsk(ctx) (Maths does). */
function askBonnie() {
  if (!G || G.busy || G.done || G.quiz) return;
  const bon = $('#gameBonnie');
  animate(bon, 'wiggle', 600);
  if (G.w.onAsk) G.w.onAsk(ctx());
  else {
    const names = hintNames(G.w);
    if (G.tier >= names.length) { bubble(fmt(LINES.shownAll)); return; }
    const t = G.tier + 1, fn = G.hints[t - 1], txt = fn ? fn() : '';
    helped(t);
    bubble(`<b>${names[t - 1]}</b> ${txt}`);
  }
  askedBonnie(bon);
}
function askedBonnie(el) {
  if (!G || G.asked) return;
  G.asked = true; G.askBones += RULES.ASK_BONES;
  addBones(RULES.ASK_BONES, el || $('#gameBonnie') || $('#area'), 'for asking!');
}
/* Bonnie's help for this question reached this tier. */
function helped(tier) {
  if (!G) return;
  G.tier = Math.max(G.tier, tier); G.qTier = Math.max(G.qTier, tier);
  renderPips();
}
function correct(el, opts = {}) {
  if (!G || G.busy || G.done) return false;
  if (G.quiz) return G.quiz.answer(true); // the Big Quiz: no praise, stars or bones until the end
  G.busy = true;
  const wasHelped = G.qTier >= helpFrom(G.w);
  if (!G.qWarm && !G.walk) { // warm-ups and walks don't count for stars, the help log or the quiet easing
    if (wasHelped) G.helps++;
    G.tiers[Math.min(G.qTier, G.tiers.length - 1)]++;
    if (G.qEased) G.eased++;
    learner.note(wasHelped);
  }
  sfx.correct(); shakeScreen();
  let streakBones = 0;
  if (!wasHelped) { // Bigger streaks (1.2): a banner and a sound at 3, 5, 10, 15…, and streak bones from 5 (not in extra practice)
    streak++;
    streakBones = G.extra || !STREAK.pays ? 0 : RULES.streakBones(streak);
    const plus = streakBones ? ` <span class="banner-plus">+${streakBones} ${boneSVG()}</span>` : '';
    if (streak === 3) { banner(MeadowArt.pic('flame') + ' 3 in a row!'); sfx.streak(1); }
    else if (streak === 5) { banner(`${MeadowArt.pic('star')} 5 in a row! Super streak!${plus}`); sfx.streak(2); }
    else if (streak > 5 && streak % 5 === 0) { banner(`${MeadowArt.pic('rocket')} ${streak} in a row! Unstoppable!${plus}`); sfx.streak(3); }
    if (streak >= 3 && (streak === 3 || streak === 5 || streak % 5 === 0)) { const f = $('#streakChip .flame'); if (f) animate(f, 'flare', 700); }
  }
  if (!G.extra) { // extra practice runs pay at the end instead
    const first = !G.counted, key = G.key;
    G.counted = true;
    G.answerBones += RULES.ANSWER_BONES;
    // the first answer bone uses up one of today's normal runs, in the same save as the bone
    addBones(RULES.ANSWER_BONES, el || $('#area'), '', first ? s => { const d = rollDay(s); d.normalRuns[key] = (d.normalRuns[key] || 0) + 1; } : null);
  }
  if (streakBones) { G.streakBones = (G.streakBones || 0) + streakBones; addBones(streakBones, $('#streakChip') || el || $('#area'), 'streak!'); }
  renderHud();
  const bon = $('#gameBonnie'); animate(bon, 'happy', 550); hearts(bon, 'star', 3);
  const praise = opts.praise != null ? fmt(opts.praise) : wasHelped ? fmt(LINES.watched) : fmt(rand(G.w.praise || LINES.praise));
  bubble(esc(praise), false);
  say((opts.sayFirst ? opts.sayFirst + '! ' : '') + praise);
  const croak = G.walk ? null : bossHit(); // Boss levels (1.2): a notch off Captain Croak's bar, and his line after Bonnie's
  if (croak) { croakSay(croak, { quiet: true }); const g = G, i = G.i; whenQuiet(() => { if (G === g && G.i === i) croakSay(croak, { bubble: null }); }); } // his words at once, his voice after Bonnie's
  if (opts.auto !== false) { // move on once Bonnie has finished her well-done (and at least 1.6s, or opts.hold: a dig's treasure stays a little longer)
    const round = G, i = G.i, t0 = Date.now();
    const go = () => setTimeout(() => { if (G === round && G.i === i) next(); }, Math.max(500, (opts.hold || 1600) - (Date.now() - t0)));
    whenQuiet(() => (croak ? whenQuiet(go) : go())); // after Captain Croak too, when he speaks
  }
  return true;
}
/* Go to the next question (after correct() with auto:false). */
function next() { if (!G || G.done) return; if (G.inDig) { G.inDig = false; G.dig.done = true; } else if (G.qWarm) G.warm++; else G.i++; nextQuestion(); }
/* For worlds: is a right answer being celebrated (or the level over)? */
function isBusy() { return !G || G.busy || G.done; }
/* For worlds: the question being played. helped: Bonnie's help has reached the level that counts as help. */
function round() { return G ? { index: G.qWarm ? G.warm : G.i, count: G.qWarm ? G.warmN : G.count, warm: !!G.qWarm, tier: G.qTier, helped: G.qTier >= helpFrom(G.w), busy: G.busy } : null; }
function wrong(msg, opts = {}) {
  if (!G || G.busy || G.done) return;
  if (G.quiz) { G.quiz.answer(false); return; } // the Big Quiz: the first answer counts, and no hint
  if (G.walk) return walkWrong(opts);
  if (!G.qWarm) G.mistakes++; // a warm-up mistake doesn't count
  streak = 0; renderHud(); sfx.wrong();
  animate($('#gameBonnie'), 'wiggle', 600);
  if (!opts.quiet) bubble(fmt(msg || rand(LINES.oops))); // msg may contain <b> (worlds escape their own words)
  if (!G.qWarm && tipAt('ask', $('#askBtn') || $('#mmAsk'))) { const g = G; setTimeout(() => whenQuiet(() => { if (G === g && !G.done) say(LINES.tipAsk); }), 300); }
}

/* The daily visitor (1.3, js/meadow-visitors.js): finishing a level or a walk brings today's out of the bush. Their
   card shows once Bonnie has finished talking, then a new rank's. If another level has started by then it waits: for the
   next ending, or the Clubhouse. */
const visitors = () => window.Meadow && window.Meadow.visitors;
function endCards() {
  const V = visitors();
  if (!V || !V.due()) { rankCheck(); return; }
  setTimeout(() => whenQuiet(() => { if (!(G && !G.done) && !$('.parent') && V.due()) V.reveal({ onClose: rankCheck }); }), 1500);
}
function finishLevel() {
  if (!G || G.done) return;
  G.done = true; G.busy = true; hush();
  if (G.boss) music().screen('level'); // the showdown's music fades out, so the fanfare has the moment to itself
  if (visitors()) visitors().meet();
  const { w, L, li, key } = G;
  const stars = RULES.starsFor({ mistakes: G.mistakes, helps: G.helps });
  let prev = 0;
  mutate(s => { prev = s.stars[key] || 0; s.stars[key] = Math.max(prev, stars); s.logs[key] = { tiers: G.tiers, eased: G.eased, when: todayGB() };
    if (stars > prev) s.starLog.push({ key, from: prev, to: stars, day: localDay() }); });
  const bonus = RULES.starBonus(stars, prev), newStars = Math.max(0, stars - prev);
  if (G.extra) { G.extraBones = RULES.EXTRA_RUN_BONES; addBones(G.extraBones, $('#area'), 'extra practice!'); }
  if (bonus) addBones(bonus, $('#area'), 'star bonus!');
  const boss = G.boss ? bossWin(w) : null; // Boss levels (1.2): Captain Croak is beaten
  if (boss && boss.bones) addBones(boss.bones, $('#boss') || $('#area'), 'Croak’s treasure!');
  confetti(boss ? 70 : 40); sfx.fanfare();
  const hasNext = li < w.levels.length - 1;
  const msg = fmt(LINES.finish[stars]);
  const extra = bonus ? '' : prev >= 3 ? LINES.already3 : LINES.stillBest[prev] || '';
  const total = G.answerBones + (G.streakBones || 0) + G.askBones + G.extraBones + bonus + (boss ? boss.bones : 0);
  const parts = [G.extra ? `${G.extraBones} extra practice bones` : `${G.answerBones} for answers`];
  if (G.streakBones) parts.push(`${G.streakBones} streak bonus`);
  if (G.askBones) parts.push(`${G.askBones} for asking Bonnie`);
  parts.push(bonus ? `${bonus} star bonus (${plural(newStars, 'new star')})` : 'no star bonus this time');
  if (boss && boss.bones) parts.push(`${boss.bones} for beating ${CROAK}`);
  const croakLine = boss ? bossLine('beaten') : '';
  modal(`
    ${boss ? `<div class="boss-end">${bonnieHTML('', 'endBonnie')}<span class="boss-croak" id="endCroak" aria-hidden="true">${croakSVG('busted')}</span></div>
    <p class="boss-kicker">Level complete!</p>
    <h2>You beat ${CROAK}!</h2>
    <p class="boss-line" id="endCroakSay">“${esc(croakLine)}”</p>
    ${boss.first ? '<span class="boss-stamp">New stamp in your journal!</span>' : ''}` : `${bonnieHTML('', 'endBonnie')}
    <h2>Level complete!</h2>`}
    <div class="stars-big" aria-label="${plural(stars, 'star')}">${[0, 1, 2].map(i => `<span class="${i < stars ? 'on' : 'off'}" style="animation-delay:${.2 + i * .25}s">${MeadowArt.pic(i < stars ? 'star' : 'star-off')}</span>`).join('')}</div>
    <p>${esc(msg)}</p>
    ${extra ? `<p class="kind">${esc(extra)}</p>` : ''}
    <p class="earned"><b>${boneSVG()} ${total} bones</b> earned this level!</p>
    <p class="note">${parts.join(' · ')}</p>
    <div class="btns">
      ${hasNext ? '<button class="btn green" data-a="next">Next level</button>' : ''}
      <button class="btn ghost" data-a="again">Play again</button>
      <button class="btn ghost" data-a="map">${esc(w.name)}</button>
    </div>`, a => {
    if (a === 'next') startLevel(w.id, w.levels[li + 1].id, 'next');
    else if (a === 'again') startLevel(w.id, L.id, 'again');
    else worldScreen(w.id);
  });
  const eb = $('#endBonnie'); eb.style.margin = boss ? '0' : '0 auto'; animate(eb, 'happy', 600);
  const bonnieSays = () => say([msg, extra, G.extra ? LINES.extraDone : ''].filter(Boolean).join(' '));
  if (boss) { if (!reduceMotion()) animate($('#endCroak'), 'boss-hit', 600); croakSay(croakLine, { bubble: null }); const g = G; whenQuiet(() => { if (G === g && $('#endBonnie')) bonnieSays(); }); }
  else bonnieSays();
  endCards(); // today's visitor, then a new rank: their cards once Bonnie has finished
}

/* =========================================================
   BONNIE'S WALK: 5 quick questions, English and maths mixed
   Nothing can be failed: no stars, no mistakes counted, and a wrong answer
   just moves Bonnie's help up a rung until the answer is found.
   Bones follow v1.1 under the id walk/daily: the first 2 walks a day pay
   1 per right answer and a walk bonus; later walks pay 3 for finishing.
   ========================================================= */
const WALK_KEY = 'walk/daily';
const WALK_MIXES = { gentle: 'EMEME', even: 'MEMEM', more: 'MMEMM' };
const WALK_MIX_NAMES = { gentle: 'Gentle: 3 English, 2 maths', even: 'Even: 2 English, 3 maths', more: 'More maths: 1 English, 4 maths' };
const WALK_BONUS = 5;
/* Quick-tap questions only: the number pad or tap an answer (no dragging, building or breaking blocks). */
const walkable = q => !!q && ((q.kind === 'boxes' && !q.inter) || q.kind === 'choice');
/* English: any level with a star (normal difficulty); a new player gets each world's first level. */
function walkEnglishPool() {
  const ws = visibleWorlds('english').filter(w => w.walk !== false);
  const ok = L => Array.isArray(L.items) && L.items.length;
  const starred = ws.flatMap(w => w.levels.filter(L => ok(L) && starsOf(w, L) > 0).map(L => ({ w, L })));
  return starred.length ? starred : ws.filter(w => ok(w.levels[0])).map(w => ({ w, L: w.levels[0] }));
}
/* Maths: the first 2 levels of each world, plus any level with a star (Captain's Cove has walk: false). */
function walkMathsPool() {
  return visibleWorlds('maths').filter(w => w.walk !== false)
    .map(w => ({ w, levels: w.levels.filter((L, i) => typeof L.make === 'function' && (i < 2 || starsOf(w, L) > 0)) })).filter(x => x.levels.length);
}
/* An easy, quick-tap question from this maths level, or null if it has none. */
function walkMaths(w, L, teach = false) {
  const types = L.seq ? shuffle([...new Set(L.seq)]) : [undefined];
  const mk = (type, tb) => L.make({ eased: true, walk: true, fresh: true, index: 0, count: 1, level: L, world: w, type, teach: tb });
  // teach: a Teach Bonnie question if this level can make one, otherwise a normal one
  if (teach && w.teach) for (const type of types) for (let n = 0; n < 3; n++) { const q = mk(type, true); if (walkable(q) && q.teach) return q; }
  for (const type of types) for (let n = 0; n < 5; n++) { const q = mk(type, false); if (walkable(q)) return q; }
  return null;
}
/* Has he finished a walk before? (The very first walk stays simple: no Teach Bonnie.) */
const walkedBefore = () => !!(S.walks.last || Object.keys(S.walks.days).length);
/* The 5 stops: [{ w, L, q }] in the order of the mix. */
function planWalk() {
  const mix = WALK_MIXES[S.settings.walkMix] || WALK_MIXES.gentle;
  const needM = [...mix].filter(c => c === 'M').length;
  // maths: one level from each world in turn, starting after the world the last walk started with
  let worlds = walkMathsPool();
  const at = worlds.findIndex(x => x.w.id === S.walks.topic);
  if (at >= 0) worlds = [...worlds.slice(at + 1), ...worlds.slice(0, at + 1)];
  const maths = [], used = new Set();
  // Teach Bonnie: one maths stop, chosen at random (if that level can't make one, the next maths stop tries)
  let teachFrom = S.settings.teachBonnie && walkedBefore() && needM ? Math.floor(Math.random() * needM) : Infinity, taught = false;
  for (let lap = 0; lap < 3 && maths.length < needM; lap++) for (const x of worlds) {
    if (maths.length >= needM) break;
    for (const L of shuffle(x.levels)) {
      if (used.has(keyOf(x.w, L))) continue;
      const q = walkMaths(x.w, L, !taught && maths.length >= teachFrom); if (!q) continue;
      if (q.teach) taught = true;
      used.add(keyOf(x.w, L)); maths.push({ w: x.w, L, q }); break;
    }
  }
  // the chosen stop's level had no single-number questions: try the earlier stops' levels
  for (let i = 0; !taught && teachFrom < Infinity && i < maths.length; i++) {
    const m = maths[i], q = walkMaths(m.w, m.L, true);
    if (q && q.teach) { m.q = q; taught = true; }
  }
  // English: different levels where possible, and never the same question twice
  const eng = shuffle(walkEnglishPool()), seen = new Set();
  let e = 0;
  const english = () => {
    if (!eng.length) return null;
    const { w, L } = eng[e++ % eng.length];
    const fresh = L.items.filter(it => !seen.has(it)), item = rand(fresh.length ? fresh : L.items);
    seen.add(item); return { w, L, q: item };
  };
  const plan = [];
  for (const c of mix) plan.push((c === 'M' ? maths.shift() : english()) || english() || maths.shift());
  return plan.filter(Boolean);
}
/* ---------- The dig: a surprise detour on some walks ----------
   From the second walk on, about one walk in two, Bonnie sniffs something between two stops and runs off the path.
   Three dirt mounds and one quick question: dig the mound with the answer to find treasure. A wrong mound turns up
   an old sock and Bonnie's help goes up a rung, as on any walk question. It's a bonus, not one of the 5 stops.
   Everything Bonnie says here has no numbers in it, so it's all recorded in her own voice. */
const DIG = {
  chance: .5,
  intro: ["Sniff sniff! I can smell treasure, {N}! Which mound should I dig?", "Ooh, wait! Something's buried here! Let's go off the path!", "Woof! A secret dig spot! Help me pick the right mound, {N}!"],
  ask: 'Dig the mound with the answer!',
  rhymeAsk: w => `Which mound rhymes with ${w}?`,
  // [its picture (js/meadow-art.js), what Bonnie calls it, its treasure id (Bonnie's Treasure Chest: never change an id), its name on the chest]
  treasure: [['bone', 'a golden bone', 'golden-bone', 'Golden bone'], ['tennis-ball', 'my lost ball', 'lost-ball', 'Lost ball'], ['teddy', 'a teddy bear', 'teddy-bear', 'Teddy bear'],
    ['jewel', 'a shiny jewel', 'shiny-jewel', 'Shiny jewel'], ['coin', 'a gold coin', 'gold-coin', 'Gold coin'], ['crown', 'a tiny crown', 'tiny-crown', 'Tiny crown']],
  // said after "We found …!": a first find, or one already in the chest
  newFind: 'It’s new! I’ll put it in my treasure chest!',
  again: 'Another one for my treasure chest!',
  junk: [['sock', 'an old sock'], ['boot', 'a muddy boot'], ['worm', 'a wiggly worm'], ['leaves', 'some soggy leaves']],
  found: name => `We found ${name}! Brilliant digging, {N}!`,
  oops: name => `Ha! Just ${name}!`,
  names: ['Sniff Clue', 'Paw Help', 'Watch Me!'],
  clue: {
    bond: 'Hold up the first number on your fingers. How many more fingers make ten?',
    double: 'Double means two lots the same. Add the number to itself!',
    plus10: 'Adding ten makes the tens digit one bigger. The ones stay the same!',
    take: 'Start at the big number and count back.',
    rhyme: 'Say each word out loud. Which one ends with the same sound?',
  },
  dug: 'I dug up a wrong one for you!',
  glow: 'Dig the glowing mound!',
};
const RHYMES = { bone: ['phone', 'cone', 'stone'], cat: ['hat', 'mat', 'bat'], dig: ['pig', 'wig', 'big'], ball: ['wall', 'tall', 'hall'],
  bee: ['tree', 'three', 'sea'], sun: ['fun', 'run', 'bun'], dog: ['frog', 'log', 'fog'], cake: ['lake', 'snake', 'rake'] };
/* One dig question: { kind, text (shown), answer, opts (3 mounds), ask (what Bonnie says) } */
function makeDig() {
  const r = n => Math.floor(Math.random() * n);
  // the answer and two near misses (never below 0, never the answer twice)
  const three = (ans, near) => { const s = new Set([ans]); for (const d of shuffle(near)) { if (s.size >= 3) break; if (ans + d >= 0) s.add(ans + d); } return shuffle([...s]); };
  const kind = rand(['bond', 'double', 'plus10', 'take', 'rhyme', 'rhyme']);
  if (kind === 'rhyme') {
    const keys = Object.keys(RHYMES), w = rand(keys), right = rand(RHYMES[w]);
    const others = shuffle(keys.filter(k => k !== w)).slice(0, 2).map(k => rand([k, ...RHYMES[k]]));
    return { kind, text: `Which word rhymes with <b>${w}</b>?`, answer: right, opts: shuffle([right, ...others]), ask: DIG.rhymeAsk(w) };
  }
  if (kind === 'bond') { const a = 1 + r(9); return { kind, text: `What goes with <b>${a}</b> to make <b>10</b>?`, answer: 10 - a, opts: three(10 - a, [1, -1, 2, -2]), ask: DIG.ask }; }
  if (kind === 'double') { const n = 1 + r(10); return { kind, text: `What is double <b>${n}</b>?`, answer: 2 * n, opts: three(2 * n, [1, -1, 2, -2, -n]), ask: DIG.ask }; }
  if (kind === 'plus10') { const n = 11 + r(79); return { kind, text: `<b>${n}</b> + 10 = ?`, answer: n + 10, opts: three(n + 10, [1, -1, -10, 10]), ask: DIG.ask }; }
  const a = 5 + r(6), b = 1 + r(a - 1);
  return { kind: 'take', text: `Bonnie had <b>${a}</b> bones and ate <b>${b}</b>. How many are left?`, answer: a - b, opts: three(a - b, [1, -1, 2, b]), ask: DIG.ask };
}
function playDig(q) {
  const area = $('#area');
  area.innerHTML = `<div class="dig">
    <div class="dig-head"><span class="dig-nose" aria-hidden="true">${MeadowArt.pic('nose')}</span> Bonnie smells treasure!</div>
    <p class="dig-q">${q.text}</p>
    <div class="dig-field">${q.opts.map((v, i) => `<button class="mound" type="button" data-i="${i}" aria-label="Dig here: ${esc(String(v))}">
      <span class="heap" aria-hidden="true"></span><span class="find" aria-hidden="true"></span><span class="stake">${esc(String(v))}</span></button>`).join('')}</div>
    <p class="dig-tip" role="status">Tap a mound to dig!</p>
  </div>`;
  const mounds = $$('.mound', area), rightAt = q.opts.indexOf(q.answer);
  function dig(m, right) {
    m.disabled = true; m.classList.add('dug', right ? 'treasure' : 'junk');
    const item = rand(right ? DIG.treasure : DIG.junk);
    const find = $('.find', m); find.dataset.find = item[0]; find.innerHTML = MeadowArt.pic(item[0]);
    for (let k = 0; k < 8; k++) { // clods of earth fly up
      const c = document.createElement('i'); c.className = 'clod';
      c.style.setProperty('--dx', `${Math.round(Math.random() * 140 - 70)}px`); c.style.setProperty('--dy', `${Math.round(-50 - Math.random() * 60)}px`);
      c.style.animationDelay = `${k * 30}ms`; m.appendChild(c); setTimeout(() => c.remove(), 1100);
    }
    tone(180, .08, 'sawtooth', .05); tone(140, .1, 'triangle', .08, 0, .08);
    return item;
  }
  mounds.forEach((m, i) => { m.onclick = () => {
    if (isBusy() || m.disabled) return;
    const right = i === rightAt, item = dig(m, right);
    if (right) {
      mounds.forEach(x => x.classList.remove('glow'));
      const find = keepTreasure(item[2]), extra = find.first ? DIG.newFind : DIG.again;
      // the discovery: in the dig's own tip line, so it never covers anything or holds up the walk
      const tip = $('.dig-tip', area), t = TREASURES.find(x => x.id === find.id);
      if (tip && t) { tip.classList.add('found', find.first ? 'new' : 'again');
        tip.innerHTML = find.first ? `<b>New treasure!</b> ${esc(t.name)} is in Bonnie's chest. <span class="dig-tally">${find.found} of ${TREASURES.length} found</span>`
          : `<b>${esc(t.name)} again!</b> That's ${find.count} in Bonnie's chest.`;
        try { tip.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (e) {} }
      // the chest line joins the praise only where Bonnie can say all of it (in the app, a line with an unrecorded
      // sentence would be silent, and the found line is recorded): the discovery card shows it either way
      correct(m, { praise: DIG.found(item[1]) + (canSayAll(extra) ? ' ' + extra : ''), hold: 3200 });
    }
    else wrong(null, { lead: DIG.oops(item[1]) });
  }; });
  ctx().hints([
    () => esc(DIG.clue[q.kind]),
    () => { const w = mounds.find((m, i) => i !== rightAt && !m.disabled); if (w) dig(w, false); return esc(DIG.dug); },
    () => { mounds[rightAt].classList.add('glow'); return esc(DIG.glow); },
  ]);
  bubble(esc(fmt(rand(DIG.intro))));
  later(() => say(q.ask), 200);
}
/* ---------- Bonnie's Treasure Chest ----------
   Every treasure a dig finds is kept, per player, in the save as treasures: { id: count } (ids from DIG.treasure),
   the moment it is found. The chest (on the journal's Walks page) shows which of the 6 have turned up and how many.
   It's a keepsake only: no bones, no extra digs, and the dig itself (how often, its bones) is unchanged. Resetting
   stars keeps it; deleting a player deletes it with their save; a backup has it because it's part of the save. */
const TREASURES = DIG.treasure.map(([pic, said, id, name]) => ({ id, name, said, pic }));
function keepTreasure(id) {
  if (!TREASURE_IDS.includes(id)) return { id, first: false, count: 0 };
  const before = (load().treasures || {})[id] || 0;
  mutate(s => { s.treasures = { ...s.treasures, [id]: before + 1 }; });
  const find = { id, first: !before, count: before + 1, found: TREASURE_IDS.filter(t => S.treasures[t]).length };
  if (G && G.dig) G.dig.find = find;
  try { document.dispatchEvent(new CustomEvent('meadow:treasure', { detail: find })); } catch (e) {}
  return find;
}
// whether Bonnie can say a line out loud: always on the website (the device voice), in the app only with every sentence recorded
function canSayAll(text) {
  if (!inApp()) return true;
  const V = window.BonnieVoice; if (!V || !V.pack || !V.pack.clips) return false;
  return V.sentences(text).every(p => { const c = V.cleanPiece(p.raw); return !V.hasWords(c) || !!V.pack.clips[V.pieceKey(c)]; });
}
const DIG_WORLD = { id: 'walk-dig', subject: 'walk', name: 'Secret dig', icon: 'hole', hintNames: DIG.names, praise: [], play: playDig };
const DIG_LEVEL = { id: 'dig', name: 'Secret dig' };
/* Every line the dig can say (for tools/make-voice.mjs) */
function digLines() {
  // the help: a clue (1), digging up a wrong mound (2), the glow (3); "Name text" from Ask Bonnie, "Name. text" after a wrong mound
  const tiers = [Object.values(DIG.clue), [DIG.dug], [DIG.glow]];
  return [...DIG.intro, DIG.ask, DIG.newFind, DIG.again, ...Object.keys(RHYMES).map(DIG.rhymeAsk), ...DIG.treasure.map(x => DIG.found(x[1])), ...DIG.junk.map(x => DIG.oops(x[1])),
    ...DIG.names.flatMap((n, i) => tiers[i].flatMap(c => [`${n} ${c}`, `${n}. ${c}`]))];
}
function startWalk() {
  S = load(); hush(); music().screen('walk');
  const plan = planWalk();
  if (!plan.length) { show('<div class="card"><p>No questions for a walk yet.</p></div>'); return; }
  const firstMaths = plan.find(p => p.w.subject === 'maths');
  if (firstMaths) mutate(s => { s.walks.topic = firstMaths.w.id; });
  const extra = runsToday(S, WALK_KEY) >= RULES.NORMAL_RUNS_PER_DAY;
  G = { walk: true, plan, w: plan[0].w, L: plan[0].L, li: 0, key: WALK_KEY, i: 0, count: plan.length, items: null,
    mistakes: 0, helps: 0, answerBones: 0, askBones: 0, asked: false, tiers: [0, 0, 0, 0, 0], eased: 0, done: false,
    extra, counted: false, extraBones: 0, streakBones: 0, walkBones: 0, warmN: 0, warm: 0, tier: 0, qTier: 0, hints: [], busy: false,
    // the surprise dig: before stop 2 to 5, from the second walk on (the very first walk stays simple)
    dig: plan.length > 1 && walkedBefore() && Math.random() < DIG.chance ? { at: 1 + Math.floor(Math.random() * (plan.length - 1)), q: makeDig(), done: false } : null, inDig: false };
  show(`
    ${extra ? '<div class="game-top"><div class="chip extra" id="extraChip" title="Walks after the first 2 today: no bones per answer, 3 bonus bones for finishing">' + MeadowArt.pic('target') + ' Extra walk</div></div>' : ''}
    <div class="card walk-path" id="walkPath" role="progressbar" aria-label="Bonnie's walk" aria-valuemin="0" aria-valuemax="${plan.length}" aria-valuenow="0">
      <div class="walk-sky" aria-hidden="true"><span class="sun"></span><span class="cloud c1"></span><span class="cloud c2"></span><span class="hill h1"></span><span class="hill h2"></span>
        <span class="deco" style="left:17%">${MeadowArt.pic('tree')}</span><span class="deco small" style="left:37%">${MeadowArt.pic('tulip')}</span><span class="deco" style="left:55%">${MeadowArt.pic('pine')}</span><span class="deco small" style="left:74%">${MeadowArt.pic('daisy')}</span></div>
      <div class="walk-track" id="walkTrack" aria-hidden="true">
        <svg class="walk-line" aria-hidden="true"><path class="trail"/><path class="trail-mid"/><path class="trail-done"/><path class="trail-dig"/></svg>
        ${plan.map((p, i) => `<div class="wstone" data-s="${i}" title="${esc(p.w.name)}"><span class="wicon">${MeadowArt.icon(p.w.icon || 'paw')}</span><span class="wpaw">${MeadowArt.pic('paw')}</span></div>`).join('')}
        <div class="wbowl" title="Home, and the bone bowl"><span>${MeadowArt.pic('home')}</span><b>${MeadowArt.pic('bone')}</b></div>
        ${G.dig ? '<div class="wdig" id="wdig" aria-hidden="true"><span class="mini-heap"></span><span class="sniff">' + MeadowArt.pic('wow') + '</span></div>' : ''}
        <div class="walker" id="walker" aria-hidden="true"><div class="walker-bob">${bonnieSVG()}</div></div>
      </div>
    </div>
    <div id="walkQ"></div>`);
  renderPath();
  const hello = fmt(rand(LINES.walkStart));
  $('#walkQ').innerHTML = `<div class="card walk-hello"><div class="walk-hello-in">${bonnieHTML('', 'helloBonnie')}<div><p>${esc(hello)}</p>
    <div class="walk-stops" aria-hidden="true">${plan.map(p => `<span title="${esc(p.w.name)}">${MeadowArt.icon(p.w.icon || 'paw')}</span>`).join('<i>·</i>')}<i>·</i><span>${MeadowArt.pic('home')}</span></div></div></div></div>`;
  animate($('#helloBonnie'), 'happy', 600);
  say(hello);
  if (extra) whenQuiet(() => say(LINES.extraPractice));
  const g = G; setTimeout(() => whenQuiet(() => { if (G === g && !G.done && !$('#area')) walkStep(); }), 900); // (skipHello may have shown it already)
}
/* Put Bonnie on the stone she's at, and colour the stones behind her. */
const mid = el => [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2];
// a smooth line through the points (Catmull-Rom as curves)
const smoothPath = p => p.reduce((d, [x, y], i) => {
  if (!i) return `M${x},${y}`;
  const p0 = p[i - 2] || p[i - 1], p1 = p[i - 1], p3 = p[i + 1] || [x, y];
  return d + ` C${p1[0] + (x - p0[0]) / 6},${p1[1] + (y - p0[1]) / 6} ${x - (p3[0] - p1[0]) / 6},${y - (p3[1] - p1[1]) / 6} ${x},${y}`;
}, '');
function renderPath() {
  const track = $('#walkTrack'); if (!G || !track) return;
  const stones = $$('.wstone', track), bowl = $('.wbowl', track), dig = $('#wdig', track);
  stones.forEach((s, i) => { s.classList.toggle('done', i < G.i); s.classList.toggle('now', i === G.i && !G.inDig); });
  const pts = [...stones, bowl].map(mid), svg = $('.walk-line', track);
  svg.setAttribute('width', track.clientWidth); svg.setAttribute('height', track.clientHeight);
  $$('.trail, .trail-mid', svg).forEach(p => p.setAttribute('d', smoothPath(pts)));
  $('.trail-done', svg).setAttribute('d', G.i > 0 ? smoothPath(pts.slice(0, Math.min(G.i, G.count) + 1)) : '');
  // the dig spot sits beside the path, between the stop before it and the stop after
  if (dig && G.dig) {
    const a = pts[G.dig.at - 1], b = pts[G.dig.at], x = (a[0] + b[0]) / 2 + 14, y = (a[1] + b[1]) / 2 - 26;
    dig.style.left = `${x - dig.offsetWidth / 2}px`; dig.style.top = `${y - dig.offsetHeight / 2}px`;
    const on = G.inDig || G.dig.done;
    dig.classList.toggle('on', on); dig.classList.toggle('dug', G.dig.done); $('.sniff', dig).innerHTML = MeadowArt.pic(G.dig.done ? 'sparkle' : 'wow');
    $('.trail-dig', svg).setAttribute('d', on ? `M${x - 14},${(a[1] + b[1]) / 2} Q${x - 20},${y + 14} ${x},${y + 8}` : '');
  }
  const at = G.inDig && dig ? dig : G.i < G.count ? stones[G.i] : bowl, wk = $('#walker');
  if (at && wk) {
    // on a stone she stands on it; at the dig she stands just beside the mound, digging
    const x = at === dig ? at.offsetLeft - wk.offsetWidth * .72 : at.offsetLeft + at.offsetWidth / 2 - wk.offsetWidth / 2;
    const y = at === dig ? at.offsetTop + at.offsetHeight - wk.offsetHeight + 6 : at.offsetTop + at.offsetHeight * .6 - wk.offsetHeight, to = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    if (wk.style.transform && wk.style.transform.replace(/\s/g, '') !== to) { wk.classList.remove('trot'); void wk.offsetWidth; wk.classList.add('trot'); }
    wk.style.transform = to;
  }
  $('#walkPath').setAttribute('aria-valuenow', String(Math.min(G.i, G.count)));
  $$('.rung').forEach(r => r.classList.toggle('on', +r.dataset.r <= G.tier));
}
/* Show the next stop's question in its own world's screen; the path stays put. */
function walkStep() {
  if (!$('#walkQ')) return; // the walk's screen has gone (a late move-on after leaving it)
  if (G.i >= G.count) return finishWalk();
  questionShown();
  G.inDig = !!(G.dig && !G.dig.done && G.i === G.dig.at);
  const p = G.inDig ? { w: DIG_WORLD, L: DIG_LEVEL, q: G.dig.q } : G.plan[G.i];
  G.w = p.w; G.L = p.L; G.q = p.q; G.qEased = p.w.subject === 'maths';
  Object.assign(G, { tier: 0, qTier: 0, busy: false, hints: [], qWarm: false });
  const full = G.w.layout === 'full';
  $('#walkQ').innerHTML = `<div class="game-main walk-in ${full ? 'full' : ''} ${G.inDig ? 'digging' : ''}"><section class="card play-card" id="area"></section>${full ? '' : dockHTML(G.w)}</div>`;
  if (!full) { $('#gameBonnie').onclick = askBonnie; $('#askBtn').onclick = askBonnie; }
  renderPath();
  (G.L.play || G.w.play)(G.q, ctx());
}
/* A wrong answer in a walk: no mistake counted, a kind word, and Bonnie's help goes up a rung by itself.
   (Maths climbs its own ladder and calls this quietly.) */
function walkWrong(opts) {
  streak = 0; renderHud(); sfx.wrong();
  animate($('#gameBonnie'), 'wiggle', 600);
  if (opts.quiet || G.w.onAsk) return;
  const lead = fmt(opts.lead || rand(LINES.walkOops)), names = hintNames(G.w);
  if (G.tier >= names.length) { bubble(`${esc(lead)} ${esc(fmt(LINES.shownAll))}`, false); say(lead); whenQuiet(() => say(LINES.shownAll)); return; }
  const tier = G.tier + 1, fn = G.hints[tier - 1], txt = fn ? fn() : '';
  helped(tier);
  bubble(`${esc(lead)}<br><b>${names[tier - 1]}</b> ${txt}`, false);
  say(lead);
  const g = G, i = G.i, hint = document.createElement('div'); hint.innerHTML = `${names[tier - 1]}. ${txt}`;
  whenQuiet(() => { if (G === g && G.i === i && !G.busy) say(hint.textContent); });
}
/* The walk is finished: the walk bonus (or the extra-walk bones), the streak and the paw stamp. */
function recordWalk(s) {
  const t = localDay(), w = s.walks;
  w.days[t] = (w.days[t] || 0) + 1;
  if (!w.last || t > w.last) { w.streak = w.last && shiftDay(w.last, 1) === t ? w.streak + 1 : 1; w.last = t; }
  // the same day adds nothing; a clock moved back (t before last) changes nothing either
  const keep = shiftDay(t, -WALK_DAYS_KEPT);
  Object.keys(w.days).forEach(d => { if (d < keep) delete w.days[d]; });
}
function finishWalk() {
  if (!G || G.done) return;
  G.done = true; G.busy = true; hush();
  if (visitors()) visitors().meet();
  const before = S.walks.streak, from = $('#walkPath');
  renderPath();
  if (G.extra) { G.extraBones = RULES.EXTRA_RUN_BONES; addBones(G.extraBones, from, 'extra walk!', recordWalk); }
  else { G.walkBones = WALK_BONUS; addBones(G.walkBones, from, 'walk bonus!', recordWalk); }
  const days = S.walks.streak, up = days > before && days >= 2;
  confetti(); sfx.fanfare();
  const msg = fmt(rand(LINES.walkDone));
  const total = G.answerBones + (G.streakBones || 0) + G.askBones + G.extraBones + G.walkBones;
  const parts = [G.extra ? `${G.extraBones} extra walk bones` : `${G.answerBones} for answers`];
  if (G.streakBones) parts.push(`${G.streakBones} streak bonus`);
  if (G.walkBones) parts.push(`${G.walkBones} walk bonus`);
  if (G.askBones) parts.push(`${G.askBones} for asking Bonnie`);
  modal(`
    ${bonnieHTML('', 'endBonnie')}
    <div class="paw-stamp" aria-hidden="true">${MeadowArt.pic('paw')}</div>
    <h2>Walk done!</h2>
    <p>${esc(msg)}</p>
    ${up ? `<p class="kind">${MeadowArt.pic('paw')} ${days} days in a row!</p>` : ''}
    <p class="earned"><b>${boneSVG()} ${total} bones</b> on our walk!</p>
    <p class="note">${parts.join(' · ')}</p>
    <div class="btns">
      <button class="btn green" data-a="home">${MeadowArt.pic('home')} Back to the Clubhouse</button>
      <button class="btn ghost" data-a="again">${MeadowArt.pic('paw')} Another walk</button>
    </div>`, a => { if (a === 'again') startWalk(); else location.href = GAME.homeHref; });
  const eb = $('#endBonnie'); eb.style.margin = '0 auto'; animate(eb, 'happy', 600);
  say([msg, G.extra ? LINES.extraDone : ''].filter(Boolean).join(' '));
  endCards(); // today's visitor, then a new rank: their cards once Bonnie has finished
}
/* Leaving part-way: Bonnie checks first. Bones already earned are kept. */
function stopWalk(href) {
  if (!G || !G.walk || G.done) { location.href = href; return; }
  say(LINES.walkStop);
  modal(`${bonnieHTML('small', 'stopBonnie')}<h2>Stop the walk?</h2><p>${esc(fmt(LINES.walkStop))}</p>
    <div class="btns"><button class="btn green" data-a="stay">${MeadowArt.pic('paw-light')} Keep walking</button><button class="btn ghost" data-a="go">Stop</button></div>`,
    a => { if (a === 'go') location.href = href; });
  const sb = $('#stopBonnie'); if (sb) sb.style.margin = '0 auto';
}
/* Leaving a level part-way (← Map): Bonnie checks first, like the walk. Bones already earned are kept; stars only come
   at the end. Before the first question is answered there's nothing to lose, so it just goes. */
function stopLevel(go) {
  if (!G || G.walk || G.done || !(G.i || G.warm || G.mistakes || G.helps || G.answerBones)) { go(); return; }
  say(LINES.levelStop);
  modal(`${bonnieHTML('small', 'stopBonnie')}<h2>Leave this level?</h2><p>${esc(fmt(LINES.levelStop).replace(/^Leave this level\? /, ''))}</p>
    <div class="btns"><button class="btn green" data-a="stay">${MeadowArt.pic('paw-light')} Keep playing</button><button class="btn ghost" data-a="go">Leave</button></div>`,
    a => { if (a === 'go') go(); });
  const sb = $('#stopBonnie'); if (sb) sb.style.margin = '0 auto';
}
/* For the Clubhouse button: the streak to show (only while it's alive) and whether there's been a walk today. */
function walkInfo() {
  if (!S) S = load();
  const t = localDay(), w = S.walks;
  const alive = !!w.last && (w.last >= shiftDay(t, -1));
  return { streak: alive ? w.streak : 0, walkedToday: !!w.days[t], mix: S.settings.walkMix };
}

/* =========================================================
   BONE SHOP (hats, themes, real-life prizes)
   ========================================================= */
let shopTab = 'hats', shopFromClub = false;
function shopScreen(opts = {}) {
  G = null; S = load(); music().screen('shop');
  const tabs = { hats: MeadowArt.pic('backpack') + ' <span class="lbl">Bonnie’s </span>Gear', themes: MeadowArt.pic('palette') + ' Themes', prizes: MeadowArt.pic('gift') + ' <span class="lbl">Real </span>Prizes' }; // the words in .lbl are left out on a phone
  const more = cost => `<span class="meter" aria-hidden="true"><i style="width:${Math.min(100, Math.round(S.bones / cost * 100))}%"></i></span><div class="note">${cost - S.bones} more to go!</div>`;
  let body = '';
  if (shopTab === 'hats') body = SLOTS.map(sl => `<h3 class="tier">${sl.name}</h3>` + HATS.filter(h => h.slot === sl.id).map(h => {
    const own = S.owned.hats.includes(h.id), on = S[sl.key] === h.id;
    return `<div class="card item"><div class="hatprev">${bonnieSVG(h.id)}</div><b>${h.name}</b>
      ${own ? (on ? `<div class="note">Wearing ${MeadowArt.pic('tick')}</div><button class="btn small ghost" data-off="${sl.key}">${sl.off}</button>`
          : `<button class="btn small green" data-wear="${h.id}">Wear</button>`)
        : `<div class="cost">${MeadowArt.pic('bone')} ${h.cost}</div>${S.bones >= h.cost ? `<button class="btn small" data-buy="hats:${h.id}">Buy</button>` : more(h.cost)}`}</div>`; }).join('')).join('')
    + `<h3 class="tier">Bonnie’s coat</h3>` + COATS.map(c => {
    const own = S.owned.coats.includes(c.id), on = (S.coat || 'chocolate') === c.id;
    return `<div class="card item"><div class="hatprev" style="${coatVars(c)}">${bonnieSVG('')}</div><b>${c.name}</b>
      ${own ? (on ? '<div class="note">Wearing ' + MeadowArt.pic('tick') + '</div>' : `<button class="btn small green" data-coat="${c.id}">Wear</button>`)
        : `<div class="cost">${MeadowArt.pic('bone')} ${c.cost}</div>${S.bones >= c.cost ? `<button class="btn small" data-buy="coats:${c.id}">Buy</button>` : more(c.cost)}`}</div>`; }).join('');
  if (shopTab === 'themes') body = THEMES.map(t => {
    const own = S.owned.themes.includes(t.id), on = S.theme === t.id;
    return `<div class="card item"><div class="swatch" style="background:${t.sw}"></div><b>${t.name}</b>
      ${own ? `<button class="btn small ${on ? 'ghost' : 'green'}" data-usetheme="${t.id}" ${on ? 'disabled' : ''}>${on ? 'Using ' + MeadowArt.pic('tick') : 'Use'}</button>`
        : `<div class="cost">${MeadowArt.pic('bone')} ${t.cost}</div>${S.bones >= t.cost ? `<button class="btn small" data-buy="themes:${t.id}">Buy</button>` : more(t.cost)}`}</div>`; }).join('');
  if (shopTab === 'prizes') {
    const list = S.rewards.slice().sort((a, b) => a.cost - b.cost);
    body = list.length ? list.map((p, i) => `${i === 0 || tierOf(list[i - 1].cost) !== tierOf(p.cost) ? `<h3 class="tier">${tierOf(p.cost)}</h3>` : ''}
      <div class="card item"><div class="ie">${MeadowArt.pic(prizePic(p.title))}</div><b>${esc(p.title)}</b>
      ${p.desc ? `<div class="note">${esc(p.desc)}</div>` : ''}
      <div class="cost">${MeadowArt.pic('bone')} ${p.cost}</div>${S.bones >= p.cost ? `<button class="btn small berry" data-prize="${esc(p.id)}">Swap bones</button>` : more(p.cost)}</div>`).join('')
      : '<p class="note">No prizes yet. Ask a grown-up to add some!</p>';
  }
  show(`
    <div class="card shop" style="padding:20px">
      <div class="map-head">
        <button class="icon-btn" id="back">${shopFromClub ? '‹ Clubhouse' : '‹ Home'}</button>
        <h2>${MeadowArt.pic('basket')} Bonnie's Bone Shop</h2>
        <div class="chip bones" style="margin-left:auto">${MeadowArt.pic('bone')} ${S.bones}</div>
      </div>
      <div class="shop-hello">
        ${bonnieHTML('', 'shopBonnie')}
        <p class="shop-say" id="shopSay">${esc(fmt(shopHello()))}</p>
      </div>
      <div class="tabs" role="group" aria-label="Shop sections">${Object.entries(tabs).map(([k, v]) => `<button class="tab ${shopTab === k ? 'on' : ''}" data-tab="${k}" aria-pressed="${shopTab === k}">${v}</button>`).join('')}</div>
      ${shopTab === 'prizes' ? `<p class="note">Real prizes are set by your grown-up. When you swap, a grown-up holds a button to say yes!</p>
        <div class="row-btns prize-edit"><button class="btn small ghost" id="editPrizes">${MeadowArt.pic('lock')} Grown-ups: change these prizes</button></div>` : ''}
      <div class="shop-grid">${body}</div>
    </div>`);
  const shopSay = text => { $('#shopSay').textContent = fmt(text); say(text); };
  $('#back').onclick = () => { if (shopFromClub) location.href = GAME.homeHref; else homeScreen(); };
  if (opts.welcome) setTimeout(() => say(shopHello()), 250);
  const sb = $('#shopBonnie'); sb.onclick = () => { const t = tickle(sb); $('#shopSay').textContent = t; say(t, { pitch: 1.4 }); };
  $$('[data-tab]').forEach(b => b.onclick = () => { shopTab = b.dataset.tab; sfx.pop(); shopScreen(); });
  if ($('#editPrizes')) $('#editPrizes').onclick = () => openGrownUps('rewards', 'change the prizes', 'prizes');
  const dressed = line => setTimeout(() => { animate($('#shopBonnie'), 'happy', 550); shopSay(line); }, 50);
  $$('[data-wear]').forEach(b => b.onclick = () => { const id = b.dataset.wear; mutate(s => { s[slotKey(id)] = id; }); sfx.pop(); shopScreen(); dressed(rand(slotKey(id) === 'toy' ? LINES.toyOut : LINES.hatOn)); });
  $$('[data-off]').forEach(b => b.onclick = () => { mutate(s => { s[b.dataset.off] = null; }); sfx.pop(); shopScreen(); dressed(rand(b.dataset.off === 'toy' ? LINES.toyOff : LINES.hatOff)); });
  $$('[data-coat]').forEach(b => b.onclick = () => { mutate(s => { s.coat = b.dataset.coat; }); applyTheme(); sfx.pop(); shopScreen(); dressed(rand(LINES.hatOn)); });
  $$('[data-usetheme]').forEach(b => b.onclick = () => { mutate(s => { s.theme = b.dataset.usetheme; }); applyTheme(); sfx.pop(); shopScreen(); });
  $$('[data-buy]').forEach(b => b.onclick = () => { sfx.tap(); confirmBuy(...b.dataset.buy.split(':')); });
  $$('[data-prize]').forEach(b => b.onclick = () => { sfx.tap(); confirmPrize(b.dataset.prize); });
}
function confirmBuy(tab, id) {
  const it = (tab === 'hats' ? HATS : tab === 'coats' ? COATS : THEMES).find(x => x.id === id); if (!it) return;
  modal(`${tab === 'hats' ? `<div class="hatprev big">${bonnieSVG(id)}</div>` : tab === 'coats' ? `<div class="hatprev big" style="${coatVars(it)}">${bonnieSVG('')}</div>` : `<div class="swatch big" style="background:${it.sw}"></div>`}
    <h2>${esc(it.name)}</h2><p>Buy it for <b>${it.cost} bones</b>?</p>
    <div class="btns"><button class="btn green" data-a="yes">Yes, buy it!</button><button class="btn ghost" data-a="no">Not now</button></div>`, a => {
    if (a !== 'yes') return;
    S = load(); if (S.bones < it.cost) return shopScreen();
    mutate(s => {
      s.bones -= it.cost;
      if (tab === 'hats') { s.owned.hats.push(id); s[slotKey(id)] = id; }
      else if (tab === 'coats') { s.owned.coats.push(id); s.coat = id; }
      else { s.owned.themes.push(id); s.theme = id; }
      s.redeemed.push({ title: (tab === 'hats' ? 'Bonnie’s ' : tab === 'coats' ? 'Bonnie’s coat: ' : 'Theme: ') + it.name, cost: it.cost, when: todayGB() });
    });
    applyTheme(); sfx.fanfare(); confetti(20); shopScreen();
    setTimeout(() => { animate($('#shopBonnie'), 'happy', 550); const m = tab === 'hats' ? `Thank you {N}! I love my ${it.name}!` : tab === 'coats' ? `Thank you {N}! I love my ${it.line}!` : rand(LINES.theme); $('#shopSay').textContent = fmt(m); say(m); }, 50);
  });
}
function confirmPrize(id) {
  const p = S.rewards.find(x => x.id === id); if (!p) return;
  const bg = modal(`${bonnieHTML('', '', undefined)}<h2>Get a grown-up!</h2>
    <div class="card item can"><div class="ie">${MeadowArt.pic(prizePic(p.title))}</div><b>${esc(p.title)}</b><div class="cost">${MeadowArt.pic('bone')} ${p.cost}</div></div>
    <p>Show this to a grown-up. They hold the button to say yes.</p>
    ${holdBtn('Grown-up: hold to say yes')}
    <div class="btns"><button class="btn ghost" data-a="no">Not now</button></div>`);
  $('.bonnie', bg).style.margin = '0 auto';
  say(LINES.grownUp);
  wireHold(bg, () => {
    bg.remove();
    S = load(); const r = S.rewards.find(x => x.id === id);
    if (!r || S.bones < r.cost) return shopScreen();
    mutate(s => { s.bones -= r.cost; s.redeemed.push({ title: r.title, cost: r.cost, when: todayGB() }); });
    sfx.fanfare(); setTimeout(sfx.woof, 700); confetti(30); shopScreen();
    setTimeout(() => {
      const m = `Hooray, {N}! Tell your grown-up you unlocked: ${r.title}!`; $('#shopSay').textContent = fmt(m);
      say(Voice().hasClips(fmt(m)) ? m : LINES.prize); // prizes a grown-up added have no recording
    }, 50);
  });
}

/* =========================================================
   GROWN-UPS: sum check, then settings
   ========================================================= */
/* Once the sum is answered, the grown-ups area opens without it again for a few minutes in this
   tab, so a grown-up can hop between the Clubhouse, Maths and Words settings. */
const GATE_KEY = 'meadow-grownups-open-until', GATE_MS = 10 * 60 * 1000;
const gateOpen = () => { try { return +sessionStorage.getItem(GATE_KEY) > Date.now(); } catch (e) { return false; } };
const gatePassed = () => { try { sessionStorage.setItem(GATE_KEY, String(Date.now() + GATE_MS)); } catch (e) {} };
let parentFromClub = false;
function parentGate(then = parentScreen, what = 'open settings') {
  if (gateOpen()) { then(); return; }
  const a = randInt(6, 9), b = randInt(11, 12); // too hard for a 6 to 8 year old, quick for a grown-up
  const bg = modal(`<h2>${MeadowArt.pic('lock')} Grown-ups only</h2><p>To ${what}, please answer:</p>
    <p style="font-size:2rem;font-weight:700">${a} × ${b} = ?</p>
    <input type="number" inputmode="numeric" id="gateAns" aria-label="Answer"><p class="note" id="gateMsg" aria-live="polite"></p>
    <div class="btns"><button class="btn green" data-a="ok">Unlock</button><button class="btn ghost" data-a="cancel">Cancel</button></div>`, act => {
    if (act === 'cancel') { if (GAME.grownUpsPage) leaveParent(); else if (parentFromClub) location.href = GAME.homeHref; return; }
    if (+$('#gateAns').value === a * b) { gatePassed(); then(); askReminders(); return; }
    $('#gateMsg').textContent = 'Not quite — please try again.'; $('#gateAns').value = ''; sfx.wrong(); return true;
  });
  const inp = $('#gateAns', bg); inp.focus();
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('[data-a="ok"]', bg).click(); });
}
/* A child tapped a padlocked level: Bonnie sends them for a grown-up. Buying is behind the sum check. */
function paidModal(w) {
  say(LINES.paid);
  modal(`${bonnieHTML('', '', undefined)}<h2>This level is in the full game</h2>
    <p>The full game opens every level of ${esc(w.name)} and all the other worlds. Go and get a grown-up!</p>
    <div class="btns"><button class="btn green" data-a="grown">Grown-ups: unlock</button><button class="btn ghost" data-a="back">Back</button></div>`,
    a => { if (a === 'grown') { parentFromClub = false; parentGate(unlockScreen, 'unlock the full game'); } });
}
/* The grown-ups' unlock screen: the price from the App Store, Buy, and Restore. */
function unlockScreen() {
  G = null; music().screen('unlock');
  const mine = subjectWorlds(GAME.subject), levels = mine.reduce((n, w) => n + w.levels.length, 0);
  show(`
    <div class="card parent unlock">
      <div class="map-head"><button class="icon-btn" id="back">‹ Back</button><h2>Unlock the full game</h2></div>
      <p>The free game has Bonnie's Walk and the first level of every world. The full game opens every level in Meadow Maths and Meadow Words, and keeps them open.</p>
      ${mine.length ? `<p><b>In ${esc(GAME.title)}:</b> ${plural(mine.length, 'world')} and ${plural(levels, 'level')} (${plural(mine.length * FREE_LEVELS, 'level')} free).</p>` : ''}
      <p class="note">One payment. No subscription, no adverts and nothing else to buy.</p>
      <div class="row-btns" style="justify-content:flex-start">
        <button class="btn green" id="buyBtn" disabled>Checking the price…</button>
        <button class="btn ghost" id="restoreBtn">Restore purchase</button></div>
      <p class="note" id="buyMsg" aria-live="polite"></p>
      <p class="note">Bought it before, or on another iPad with the same Apple Account? Tap Restore purchase. It costs nothing.</p>
    </div>`);
  const buy = $('#buyBtn'), restore = $('#restoreBtn'), msg = t => { const m = $('#buyMsg'); if (m) m.textContent = t; };
  const busy = on => { buy.disabled = on; restore.disabled = on; };
  let ready = false;
  $('#back').onclick = GAME.grownUpsPage ? parentScreen : homeScreen;
  const check = async () => {
    busy(true); buy.textContent = 'Checking the price…'; msg('');
    try {
      const r = await storeCall('status');
      if (!$('#buyBtn')) return; // they left this screen
      if (r.owned) return fullGameDone();
      ready = !!r.available;
      buy.textContent = ready ? `Unlock everything${r.price ? ' · ' + r.price : ''}` : 'Try again';
      if (!ready) msg("The App Store can't be reached right now. Check the internet connection, then tap Try again.");
    } catch (e) { if (!$('#buyBtn')) return; ready = false; buy.textContent = 'Try again'; msg("The App Store can't be reached right now. Check the internet connection, then tap Try again."); }
    busy(false);
  };
  buy.onclick = async () => {
    if (!ready) return check();
    busy(true); msg('Opening the App Store…');
    try {
      const r = await storeCall('buy');
      if (r.owned) return fullGameDone();
      msg(r.pending ? 'Waiting for approval. The game will unlock as soon as the purchase is approved.' : r.cancelled ? '' : "The purchase didn't go through, and nothing has been charged. Please try again.");
    } catch (e) { msg("The purchase didn't go through, and nothing has been charged. Please try again."); }
    if ($('#buyBtn')) busy(false);
  };
  restore.onclick = async () => {
    busy(true); msg('Looking for your purchase…');
    try {
      const r = await storeCall('restore');
      if (r.owned) return fullGameDone();
      msg(r.cancelled ? '' : 'No purchase was found for this Apple Account.');
    } catch (e) { msg("The App Store can't be reached right now. Please try again."); }
    if ($('#buyBtn')) busy(false);
  };
  check();
}
function fullGameDone() {
  homeScreen(); confetti(); hush();
  modal(`${bonnieHTML('', '', undefined)}<h2>The full game is unlocked!</h2><p>Every world is open. Thank you!</p>
    <div class="btns"><button class="btn green" data-a="ok">Let's play</button></div>`);
  say(LINES.fullGame);
}
/* Level starts (kept 90 days): every start is his own choice, because walks never start a level. */
function recordStart(key, via) {
  mutate(s => {
    const t = localDay(), keep = shiftDay(t, -STARTS_DAYS_KEPT);
    s.levelStarts = s.levelStarts.filter(e => e.day >= keep);
    s.levelStarts.push({ key, day: t, via: START_VIAS.includes(via) ? via : 'map' });
  });
}
/* Which game a save key belongs to, and a name for it (worlds from the other game may not be loaded on this page). */
const keySubject = k => { const w = worldById(k.split('/')[0]); return w ? w.subject : /-maths-/.test(k) ? 'maths' : /-english-/.test(k) ? 'english' : null; };
const prettyId = id => { const s = String(id || '').replace(/^y\d+-(maths|english)-/, '').replace(/-/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };
function keyName(k) {
  const [wid, lid] = k.split('/'), w = worldById(wid), L = w && w.levels.find(x => x.id === lid);
  return { world: w ? w.name : prettyId(wid), level: L ? L.name : prettyId(lid) };
}
/* The grown-ups "this week" numbers, all from the save. Weeks run Monday to Sunday (local time).
   A day after today (a clock moved back) is never counted. */
function weekReport() {
  if (!S) S = load();
  const today = localDay(), ws = weekStart();
  const spans = [
    { id: 'week', label: 'This week', from: ws, to: today },
    { id: 'last', label: 'Last week', from: shiftDay(ws, -7), to: shiftDay(ws, -1) },
    { id: 'four', label: 'Last 4 weeks', from: shiftDay(ws, -21), to: today },
  ];
  const inSpan = (d, sp) => d >= sp.from && d <= sp.to;
  const mathsStarts = S.levelStarts.filter(e => keySubject(e.key) === 'maths');
  spans.forEach(sp => {
    sp.walks = Object.entries(S.walks.days).filter(([d]) => inSpan(d, sp)).reduce((n, [, v]) => n + v, 0);
    const ms = mathsStarts.filter(e => inSpan(e.day, sp));
    sp.mathsStarts = ms.length; sp.mathsDays = new Set(ms.map(e => e.day)).size; sp.mathsLevels = new Set(ms.map(e => e.key)).size;
    sp.stars = { english: 0, maths: 0 };
    S.starLog.filter(e => inSpan(e.day, sp)).forEach(e => { const sub = keySubject(e.key); if (sub in sp.stars) sp.stars[sub] += e.to - e.from; });
  });
  // this week's maths levels, most started first
  const opened = {};
  mathsStarts.filter(e => inSpan(e.day, spans[0])).forEach(e => { opened[e.key] = (opened[e.key] || 0) + 1; });
  const openedList = Object.entries(opened).map(([key, n]) => ({ key, n, ...keyName(key) })).sort((a, b) => b.n - a.n);
  // maths topics where the step card or glowing buttons (tiers 2 and 3) were needed most, from each level's last play
  const topics = {};
  Object.entries(S.logs).forEach(([key, l]) => {
    if (keySubject(key) !== 'maths' || !l || !Array.isArray(l.tiers)) return;
    const wid = key.split('/')[0], helped = int(l.tiers[2]) + int(l.tiers[3]), total = l.tiers.reduce((n, v) => n + int(v), 0);
    const tp = topics[wid] || (topics[wid] = { id: wid, world: keyName(key).world, helped: 0, total: 0, worst: null });
    tp.helped += helped; tp.total += total;
    if (helped && (!tp.worst || helped > tp.worst.helped)) tp.worst = { level: keyName(key).level, helped };
  });
  const help = Object.values(topics).filter(x => x.helped).sort((a, b) => b.helped - a.helped || a.total - b.total).slice(0, 3);
  return { today, weekFrom: ws, spans, streak: walkInfo().streak, opened: openedList, help };
}
function weekPanelHTML() {
  const r = weekReport(), [y, m, d] = r.weekFrom.split('-').map(Number);
  const monday = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const row = (label, f) => `<tr><th>${label}</th>${r.spans.map(sp => `<td>${f(sp)}</td>`).join('')}</tr>`;
  return `<section class="week-panel"><h3>${MeadowArt.pic('calendar')} This week</h3>
    <p class="note">From ${esc(monday)} to today. Every maths level counted here was opened by ${esc(nameOf())} from the map: walks never open a level.</p>
    <div class="log-wrap"><table class="log week"><thead><tr><th></th>${r.spans.map(sp => `<th>${sp.label}</th>`).join('')}</tr></thead><tbody>
      ${row(MeadowArt.pic('paw') + ' Walks finished', sp => sp.walks)}
      ${row(MeadowArt.pic('sums') + ' Maths levels opened', sp => sp.mathsStarts ? `${sp.mathsStarts} <small>(${plural(sp.mathsLevels, 'level')}, ${plural(sp.mathsDays, 'day')})</small>` : '0')}
      ${row(MeadowArt.pic('star') + ' New stars: English', sp => sp.stars.english)}
      ${row(MeadowArt.pic('star') + ' New stars: Maths', sp => sp.stars.maths)}
    </tbody></table></div>
    <p>Walk streak: <b>${plural(r.streak, 'day')}</b> in a row.</p>
    <h4>Maths opened this week</h4>
    ${r.opened.length ? `<ul class="week-list">${r.opened.map(o => `<li>${esc(o.world)}: <b>${esc(o.level)}</b> ${o.n > 1 ? `<small>× ${o.n}</small>` : ''}</li>`).join('')}</ul>` : `<p class="note">None yet this week.</p>`}
    <h4>Where Bonnie's help was needed most in maths</h4>
    ${r.help.length ? `<ul class="week-list">${r.help.map(h => `<li><b>${esc(h.world)}</b>: ${plural(h.helped, 'question')} needed the step card or glowing buttons${h.worst ? `, most in ${esc(h.worst.level)}` : ''}</li>`).join('')}</ul>
      <p class="note">From the last play of each maths level (the table further down has the detail).</p>` : `<p class="note">No maths question has needed the step card or glowing buttons yet.</p>`}
  </section>`;
}
function logTable(w) {
  const names = tierNames(w);
  const rows = w.levels.map((L, i) => { const l = S.logs[keyOf(w, L)]; if (!l) return '';
    return `<tr><td>${i + 1}. ${esc(L.name)}</td>${names.map((_, t) => `<td>${int(l.tiers && l.tiers[t])}</td>`).join('')}<td>${int(l.eased)}</td><td>${esc(l.when || '')}</td></tr>`; }).join('');
  if (!rows) return '';
  return `<div class="log-wrap"><table class="log"><thead><tr><th>Level (last play)</th>${names.map(t => `<th>${esc(t)}</th>`).join('')}<th>Made easier</th><th>When</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* Which fold-away parts of the grown-ups page are open: remembered while the page is redrawn (adding a prize, say). */
const parentOpen = new Set();
/* The first time a grown-up opens this area (on this device): what is here, with the prizes pointed out. */
function grownUpsTip() {
  try { if (localStorage.getItem(GROWNUPS_TIP_KEY)) return; localStorage.setItem(GROWNUPS_TIP_KEY, '1'); } catch (e) { return; }
  modal(`<h2>Welcome, grown-ups</h2>
    <p style="text-align:left">This is where you set things up for ${esc(nameOf())}:</p>
    <ul class="gu-tip">
      <li><b>Real-life prizes:</b> bones from the games can be swapped for prizes you choose. The starter ones are only ideas: change them to suit your family.</li>
      <li><b>This week:</b> what's been played, and how each answer was reached.</li>
      ${inApp() ? '<li><b>Players, reminders and back-ups</b> are here too.</li>' : '<li><b>Back up progress</b> is here too.</li>'}
    </ul>
    <div class="btns"><button class="btn green" data-a="prizes">Show me the prizes</button><button class="btn ghost" data-a="ok">Got it</button></div>`,
    a => { if (a !== 'prizes') return; parentOpen.add('prizes'); parentScreen();
      const f = $('[data-fold="prizes"]'); if (f) { f.open = true; f.scrollIntoView({ block: 'start' }); ringOn($('summary', f)); } });
}
/* The grown-ups area: one place for the whole game (24 November 2026). It used to be drawn separately inside Meadow
   Maths and Meadow Words, each with half the settings, and moving between them loaded the other game (so Bonnie said
   hello and the frog hopped about). Now it is its own page, grown-ups.html, with every world loaded, and its settings
   in five sections, one on screen at a time:
     General   sound and voice, school years, Bonnie's Walk, reminders, the full game, back-ups, feedback
     Players   the child's name, the other players, and this week's numbers
     Maths     Meadow Maths progress: open all levels, warm-ups, stars, reset, how each answer was reached
     Words     the same for Meadow Words
     Rewards   the bone balance, the real-life prizes, and the bones spent
   Meadow.grownUps() still opens it inside whatever page calls it (the tests use that); the game's own buttons go to
   grown-ups.html (openGrownUps). Every setting is saved exactly where it always was. */
const GU_TABS = [
  { id: 'general', label: 'General', title: 'General' },
  { id: 'players', label: 'Players', title: 'Players and progress' },
  { id: 'maths', label: 'Maths', title: 'Meadow Maths', subject: 'maths' },
  { id: 'words', label: 'Words', title: 'Meadow Words', subject: 'english' },
  { id: 'rewards', label: 'Rewards', title: 'Bones and prizes' },
];
const GU_TAB_KEY = 'meadow-grownups-tab';
let guTab = null;
const guTabs = () => GU_TABS.filter(t => !t.subject || subjectWorlds(t.subject).length);
function guStartTab() {
  const want = new URLSearchParams(location.search).get('tab');
  let t = want; if (!t) { try { t = sessionStorage.getItem(GU_TAB_KEY); } catch (e) {} }
  return guTabs().some(x => x.id === t) ? t : 'general';
}
/* The game's own Grown-ups buttons: the sum (over the screen the grown-up is on), then the grown-ups page. */
function openGrownUps(tab, what, open) {
  if (GAME.grownUpsPage) { if (tab) guTab = tab; if (open) parentOpen.add(open); parentGate(parentScreen, what); return; }
  parentGate(() => {
    hush();
    const from = GAME.subject === 'english' ? 'words' : GAME.subject === 'maths' ? 'maths' : 'club';
    location.href = `${GAME.assetBase || ''}grown-ups.html?from=${from}${tab ? '&tab=' + tab : ''}${open ? '&open=' + open : ''}`;
  }, what);
}
/* Leaving the grown-ups area: back to where the grown-up came from. */
function leaveParent() {
  hush();
  if (GAME.grownUpsPage) location.href = GAME.backHref || GAME.homeHref;
  else if (parentFromClub) location.href = GAME.homeHref;
  else homeScreen();
}
const GU_ICONS = {
  general: '<path d="M0 -9 a9 9 0 1 1 0 18 a9 9 0 1 1 0 -18 M0 -4 a4 4 0 1 0 0 8 a4 4 0 1 0 0 -8" fill-rule="evenodd"/><path d="M-1.8 -12 h3.6 v4 h-3.6z M-1.8 8 h3.6 v4 h-3.6z M-12 -1.8 v3.6 h4 v-3.6z M8 -1.8 v3.6 h4 v-3.6z"/>',
  players: '<circle cx="-4" cy="-4" r="4.2"/><path d="M-12 9 a8 7 0 0 1 16 0z"/><circle cx="6" cy="-2" r="3.4"/><path d="M1 9 a6.5 6 0 0 1 12 0z"/>',
  maths: '<path d="M-9 -2.2 h18 v4.4 h-18z M-2.2 -9 h4.4 v18 h-4.4z"/>',
  words: '<path d="M-10 -8 q5 -2 10 1 q5 -3 10 -1 v16 q-5 -2 -10 1 q-5 -3 -10 -1z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M0 -7 v15" stroke="currentColor" stroke-width="2"/>',
  rewards: '<path d="M-10 -3 h20 v5 h-20z M-8 2 h16 v9 h-16z"/><path d="M0 -3 v14" stroke="#FFF6E2" stroke-width="2.4"/><path d="M0 -3 q-8 -9 -8 -3 q0 3 8 3 q8 0 8 -3 q0 -6 -8 3" fill="none" stroke="currentColor" stroke-width="2.2"/>',
};
const guIcon = id => `<svg viewBox="-13 -13 26 26" aria-hidden="true" fill="currentColor">${GU_ICONS[id]}</svg>`;

function parentScreen() {
  music().screen('grownups');
  const redraw = !!$('.parent'), scrollY = redraw ? window.scrollY : 0; // a redraw stays where the grown-up was
  if (!redraw) { parentOpen.clear(); const o = new URLSearchParams(location.search).get('open'); if (o === 'prizes') parentOpen.add(o); }
  G = null; S = load();
  const tabs = guTabs();
  if (!guTab || !tabs.some(t => t.id === guTab)) guTab = guStartTab();
  const history = S.redeemed.slice().reverse().slice(0, 20);
  const allYears = yearsWithWorlds(), chosen = S.settings.years;
  const V = window.BonnieVoice, players = playerList();
  const anyReadAloud = subjectWorlds('maths').length > 0; // "read every question aloud" is the maths questions' option
  const fold = (id, title, count, body) => `<details data-fold="${id}" ${parentOpen.has(id) || (id === 'prizes' && !S.settings.prizesEdited) ? 'open' : ''}><summary><h3>${title}</h3>${count ? `<span class="note">${count}</span>` : ''}</summary>${body}</details>`;
  const shownNow = () => tabs.filter(t => t.subject).map(t => `${t.title}: ${shownYears(t.subject).map(y => 'Year ' + y).join(' + ')}`).join('. ');
  const backTo = GAME.grownUpsPage ? (GAME.backLabel || 'Clubhouse') : parentFromClub ? 'Clubhouse' : 'Back';
  const bone = boneSVG();

  const general = `
      <section><h3>Sound and voice</h3>
        <label class="tick"><input type="checkbox" id="pSfx" ${S.sound ? 'checked' : ''}><span>Sound effects</span></label>
        <label class="tick"><input type="checkbox" id="pVoice" ${S.voice ? 'checked' : ''}><span>Bonnie talks</span></label>
        <label class="tick"><input type="checkbox" id="pMusic" ${S.music ? 'checked' : ''}><span>Music on the Clubhouse, the maps and Captain Croak’s showdowns</span></label>
        ${anyReadAloud ? `<label class="tick"><input type="checkbox" id="pRead" ${S.readAloud ? 'checked' : ''}><span>Read every maths question aloud</span></label>` : ''}
        ${inApp() ? `<div class="row-btns" style="justify-content:flex-start"><button class="btn small ghost" id="testVoice" type="button">Test voice</button></div>`
          : `<label>Reading speed <input type="range" id="pRate" min="0.6" max="1.2" step="0.05" value="${S.voiceRate}"> <span id="rateVal">${S.voiceRate}</span>
          <button class="btn small ghost" id="testVoice" type="button">Test voice</button></label>
        <p class="note">${V && V.pack ? `Recorded Bonnie voice: on (${Object.keys(V.pack.clips || {}).length} clips). Reading speed only changes the device voice.` : 'Recorded Bonnie voice: not loaded, so Bonnie uses the device voice.'}</p>`}</section>
      ${allYears.length > 1 ? `<section><h3>School years</h3>
        <p class="note">Choose which years' worlds show in every game. With none ticked, the highest year that has worlds shows (now: Year ${allYears[allYears.length - 1]}). Stars, bones, hats and prizes carry over between years.</p>
        ${allYears.map(y => `<label class="tick"><input type="checkbox" data-year="${y}" ${chosen && chosen.includes(y) ? 'checked' : ''}><span>Year ${y}</span></label>`).join('')}
        <p class="note" id="yearsNow">Showing now: ${esc(shownNow())}</p></section>` : ''}
      <section><h3>Bonnie's Walk</h3>
        <p class="note">Five quick questions from the Clubhouse, mixing English and easy maths. Nothing can be failed. Choose the mix:</p>
        ${Object.entries(WALK_MIX_NAMES).map(([k, v]) => `<label class="tick"><input type="radio" name="walkMix" value="${k}" ${S.settings.walkMix === k ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('')}
        <p class="note">Walk streak: ${plural(walkInfo().streak, 'day')} in a row.</p>
        <label class="tick"><input type="checkbox" id="pTeach" ${S.settings.teachBonnie ? 'checked' : ''}><span>Teach Bonnie questions</span></label>
        <label class="tick"><input type="checkbox" id="pRace" ${S.settings.race ? 'checked' : ''}><span>Beat your time: a button for quick times tables and number bonds, against their own best time</span></label>
        <p class="note">Now and then Bonnie has a go at a maths question and ${esc(fmt('{N}'))} checks her answer: once in a walk from the second walk on, and in about half of maths levels.</p></section>
      ${remindersHTML()}
      ${inApp() ? `<section><h3>Full game</h3>${hasFullGame()
        ? '<p>The full game is unlocked. Every world is open.</p>'
        : `<p>This is the free game: Bonnie's Walk and the first level of every world.</p>
          <div class="row-btns" style="justify-content:flex-start"><button class="btn small green" id="pFull">Unlock the full game, or restore a purchase</button></div>`}</section>` : ''}
      <section><h3>Back up progress</h3>
        <p class="note">Keeps a copy of everything on this device (${inApp() ? "every player's " : ''}bones, stars, hats, themes and prizes) as a file or a code, to restore on this or another device.</p>
        <div class="row-btns" style="justify-content:flex-start"><button class="btn small green" id="backupBtn" ${window.MeadowBackup ? '' : 'disabled'}>Back up or restore</button></div></section>
      <section><h3>Tell us what you think</h3>
        <p class="note">Meadow Clubhouse collects nothing about how it's used, so the only way to hear what works, and what doesn't, is from you.</p>
        <div class="row-btns" style="justify-content:flex-start">
          <a class="btn small green" id="feedbackBtn" href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Meadow Clubhouse feedback')}">Send feedback</a>
          ${inApp() && APP_STORE_ID ? `<a class="btn small ghost" id="rateBtn" href="https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review">Rate the app</a>` : ''}</div>
        <p class="note">Or email ${SUPPORT_EMAIL}.</p></section>`;

  const playersPanel = `
      <section><h3>${inApp() ? 'Who is playing' : 'Child'}</h3>
        <form class="row-btns" id="nameForm" style="justify-content:flex-start" autocomplete="off">
          <label for="pName" style="margin:0">Playing as</label>
          <input type="text" id="pName" value="${esc(S.name || '')}" maxlength="30" autocapitalize="words" autocorrect="off" spellcheck="false" aria-label="Child's name">
          <button class="btn small" type="submit">Save name</button><span class="note" id="nameOk" aria-live="polite"></span></form>
        <p class="note" id="nameSay" aria-live="polite"></p>
        ${inApp() ? `${players.map(p => `<div class="redeem"><span><b>${esc(p.name || 'New player')}</b>${p.current ? ' (playing now)' : ''}</span>
          <span class="note gu-n">${bone}${p.bones} ${players.length > 1 ? `<button class="btn small ghost" data-rmplayer="${esc(p.id)}" data-name="${esc(p.name || 'New player')}">Remove</button>` : ''}</span></div>`).join('')}
        <p class="note">Up to ${MAX_PLAYERS} children can each have their own name, bones, stars and Bonnie outfit. To add a player or swap, tap the name at the top of the Clubhouse.${players.length > 1 ? ` Everything in the grown-ups area is for ${esc(nameOf())} only.` : ''}</p>` : ''}</section>
      ${weekPanelHTML()}`;

  const subjectPanel = t => {
    const subj = t.subject, sworlds = subjectWorlds(subj), logs = sworlds.map(w => [w, logTable(w)]).filter(x => x[1]);
    return `
      <section><h3>Progress in ${esc(t.title)}</h3>
        <label class="tick"><input type="checkbox" id="pUnlock-${subj}" data-unlock="${subj}" ${S.settings.unlockAll[subj] ? 'checked' : ''}><span>Open all levels in ${esc(t.title)}</span></label>
        ${sworlds.some(w => w.warmUps) ? `<label class="tick"><input type="checkbox" id="pWarm" ${S.settings.warmUps ? 'checked' : ''}><span>Maths warm-ups: each level starts with 2 easy questions that don't count for stars</span></label>` : ''}
        <ul class="gu-worlds">${sworlds.map(w => `<li><span>${esc(w.name)} <small>Year ${w.year}</small></span><b>${worldStars(w)} / ${w.levels.length * 3} stars</b></li>`).join('')}</ul>
        <div class="row-btns" style="justify-content:flex-start;margin-top:10px"><button class="btn small berry" data-reset="${subj}" id="resetProg-${subj}">Reset ${esc(t.title)} stars</button></div>
        <p class="note">Resetting clears this game's stars only. Bones, hats, prizes, Bonnie's treasures, the collector's book and the other game are kept.</p></section>
      ${window.Meadow.quiz ? window.Meadow.quiz.panelHTML(subj) : ''}
      <section>${fold('logs-' + subj, 'How each answer was reached', logs.length ? plural(logs.length, 'world') + ' played' : 'Nothing yet', `
        <p class="note">Counts from the last play of each level: how far Bonnie's help went on each question. <b>Made easier</b> counts questions the game quietly simplified after two answers in a row needed a lot of help.</p>
        ${logs.length ? logs.map(([w, tb]) => `<h4>${esc(w.name)}</h4>${tb}`).join('') : `<p class="note">Nothing yet. A world shows here once one of its levels has been finished.</p>`}`)}</section>
      ${sworlds.filter(w => w.grownUps).map(w => `<section><h3>${esc(w.name)}</h3>${w.grownUps({ stars: L => starsOf(w, L), log: L => S.logs[keyOf(w, L)] || null })}</section>`).join('')}`;
  };

  const rewards = `
      <section><h3 class="gu-n">Bones ${bone}<span class="chip bones" style="display:inline-flex" id="pBones">${S.bones}</span></h3>
        <p class="note gu-rank" id="pRank">Rank: <b>${esc(rankOf(S).label)}</b> · ${plural(S.earned, 'bone')} earned in all. Spending bones or lowering the balance never lowers a rank; bones added here count towards it.</p>
        <div class="row-btns" style="justify-content:flex-start">
          <button class="btn small ghost" data-bone="-10">−10</button><button class="btn small ghost" data-bone="-1">−1</button>
          <button class="btn small ghost" data-bone="1">+1</button><button class="btn small ghost" data-bone="10">+10</button></div>
        <form class="row-btns" id="boneForm" style="justify-content:flex-start;margin-top:8px" autocomplete="off">
          <input type="number" inputmode="numeric" min="0" max="99999" id="boneSet" value="${S.bones}" aria-label="Bone balance">
          <button class="btn small" type="submit">Set balance</button><span class="note" id="boneOk" aria-live="polite"></span></form>
        <details class="how" data-fold="bonesHow" ${parentOpen.has('bonesHow') ? 'open' : ''}><summary>How bones are earned</summary>
          <p class="note">In each level, the first 2 plays each day pay 1 bone for each right answer. Plays after that on the same day are extra practice: no bones per answer, but 3 bonus bones for finishing. Asking Bonnie for help pays 1 bone once per play, in any play. Each new best star pays 3 bones (only stars better than the best so far). Right answers in a row without Bonnie's help pay a streak bonus in those first 2 plays and in walks: 2 bones at 5 in a row, then 3 at 10, 15, 20 and so on. Practice is never limited, and five different levels in a day all pay normally.</p></details></section>
      <section>${fold('prizes', 'Real-life prizes', plural(S.rewards.length, 'prize'), `
        ${S.settings.prizesEdited ? '' : '<p class="prize-start">These are starter prizes. Change them to suit your family.</p>'}
        <p class="note">These show in the Bone Shop. Changes save as you type. Claiming a prize needs a grown-up to hold a button for 3 seconds.</p>
        <div id="prizeList">${S.rewards.map(p => `<div class="prize-row" data-id="${esc(p.id)}">
          <span class="pe">${MeadowArt.pic(prizePic(p.title))}</span>
          <input type="text" value="${esc(p.title)}" data-f="title" maxlength="60" aria-label="Prize name">
          <input type="number" value="${p.cost}" data-f="cost" min="1" max="9999" inputmode="numeric" aria-label="Cost in bones">
          <button class="btn small ghost" data-del="${esc(p.id)}" aria-label="Remove ${esc(p.title)}">${MeadowArt.pic('close')}</button>
          <input type="text" value="${esc(p.desc || '')}" data-f="desc" maxlength="120" class="pdesc" placeholder="Short description (optional)" aria-label="Description"></div>`).join('')}</div>
        <div class="row-btns" style="justify-content:flex-start;margin-top:8px">
          <button class="btn small" id="addPrize">+ Add prize</button>
          <button class="btn small ghost" id="resetPrizes">Use the starter prize list</button><span class="note" id="prizeOk" aria-live="polite"></span></div>`)}</section>
      <section>${fold('spent', 'Bones spent', history.length ? plural(S.redeemed.length, 'prize') + ' claimed' : 'Nothing swapped yet',
        history.length ? history.map(r => `<div class="redeem"><span><b>${esc(r.title)}</b></span><span class="note gu-n">${bone}${int(r.cost)} · ${esc(r.when || '')}</span></div>`).join('') : '<p class="note">Nothing swapped yet.</p>')}
      </section>`;

  const panel = t => t.id === 'general' ? general : t.id === 'players' ? playersPanel : t.id === 'rewards' ? rewards : subjectPanel(t);
  show(`
    <div class="card parent gu">
      <div class="gu-top">
        <button class="gu-back" id="back" aria-label="Back to the ${esc(backTo === 'Back' ? 'game' : backTo)}"><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M5 -8 L-4 0 L5 8" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${esc(backTo)}</span></button>
        <h2>Grown-ups</h2>
      </div>
      <div class="gu-tabs" role="tablist" aria-label="Grown-ups sections">${tabs.map(t => `<button type="button" role="tab" class="gu-tab" id="guTab-${t.id}" data-tab="${t.id}" aria-controls="guPanel-${t.id}" aria-selected="${t.id === guTab}" tabindex="${t.id === guTab ? 0 : -1}">${guIcon(t.id)}<span>${t.label}</span></button>`).join('')}</div>
      ${tabs.map(t => `<div class="gu-panel" role="tabpanel" id="guPanel-${t.id}" aria-labelledby="guTab-${t.id}" ${t.id === guTab ? '' : 'hidden'}><h2 class="gu-h">${esc(t.title)}</h2>${panel(t)}</div>`).join('')}
    </div>`);
  if (redraw) window.scrollTo(0, scrollY);
  else grownUpsTip();
  // the sections: switching is immediate (every section is already drawn), and remembered while the app is open
  const pick = (id, focus) => {
    guTab = id; try { sessionStorage.setItem(GU_TAB_KEY, id); } catch (e) {}
    $$('.gu-tab').forEach(b => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
    $$('.gu-panel').forEach(p => { p.hidden = p.id !== 'guPanel-' + id; });
    window.scrollTo(0, 0);
  };
  $$('.gu-tab').forEach(b => b.onclick = () => { if (b.dataset.tab !== guTab) { sfx.pop(); pick(b.dataset.tab); } });
  $('.gu-tabs').addEventListener('keydown', e => {
    const ids = tabs.map(t => t.id), i = ids.indexOf(guTab);
    const n = e.key === 'ArrowRight' ? ids[(i + 1) % ids.length] : e.key === 'ArrowLeft' ? ids[(i - 1 + ids.length) % ids.length] : e.key === 'Home' ? ids[0] : e.key === 'End' ? ids[ids.length - 1] : null;
    if (n) { e.preventDefault(); pick(n, true); }
  });
  $$('.parent details[data-fold]').forEach(d => d.addEventListener('toggle', () => { if (d.open) parentOpen.add(d.dataset.fold); else parentOpen.delete(d.dataset.fold); }));
  // Bonnie only says a name she has a recording of; for any other name she says the same lines without it.
  const nameSay = () => {
    const v = $('#pName').value.trim(), BV = window.BonnieVoice;
    $('#nameSay').textContent = !v || !BV || !BV.pack ? '' : BV.canSay(v) ? `Bonnie can say this name` : `Bonnie will write this name but not say it. She says "Well done!" where she would say "Well done, ${nameCase(v)}!"`;
  };
  nameSay(); $('#pName').oninput = nameSay;
  if (window.BonnieVoice && !window.BonnieVoice.pack && window.BonnieVoice.loading) window.BonnieVoice.loading.then(() => { if ($('#nameSay')) nameSay(); });
  $('#nameForm').onsubmit = e => {
    e.preventDefault();
    const v = $('#pName').value.trim();
    if (!v) { $('#pName').value = S.name || ''; $('#nameOk').textContent = 'A name is needed.'; return; }
    mutate(s => { s.name = v; }); parentScreen(); $('#nameOk').innerHTML = SAVED;
  };
  $('#back').onclick = leaveParent;
  if ($('#pFull')) $('#pFull').onclick = unlockScreen;
  remindersWire();
  $$('[data-rmplayer]').forEach(b => b.onclick = () => modal(`<h2>Remove ${esc(b.dataset.name)}?</h2>
    <p>${esc(b.dataset.name)}'s bones, stars, outfits and prizes will be deleted from this device. This can't be undone.</p>
    <div class="btns"><button class="btn berry" data-a="yes">Remove</button><button class="btn ghost" data-a="no">Keep</button></div>`,
    a => { if (a === 'yes') { removePlayer(b.dataset.rmplayer); S = load(); parentScreen(); } }));
  const showRank = () => { const r = $('#pRank'); if (r) r.innerHTML = `Rank: <b>${esc(rankOf(S).label)}</b> · ${plural(S.earned, 'bone')} earned in all. Spending bones or lowering the balance never lowers a rank; bones added here count towards it.`; };
  $$('[data-bone]').forEach(b => b.onclick = () => { mutate(s => { s.bones = Math.max(0, s.bones + +b.dataset.bone); }); $('#pBones').textContent = S.bones; $('#boneSet').value = S.bones; showRank(); });
  $('#boneForm').onsubmit = e => { e.preventDefault(); const v = int($('#boneSet').value, 0, 99999); mutate(s => { s.bones = v; }); $('#pBones').textContent = S.bones; $('#boneSet').value = S.bones; showRank(); $('#boneOk').innerHTML = SAVED; };
  // prizes save as you type
  const prizeOk = () => { $('#prizeOk').innerHTML = SAVED; };
  $('#prizeList').addEventListener('input', e => {
    const row = e.target.closest('[data-id]'), f = e.target.dataset.f; if (!row || !f) return;
    mutate(s => { const r = s.rewards.find(x => x.id === row.dataset.id); if (!r) return;
      if (f === 'cost') { const v = int(e.target.value, 0, 9999); if (v > 0) r.cost = v; } else r[f] = e.target.value;
      s.settings.prizesEdited = true; });
    if (f === 'title') $('.pe', row).innerHTML = MeadowArt.pic(prizePic(e.target.value));
    prizeOk();
  });
  $('#prizeList').addEventListener('change', e => { // tidy a box when the grown-up leaves it
    const row = e.target.closest('[data-id]'), f = e.target.dataset.f; if (!row) return;
    const r = S.rewards.find(x => x.id === row.dataset.id); if (!r) return;
    if (f === 'cost') e.target.value = r.cost;
    if (f === 'title' && !String(r.title).trim()) { mutate(s => { s.rewards.find(x => x.id === r.id).title = 'Prize'; }); e.target.value = 'Prize'; }
  });
  $$('[data-del]').forEach(b => b.onclick = () => {
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again'; return; }
    mutate(s => { s.rewards = s.rewards.filter(r => r.id !== b.dataset.del); s.settings.prizesEdited = true; }); parentScreen();
  });
  $('#addPrize').onclick = () => { const id = 'r' + Date.now().toString(36); mutate(s => { s.rewards.push({ id, title: 'New prize', desc: '', cost: 50 }); s.settings.prizesEdited = true; }); parentScreen();
    const inp = $(`[data-id="${id}"] [data-f="title"]`); if (inp) { inp.focus(); inp.select(); } };
  $('#resetPrizes').onclick = () => modal(`<h2>Use the starter prizes?</h2><p>This replaces all prizes with the 12 starter prizes.</p>
    <div class="btns"><button class="btn berry" data-a="yes">Yes, replace</button><button class="btn ghost" data-a="no">Keep mine</button></div>`, a => {
    if (a === 'yes') { mutate(s => { s.rewards = STARTER_PRIZES.map(r => ({ ...r })); s.settings.prizesEdited = true; }); parentScreen(); } });
  $('#pSfx').onchange = e => mutate(s => { s.sound = e.target.checked; });
  $$('[name="walkMix"]').forEach(r => r.onchange = () => { if (r.checked) mutate(s => { s.settings.walkMix = r.value; }); });
  $('#pVoice').onchange = e => { mutate(s => { s.voice = e.target.checked; }); if (!S.voice) hush(); };
  $('#pMusic').onchange = e => { mutate(s => { s.music = e.target.checked; }); music().refresh(); };
  if ($('#pRead')) $('#pRead').onchange = e => mutate(s => { s.readAloud = e.target.checked; });
  if ($('#pRate')) { // the website only: in the app nearly every line is a recording, which the speed doesn't change
    $('#pRate').oninput = e => { $('#rateVal').textContent = e.target.value; };
    $('#pRate').onchange = e => mutate(s => { s.voiceRate = +e.target.value; });
  }
  $('#testVoice').onclick = () => say(GAME.testVoice || LINES.testVoice);
  $$('[data-year]').forEach(b => b.onchange = () => {
    const ys = $$('[data-year]').filter(x => x.checked).map(x => +x.dataset.year);
    mutate(s => { s.settings.years = ys.length ? ys : null; });
    if ($('#yearsNow')) $('#yearsNow').textContent = `Showing now: ${shownNow()}`;
  });
  $$('[data-unlock]').forEach(b => b.onchange = () => mutate(s => { s.settings.unlockAll[b.dataset.unlock] = b.checked; }));
  if ($('#pWarm')) $('#pWarm').onchange = e => mutate(s => { s.settings.warmUps = e.target.checked; });
  if ($('#pRace')) $('#pRace').onchange = e => mutate(s => { s.settings.race = e.target.checked; });
  if ($('#pTeach')) $('#pTeach').onchange = e => mutate(s => { s.settings.teachBonnie = e.target.checked; });
  $('#backupBtn').onclick = () => window.MeadowBackup && window.MeadowBackup.open();
  $$('[data-reset]').forEach(btn => btn.onclick = () => {
    const t = GU_TABS.find(x => x.subject === btn.dataset.reset), sworlds = subjectWorlds(t.subject);
    modal(`<h2>Reset ${esc(t.title)} stars?</h2><p>All stars in ${esc(t.title)} will be cleared. Bones and prizes are kept.</p>
    <div class="btns"><button class="btn berry" data-a="yes">Reset</button><button class="btn ghost" data-a="no">Cancel</button></div>`, a => {
      if (a !== 'yes') return;
      const prefixes = sworlds.map(w => w.id + '/');
      mutate(s => { [s.stars, s.logs].forEach(o => Object.keys(o).forEach(k => { if (prefixes.some(p => k.startsWith(p))) delete o[k]; }));
        s.starLog = s.starLog.filter(e => !prefixes.some(p => e.key.startsWith(p))); });
      parentScreen();
    });
  });
}

/* =========================================================
   EVERY LINE BONNIE CAN SAY (for tools/make-voice.mjs)
   Core lines + the game's greetings + each world's lines().
   ========================================================= */
function spokenLines(game = GAME) {
  const out = new Set(), add = (...xs) => xs.forEach(x => x && out.add(fmt(x)));
  add(LINES.extraPractice, LINES.extraDone, LINES.warmUp, ...LINES.walkStart, ...LINES.walkOops, ...LINES.walkDone, LINES.walkStop, LINES.levelStop);
  if (!game || game.walk) add(...digLines());
  add(...LINES.praise, LINES.watched, ...LINES.oops, ...LINES.tickles, ...LINES.tickleEgg, ...Object.values(LINES.finish), LINES.already3, ...Object.values(LINES.stillBest),
    LINES.locked, LINES.paid, LINES.fullGame, LINES.tipWalk, LINES.tipAsk, LINES.tipShop, LINES.shownAll, LINES.shopWelcome, ...LINES.shopBack, ...LINES.hatOn, ...LINES.hatOff, ...LINES.toyOut, ...LINES.toyOff, ...(!game || game.subject === 'maths' ? Object.values(LINES.race) : []), ...(!game || GU_TABS.some(t => t.subject === game.subject) ? quizLines() : []), ...LINES.theme, LINES.grownUp, LINES.prize, (game && game.testVoice) || LINES.testVoice);
  [1, 2, 3].forEach(st => [1, 2].forEach(p => { if (st <= p) add(fmt(LINES.finish[st]) + ' ' + LINES.stillBest[p]); }));
  [1, 2, 3].forEach(st => add(fmt(LINES.finish[st]) + ' ' + LINES.already3));
  HATS.filter(h => h.cost > 0).forEach(h => add(`Thank you {N}! I love my ${h.name}!`));
  COATS.filter(c => c.cost > 0).forEach(c => add(`Thank you {N}! I love my ${c.line}!`));
  STARTER_PRIZES.forEach(p => add(`Hooray, {N}! Tell your grown-up you unlocked: ${p.title}!`));
  add(...LINES.rankUp, LINES.rankTop); // Ranks (1.2)
  if (visitors()) add(...visitors().lines()); // the daily visitors (1.3)
  if (game) add(...(game.greets || []));
  WORLDS.filter(w => !game || w.subject === game.subject).forEach(w => {
    add(...(w.praise || []));
    if (w.lines) (w.lines({ fmt, esc }) || []).forEach(x => add(x)); // a world's lines() returns an array of strings
  });
  return [...out];
}
const quizLines = () => Object.values(LINES.quiz).flatMap(x => typeof x === 'string' ? [x] : Object.values(x));
/* Sentences with numbers in them, from each world's numberLines(). tools/make-voice.mjs cuts them at the numbers and
   records the words in between, so Bonnie's voice can join them up with number clips. */
function numberLines(game = GAME) {
  const out = new Set();
  RANKS.slice(0, -1).forEach(r => [12, 1].forEach(n => out.add(fmt(LINES.rankNow(r.said, n, RANKS[r.i + 1].said))))); // Ranks (1.2)
  WORLDS.filter(w => !game || w.subject === game.subject).forEach(w => { if (w.numberLines) (w.numberLines() || []).forEach(x => x && out.add(fmt(x))); });
  return [...out];
}
/* Lines other speakers say, by who: { captain: [...] } (a world's host: { who, lines }) */
function hostLines(game = GAME) {
  const out = { captain: new Set(bossLines()) }; // Boss levels (1.2): Captain Croak is every world's boss
  WORLDS.filter(w => !game || w.subject === game.subject).forEach(w => {
    const h = w.host; if (!h || !h.who || !h.lines) return;
    const set = out[h.who] || (out[h.who] = new Set());
    h.lines.forEach(x => x && set.add(fmt(x)));
  });
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
}

/* =========================================================
   STYLES (Meadow Words' storybook look)
   ========================================================= */
const CSS = `
:root{
  --card:#FDFBF7; --card-edge:#EADFCB; --ink:#4A3B2C; --ink-soft:#7A6A58;
  --accent:#E07A3F; --accent-dark:#B85C26; --leaf:#6BA368; --leaf-dark:#4C7E4A;
  --sky:#BFE3F0; --wood:#D9A86C; --wood-light:#EDC994; --wood-dark:#9A6A3A;
  --gold:#F2C14E; --berry:#D9596B; --berry-dark:#A93E4F; --line:#E8DCC8;
  --bg1:#F6EBD3; --bg2:#E7D9B8; --on-bg:#4A3B2C;
  --shadow:0 6px 0 rgba(74,59,44,.12), 0 14px 28px rgba(74,59,44,.10);
  --radius:22px;
  --fur:#9a6440; --fur-dk:#74472a; --fur-lt:#c99568;
  --font-ui:'Fredoka','Trebuchet MS',system-ui,sans-serif;
  --font-read:'Andika','Comic Sans MS','Trebuchet MS',sans-serif;
}
body[data-theme="sunset"]{--bg1:#FFE3D0;--bg2:#F7B9A0;background:radial-gradient(900px 600px at 85% 105%,rgba(255,190,110,.55),transparent 65%),radial-gradient(1000px 650px at 0% 0%,rgba(247,150,140,.35),transparent 60%),radial-gradient(800px 600px at 100% 0%,rgba(170,130,200,.28),transparent 60%),#FFF1E6;background-attachment:fixed}
body[data-theme="night"]{--on-bg:#F3EEDF;--accent:#B58BE0;--accent-dark:#8A62B8;background:radial-gradient(700px 500px at 85% 0%,rgba(120,130,200,.35),transparent 60%),radial-gradient(900px 700px at 0% 100%,rgba(60,40,110,.45),transparent 60%),#1C2140;background-attachment:fixed}
body[data-theme="autumn"]{--accent:#C9532B;--accent-dark:#963A1B;background:radial-gradient(900px 600px at 0% 0%,rgba(224,138,60,.38),transparent 60%),radial-gradient(900px 600px at 100% 100%,rgba(201,83,43,.26),transparent 60%),#FBEBD0!important;background-attachment:fixed}
body[data-theme="rainbow"]{--accent:#7A5BC0;--accent-dark:#583F92;background:radial-gradient(1200px 700px at 50% 118%,transparent 58%,rgba(169,139,216,.4) 59% 62%,rgba(111,178,232,.4) 63% 66%,rgba(139,203,118,.4) 67% 70%,rgba(255,224,122,.5) 71% 74%,rgba(246,163,92,.4) 75% 78%,rgba(238,122,122,.4) 79% 82%,transparent 83%),linear-gradient(#CFEBFA,#F2FAFE)!important;background-attachment:fixed}
body[data-theme="candy"]{--accent:#C94A7E;--accent-dark:#97305A;background:repeating-linear-gradient(45deg,#FFE3EE 0 26px,#FFF3F8 26px 52px)!important;background-attachment:fixed}
body[data-theme="snow"]{--accent:#2F8FB0;--accent-dark:#1F6A85;background:radial-gradient(900px 600px at 10% 0%,rgba(180,212,240,.6),transparent 60%),radial-gradient(800px 600px at 100% 100%,rgba(255,255,255,.9),transparent 60%),#EEF5FB;background-attachment:fixed}
body[data-theme="christmas"]{--on-bg:#FFF4E0;--accent:#D9443A;--accent-dark:#A82E27;background:radial-gradient(700px 500px at 15% 0%,rgba(242,193,78,.22),transparent 60%),radial-gradient(900px 650px at 100% 100%,rgba(217,68,58,.32),transparent 60%),radial-gradient(800px 600px at 0% 100%,rgba(80,160,105,.35),transparent 60%),#173B2C!important;background-attachment:fixed}
body[data-theme="christmas"]::before{content:'';position:fixed;left:0;right:0;pointer-events:none;z-index:1;top:0;height:48px;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='48' ><path d='M0 5 Q40 29 80 5 Q120 29 160 5' fill='none' stroke='%23203026' stroke-width='2'/><circle cx='20' cy='26' r='11' fill='%23FF5A4E' opacity='.28'><animate attributeName='opacity' values='.1;.45;.1' dur='1.6s' begin='0s' repeatCount='indefinite'/></circle><rect x='17' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='20' cy='25' rx='5' ry='7' fill='%23FF5A4E'/><ellipse cx='18.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/><circle cx='60' cy='26' r='11' fill='%23FFD24A' opacity='.28'><animate attributeName='opacity' values='.1;.45;.1' dur='1.9500000000000002s' begin='0.4s' repeatCount='indefinite'/></circle><rect x='57' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='60' cy='25' rx='5' ry='7' fill='%23FFD24A'/><ellipse cx='58.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/><circle cx='100' cy='26' r='11' fill='%236EDB7A' opacity='.28'><animate attributeName='opacity' values='.1;.45;.1' dur='2.3s' begin='0.8s' repeatCount='indefinite'/></circle><rect x='97' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='100' cy='25' rx='5' ry='7' fill='%236EDB7A'/><ellipse cx='98.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/><circle cx='140' cy='26' r='11' fill='%236AB8FF' opacity='.28'><animate attributeName='opacity' values='.1;.45;.1' dur='2.65s' begin='1.2000000000000002s' repeatCount='indefinite'/></circle><rect x='137' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='140' cy='25' rx='5' ry='7' fill='%236AB8FF'/><ellipse cx='138.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/></svg>") repeat-x 0 0/160px 48px}
body[data-theme="christmas"]::after{content:'';position:fixed;left:0;right:0;pointer-events:none;z-index:1;top:0;bottom:0;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300' ><circle cx='153' cy='126' r='1.7' fill='%23fff' opacity='0.91'/><circle cx='16' cy='110' r='2.0' fill='%23fff' opacity='0.82'/><circle cx='277' cy='154' r='1.7' fill='%23fff' opacity='0.71'/><circle cx='85' cy='109' r='2.2' fill='%23fff' opacity='0.68'/><circle cx='159' cy='184' r='1.8' fill='%23fff' opacity='0.91'/><circle cx='137' cy='259' r='2.5' fill='%23fff' opacity='0.80'/><circle cx='155' cy='151' r='2.6' fill='%23fff' opacity='0.93'/><circle cx='119' cy='212' r='1.9' fill='%23fff' opacity='0.78'/><circle cx='105' cy='99' r='2.1' fill='%23fff' opacity='0.87'/><circle cx='263' cy='33' r='2.9' fill='%23fff' opacity='0.58'/><circle cx='122' cy='46' r='1.5' fill='%23fff' opacity='0.95'/><circle cx='66' cy='190' r='1.7' fill='%23fff' opacity='0.73'/><circle cx='178' cy='41' r='3.1' fill='%23fff' opacity='0.90'/><circle cx='267' cy='266' r='3.0' fill='%23fff' opacity='0.85'/><circle cx='83' cy='3' r='1.8' fill='%23fff' opacity='0.58'/><circle cx='0' cy='185' r='1.8' fill='%23fff' opacity='0.85'/></svg>") 0 0/300px 300px,url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='440' height='440' ><circle cx='215' cy='303' r='2.9' fill='%23fff' opacity='0.90'/><circle cx='103' cy='165' r='4.2' fill='%23fff' opacity='0.60'/><circle cx='215' cy='1' r='4.2' fill='%23fff' opacity='0.80'/><circle cx='406' cy='9' r='4.2' fill='%23fff' opacity='0.63'/><circle cx='426' cy='249' r='3.8' fill='%23fff' opacity='0.66'/><circle cx='98' cy='92' r='3.5' fill='%23fff' opacity='0.57'/><circle cx='339' cy='308' r='3.8' fill='%23fff' opacity='0.75'/><circle cx='14' cy='49' r='4.2' fill='%23fff' opacity='0.60'/><circle cx='303' cy='393' r='2.5' fill='%23fff' opacity='0.90'/></svg>") 0 0/440px 440px;animation:meadowSnow 26s linear infinite}
@keyframes meadowSnow{to{background-position:40px 300px,-60px 880px}}
body[data-theme="sea"]{--accent:#1E8C96;--accent-dark:#136A72;--bg1:#D4F3F1;--bg2:#6FBCD3;background:radial-gradient(800px 500px at 50% -10%,rgba(255,255,255,.55),transparent 60%),radial-gradient(900px 600px at 0% 100%,rgba(40,120,160,.35),transparent 60%),linear-gradient(180deg,#D4F3F1,#97D6E0 50%,#5FAFC8)!important;background-attachment:fixed}
body[data-theme="sea"]::before{content:'';position:fixed;left:0;right:0;pointer-events:none;z-index:1;top:0;bottom:0;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='420' ><circle cx='0' cy='387' r='5.6' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='-1.9599999999999997' cy='385.04' r='1.2' fill='%23fff' opacity='.75'/><circle cx='55' cy='306' r='7.8' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='52.27' cy='303.27' r='1.7' fill='%23fff' opacity='.75'/><circle cx='86' cy='316' r='9.8' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='82.57' cy='312.57' r='2.2' fill='%23fff' opacity='.75'/><circle cx='141' cy='287' r='8.7' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='137.955' cy='283.955' r='1.9' fill='%23fff' opacity='.75'/><circle cx='212' cy='102' r='6.4' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='209.76' cy='99.76' r='1.4' fill='%23fff' opacity='.75'/><circle cx='184' cy='293' r='3.5' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='182.775' cy='291.775' r='0.8' fill='%23fff' opacity='.75'/><circle cx='178' cy='197' r='11.3' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='174.045' cy='193.045' r='2.5' fill='%23fff' opacity='.75'/><circle cx='210' cy='52' r='7.6' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='207.34' cy='49.34' r='1.7' fill='%23fff' opacity='.75'/><circle cx='240' cy='289' r='8.8' fill='%23fff' fill-opacity='.12' stroke='%23fff' stroke-opacity='.6' stroke-width='1.5'/><circle cx='236.92' cy='285.92' r='1.9' fill='%23fff' opacity='.75'/></svg>") 0 0/260px 420px,url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='340' height='560' ><circle cx='196' cy='511' r='8.0' fill='%23fff' fill-opacity='.1' stroke='%23fff' stroke-opacity='.5' stroke-width='1.2'/><circle cx='127' cy='188' r='7.5' fill='%23fff' fill-opacity='.1' stroke='%23fff' stroke-opacity='.5' stroke-width='1.2'/><circle cx='113' cy='85' r='4.3' fill='%23fff' fill-opacity='.1' stroke='%23fff' stroke-opacity='.5' stroke-width='1.2'/><circle cx='146' cy='165' r='8.1' fill='%23fff' fill-opacity='.1' stroke='%23fff' stroke-opacity='.5' stroke-width='1.2'/><circle cx='190' cy='408' r='7.8' fill='%23fff' fill-opacity='.1' stroke='%23fff' stroke-opacity='.5' stroke-width='1.2'/><circle cx='20' cy='153' r='5.9' fill='%23fff' fill-opacity='.1' stroke='%23fff' stroke-opacity='.5' stroke-width='1.2'/></svg>") 120px 0/340px 560px,url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100' preserveAspectRatio='none'><defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='%23fff' stop-opacity='.42'/><stop offset='1' stop-color='%23fff' stop-opacity='0'/></linearGradient></defs><polygon points='8,0 14,0 28,100 16,100' fill='url(%23g)'/><polygon points='26,0 30,0 44,100 32,100' fill='url(%23g)'/><polygon points='47,0 54,0 68,100 56,100' fill='url(%23g)'/><polygon points='66,0 71,0 85,100 73,100' fill='url(%23g)'/><polygon points='86,0 92,0 106,100 94,100' fill='url(%23g)'/></svg>") 0 0/100% 75% no-repeat;animation:meadowBubbles 30s linear infinite}
@keyframes meadowBubbles{to{background-position:0 -840px,120px -560px,0 0}}
body[data-theme="sea"] .meadow{background:radial-gradient(9px 6px at 12% 50%,#F2C9A0 40%,transparent 44%),radial-gradient(6px 5px at 30% 62%,#fff 40%,transparent 44%),radial-gradient(10px 7px at 55% 45%,#F7D2A0 40%,transparent 44%),radial-gradient(6px 5px at 72% 60%,#C9B48A 40%,transparent 44%),radial-gradient(9px 6px at 90% 48%,#F2C9A0 40%,transparent 44%),linear-gradient(180deg,transparent 0 20%,#EBD9A6 20% 100%)}
/* 1.2 themes (18 November 2026): 8-Bit Meadow, Outer Space, Volcano Island */
body[data-theme="pixel"]{--accent:#2E86DE;--accent-dark:#1F5FA3;--bg1:#CBEFFF;--bg2:#8ED3FF;--radius:10px;background:linear-gradient(180deg,#8ED3FF,#CBEFFF 75%)!important;background-attachment:fixed}
body[data-theme="pixel"]::before{content:'';position:fixed;left:0;right:0;pointer-events:none;z-index:1;top:0;bottom:0;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='320' height='220' shape-rendering='crispEdges'><g fill='%23fff' opacity='.92'><rect x='40' y='40' width='48' height='8'/><rect x='32' y='48' width='72' height='8'/><rect x='24' y='56' width='88' height='8'/><rect x='208' y='128' width='32' height='8'/><rect x='200' y='136' width='56' height='8'/><rect x='192' y='144' width='72' height='8'/></g></svg>") 0 0/320px 220px;animation:pixelClouds 90s linear infinite}
@keyframes pixelClouds{to{background-position:320px 0}}
body[data-theme="pixel"] .meadow{border-radius:0;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='90' shape-rendering='crispEdges'><rect y='16' width='64' height='74' fill='%2363C74D'/><rect y='8' width='16' height='8' fill='%2363C74D'/><rect x='32' y='12' width='16' height='4' fill='%2363C74D'/><rect y='44' width='64' height='46' fill='%234FA83D'/><rect x='16' y='36' width='8' height='8' fill='%234FA83D'/><rect x='48' y='40' width='8' height='4' fill='%234FA83D'/><rect x='6' y='0' width='6' height='6' fill='%23F7D96B'/><rect x='40' y='4' width='6' height='6' fill='%23fff'/><rect x='56' y='22' width='4' height='4' fill='%23F7D96B'/></svg>") repeat-x 0 0/64px 90px}
body[data-theme="space"]{--on-bg:#EEF1FF;--accent:#3D8FD9;--accent-dark:#2A6AAB;background:radial-gradient(circle 64px at 88% 13%,#F6B66A 0 55%,#D9783A 92%,transparent 100%),radial-gradient(circle 20px at 10% 30%,#9FD3F0 0 60%,#5C9CC4 95%,transparent 100%),radial-gradient(900px 600px at 0% 100%,rgba(90,70,180,.38),transparent 60%),#0F1430!important;background-attachment:fixed}
body[data-theme="space"]::before{content:'';position:fixed;left:0;right:0;pointer-events:none;z-index:1;top:0;bottom:0;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300' ><circle cx='165' cy='77' r='1.5' fill='%23fff' opacity='0.5'/><circle cx='37' cy='274' r='0.8' fill='%23fff' opacity='0.85'/><circle cx='298' cy='29' r='2' fill='%23fff' opacity='0.7'/><circle cx='19' cy='44' r='1.5' fill='%23fff' opacity='1'/><circle cx='35' cy='123' r='0.8' fill='%23fff' opacity='1'/><circle cx='30' cy='289' r='0.8' fill='%23fff' opacity='0.7'/><circle cx='298' cy='31' r='2' fill='%23fff' opacity='1'/><circle cx='25' cy='113' r='0.8' fill='%23fff' opacity='0.7'/><circle cx='148' cy='214' r='1' fill='%23fff' opacity='0.5'/><circle cx='292' cy='157' r='2' fill='%23fff' opacity='0.7'/><circle cx='52' cy='297' r='2' fill='%23fff' opacity='0.7'/><circle cx='190' cy='49' r='2' fill='%23fff' opacity='0.5'/><circle cx='288' cy='30' r='2' fill='%23fff' opacity='0.7'/><circle cx='254' cy='272' r='1.5' fill='%23fff' opacity='0.85'/><circle cx='238' cy='299' r='1.5' fill='%23fff' opacity='0.85'/><circle cx='153' cy='127' r='1' fill='%23fff' opacity='0.7'/><circle cx='41' cy='294' r='1.2' fill='%23fff' opacity='1'/><circle cx='175' cy='229' r='1.2' fill='%23fff' opacity='0.5'/><circle cx='60' cy='262' r='1.5' fill='%23fff' opacity='0.7'/><circle cx='175' cy='77' r='1.5' fill='%23fff' opacity='1'/><circle cx='20' cy='39' r='2' fill='%23fff' opacity='0.85'/><circle cx='174' cy='179' r='2' fill='%23fff' opacity='1'/><circle cx='296' cy='233' r='0.8' fill='%23fff' opacity='0.5'/><circle cx='138' cy='242' r='0.8' fill='%23fff' opacity='0.5'/><circle cx='158' cy='295' r='1.5' fill='%23fff' opacity='0.85'/><circle cx='197' cy='177' r='0.8' fill='%23fff' opacity='1'/><circle cx='181' cy='86' r='2' fill='%23fff' opacity='0.5'/><circle cx='252' cy='30' r='1' fill='%23fff' opacity='0.85'/><circle cx='66' cy='126' r='1.5' fill='%23fff' opacity='1'/><circle cx='254' cy='41' r='1' fill='%23fff' opacity='1'/><circle cx='205' cy='281' r='1.2' fill='%23fff' opacity='0.7'/><circle cx='220' cy='281' r='1.2' fill='%23fff' opacity='1'/><circle cx='183' cy='194' r='1' fill='%23fff' opacity='0.7'/><circle cx='42' cy='90' r='1' fill='%23fff' opacity='0.7'/></svg>") 0 0/300px 300px,url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='460' height='460' ><circle cx='337' cy='119' r='1.6' fill='%23CFE0FF' opacity='1'/><circle cx='93' cy='134' r='2' fill='%23fff' opacity='0.6'/><circle cx='214' cy='273' r='2' fill='%23FFE9B0' opacity='1'/><circle cx='163' cy='64' r='2.4' fill='%23FFE9B0' opacity='1'/><circle cx='335' cy='346' r='2.4' fill='%23fff' opacity='0.8'/><circle cx='460' cy='445' r='2.4' fill='%23FFE9B0' opacity='0.8'/><circle cx='203' cy='204' r='2' fill='%23fff' opacity='0.8'/><circle cx='324' cy='205' r='1.6' fill='%23fff' opacity='0.6'/><circle cx='106' cy='225' r='1.6' fill='%23fff' opacity='0.8'/><circle cx='307' cy='26' r='1.6' fill='%23fff' opacity='1'/></svg>") 0 0/460px 460px;animation:spaceDrift 120s linear infinite}
@keyframes spaceDrift{to{background-position:-300px 0,-920px 0}}
body[data-theme="space"] .meadow{background:radial-gradient(18px 7px at 15% 55%,#6E7389 40%,transparent 44%),radial-gradient(12px 5px at 48% 70%,#6E7389 40%,transparent 44%),radial-gradient(20px 8px at 80% 50%,#6E7389 40%,transparent 44%),linear-gradient(180deg,transparent 0 20%,#9EA3B8 20% 100%)}
body[data-theme="volcano"]{--on-bg:#FFF1E0;--accent:#E8622C;--accent-dark:#B8461A;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='200'><path d='M0 200 L130 60 Q150 46 170 52 Q190 46 210 60 L360 200 Z' fill='%23472A23'/><path d='M130 60 Q150 46 170 52 Q190 46 210 60 L196 74 Q186 64 176 84 Q166 66 154 76 Z' fill='%23FF7A30'/><path d='M176 84 Q172 120 160 150 Q182 126 186 92 Z' fill='%23FF8A3D' opacity='.9'/><circle cx='160' cy='34' r='12' fill='%235A3A32' opacity='.8'/><circle cx='182' cy='18' r='16' fill='%235A3A32' opacity='.7'/><circle cx='204' cy='4' r='12' fill='%235A3A32' opacity='.55'/></svg>") 88% calc(100% - 70px)/360px 200px no-repeat,radial-gradient(1100px 520px at 50% 118%,rgba(255,120,40,.62),transparent 65%),radial-gradient(700px 500px at 100% 0%,rgba(130,45,30,.5),transparent 60%),#2A1A17!important;background-attachment:fixed}
body[data-theme="volcano"]::before{content:'';position:fixed;left:0;right:0;pointer-events:none;z-index:1;top:0;bottom:0;background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='280' height='420' ><circle cx='77' cy='274' r='1.2' fill='%23FFC14D' opacity='0.9'/><circle cx='13' cy='36' r='1.6' fill='%23FF6A2A' opacity='0.7'/><circle cx='76' cy='324' r='2' fill='%23FFC14D' opacity='0.9'/><circle cx='186' cy='242' r='1.2' fill='%23FF8A3D' opacity='0.7'/><circle cx='238' cy='245' r='2.6' fill='%23FFC14D' opacity='0.5'/><circle cx='73' cy='52' r='2' fill='%23FF6A2A' opacity='0.7'/><circle cx='245' cy='354' r='1.6' fill='%23FF6A2A' opacity='0.5'/><circle cx='105' cy='270' r='2' fill='%23FF8A3D' opacity='0.9'/><circle cx='278' cy='13' r='2' fill='%23FF6A2A' opacity='0.5'/><circle cx='133' cy='265' r='2' fill='%23FF8A3D' opacity='0.7'/><circle cx='114' cy='272' r='2' fill='%23FF6A2A' opacity='0.5'/><circle cx='99' cy='412' r='1.6' fill='%23FFC14D' opacity='0.9'/><circle cx='116' cy='102' r='2.6' fill='%23FFC14D' opacity='0.9'/><circle cx='14' cy='14' r='2' fill='%23FFC14D' opacity='0.7'/><circle cx='99' cy='354' r='2' fill='%23FFC14D' opacity='0.9'/><circle cx='178' cy='186' r='1.2' fill='%23FF8A3D' opacity='0.5'/><circle cx='116' cy='240' r='1.6' fill='%23FFC14D' opacity='0.5'/><circle cx='247' cy='319' r='1.2' fill='%23FFC14D' opacity='0.9'/></svg>") 0 0/280px 420px,url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='280' height='420' ><circle cx='77' cy='274' r='1.2' fill='%23FFC14D' opacity='0.9'/><circle cx='13' cy='36' r='1.6' fill='%23FF6A2A' opacity='0.7'/><circle cx='76' cy='324' r='2' fill='%23FFC14D' opacity='0.9'/><circle cx='186' cy='242' r='1.2' fill='%23FF8A3D' opacity='0.7'/><circle cx='238' cy='245' r='2.6' fill='%23FFC14D' opacity='0.5'/><circle cx='73' cy='52' r='2' fill='%23FF6A2A' opacity='0.7'/><circle cx='245' cy='354' r='1.6' fill='%23FF6A2A' opacity='0.5'/><circle cx='105' cy='270' r='2' fill='%23FF8A3D' opacity='0.9'/><circle cx='278' cy='13' r='2' fill='%23FF6A2A' opacity='0.5'/><circle cx='133' cy='265' r='2' fill='%23FF8A3D' opacity='0.7'/><circle cx='114' cy='272' r='2' fill='%23FF6A2A' opacity='0.5'/><circle cx='99' cy='412' r='1.6' fill='%23FFC14D' opacity='0.9'/><circle cx='116' cy='102' r='2.6' fill='%23FFC14D' opacity='0.9'/><circle cx='14' cy='14' r='2' fill='%23FFC14D' opacity='0.7'/><circle cx='99' cy='354' r='2' fill='%23FFC14D' opacity='0.9'/><circle cx='178' cy='186' r='1.2' fill='%23FF8A3D' opacity='0.5'/><circle cx='116' cy='240' r='1.6' fill='%23FFC14D' opacity='0.5'/><circle cx='247' cy='319' r='1.2' fill='%23FFC14D' opacity='0.9'/></svg>") 140px 210px/280px 420px;animation:volcanoEmbers 24s linear infinite}
@keyframes volcanoEmbers{to{background-position:0 -840px,140px -630px}}
body[data-theme="volcano"] .meadow{background:radial-gradient(16px 6px at 20% 50%,#FF8A3D 40%,transparent 46%),radial-gradient(10px 5px at 55% 65%,#FFC14D 40%,transparent 46%),radial-gradient(18px 6px at 85% 45%,#FF8A3D 40%,transparent 46%),linear-gradient(180deg,transparent 0 20%,#4A2F28 20% 100%)}
@media (prefers-reduced-motion:reduce){body[data-theme="pixel"]::before,body[data-theme="space"]::before,body[data-theme="volcano"]::before{animation:none}}
@media (prefers-reduced-motion:reduce){body[data-theme="christmas"]::before{background-image:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='48' ><path d='M0 5 Q40 29 80 5 Q120 29 160 5' fill='none' stroke='%23203026' stroke-width='2'/><circle cx='20' cy='26' r='11' fill='%23FF5A4E' opacity='.28'></circle><rect x='17' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='20' cy='25' rx='5' ry='7' fill='%23FF5A4E'/><ellipse cx='18.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/><circle cx='60' cy='26' r='11' fill='%23FFD24A' opacity='.28'></circle><rect x='57' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='60' cy='25' rx='5' ry='7' fill='%23FFD24A'/><ellipse cx='58.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/><circle cx='100' cy='26' r='11' fill='%236EDB7A' opacity='.28'></circle><rect x='97' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='100' cy='25' rx='5' ry='7' fill='%236EDB7A'/><ellipse cx='98.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/><circle cx='140' cy='26' r='11' fill='%236AB8FF' opacity='.28'></circle><rect x='137' y='13' width='6' height='5' rx='1' fill='%233B4A40'/><ellipse cx='140' cy='25' rx='5' ry='7' fill='%236AB8FF'/><ellipse cx='138.4' cy='22' rx='1.4' ry='2.4' fill='%23fff' opacity='.7'/></svg>")}body[data-theme="christmas"]::after,body[data-theme="sea"]::before{animation:none}}
/* (24 November 2026) The theme's decorations (clouds, snow, stars, embers, bubbles, the strip of meadow along the
   bottom) belong to the question screens, where they sit behind everything (#app is the layer above them). The
   illustrated screens (Clubhouse, maps, level maps, shop, grown-ups) draw each theme into their own picture, so there
   the decorations are off and can never lie over a sign, a button or Bonnie's words. */
body.ph-on::before,body.ph-on::after,body.pm-on::before,body.pm-on::after,body.pl-on::before,body.pl-on::after,body.ps-on::before,body.ps-on::after,body.gu-page::before,body.gu-page::after{display:none!important}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;height:100%}
/* never fake bold or italics: the fonts have their own bold, and Safari's fake one smudges the letters */
html{font-synthesis:none}
b,strong{font-weight:700}
body{font-family:var(--font-ui);color:var(--ink);background:radial-gradient(1200px 600px at 20% -10%,rgba(255,255,255,.55),transparent 60%),linear-gradient(180deg,var(--bg1),var(--bg2));background-color:var(--bg1);background-attachment:fixed;min-height:100%;overflow-x:hidden;user-select:none;-webkit-user-select:none}
input,textarea{user-select:text;-webkit-user-select:text}
button{font-family:inherit;font-size:100%;color:inherit;cursor:pointer;border:none;background:none} /* font-size: a button doesn't take the page's text size on its own (it was 13.3px) */
#app{position:relative;z-index:2;max-width:1100px;margin:0 auto;padding:12px 16px 120px;min-height:100vh}
.hud{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.hud .title{font-weight:700;font-size:1.25rem;color:var(--on-bg);display:flex;align-items:center;gap:8px;margin-right:auto;cursor:pointer;min-height:44px}
.chip{background:var(--card);border:2px solid var(--card-edge);border-radius:999px;padding:6px 14px;font-weight:600;display:flex;align-items:center;gap:6px;box-shadow:0 3px 0 rgba(74,59,44,.12)}
.chip.bones{font-size:1.15rem}
.bone-i{display:inline-block;width:1.5em;height:.9em;vertical-align:-.08em;flex:none;overflow:visible}
.chip.bones.bump{animation:bump .45s}
.chip.streak{transition:all .25s}
.chip.streak.hot{background:linear-gradient(180deg,#FFE7A8,#F2C14E);border-color:#D9A22F}
/* Bigger streaks (1.2): the flame grows with the streak (transform only, so the slim top bar never changes size) */
.chip.streak .flame{display:inline-block;transform-origin:50% 85%;transition:transform .3s cubic-bezier(.3,1.6,.5,1)}
.chip.streak[data-heat="1"] .flame{transform:scale(1.15)}
.chip.streak[data-heat="2"] .flame{transform:scale(1.32)}
.chip.streak[data-heat="3"] .flame{transform:scale(1.5);animation:flicker 1.1s ease-in-out infinite}
.chip.streak[data-heat="3"],.hud .chip.streak[data-heat="3"],.wood-chips .chip.streak[data-heat="3"]{background:linear-gradient(180deg,#FFD68A,#F29A3E);border-color:#D9772F}
.chip.streak .flame.flare{animation:flare .7s ease-out}
@keyframes flicker{0%,100%{transform:scale(1.5) rotate(-3deg)}50%{transform:scale(1.58) rotate(3deg)}}
@keyframes flare{0%{transform:scale(1)}40%{transform:scale(2.1) rotate(-8deg)}70%{transform:scale(1.4) rotate(4deg)}100%{transform:scale(1.4)}}
.banner-plus{display:inline-flex;align-items:center;gap:3px;white-space:nowrap}.banner-plus svg{width:1em;height:1em}
@media (prefers-reduced-motion:reduce){.chip.streak .flame,.chip.streak[data-heat] .flame{animation:none!important;transition:none}}
.icon-btn{text-decoration:none;color:var(--ink);background:var(--card);border:2px solid var(--card-edge);border-radius:14px;padding:8px 12px;min-height:44px;display:inline-flex;align-items:center;font-weight:600;font-size:1rem;box-shadow:0 3px 0 rgba(74,59,44,.12)}
.icon-btn:active{transform:translateY(2px);box-shadow:none}
.card{background:var(--card);border:2px solid var(--card-edge);border-radius:var(--radius);box-shadow:var(--shadow);position:relative}
/* Buttons use the darker shade of each colour so their white writing is easy to read (at least 4.5 to 1). */
.btn{background:var(--accent-dark);color:#fff;font-weight:600;font-size:1.1rem;padding:12px 22px;min-height:48px;border-radius:16px;box-shadow:0 5px 0 rgba(0,0,0,.3);box-shadow:0 5px 0 color-mix(in srgb,var(--accent-dark) 62%,#000);transition:transform .08s}
a.btn{text-decoration:none;display:inline-flex;align-items:center}
.btn:active{transform:translateY(4px);box-shadow:0 1px 0 var(--accent-dark)}
.btn.green{background:var(--leaf-dark);box-shadow:0 5px 0 rgba(0,0,0,.3);box-shadow:0 5px 0 color-mix(in srgb,var(--leaf-dark) 62%,#000)}
.btn.berry{background:var(--berry-dark);box-shadow:0 5px 0 rgba(0,0,0,.3);box-shadow:0 5px 0 color-mix(in srgb,var(--berry-dark) 62%,#000)}
.btn.ghost{background:var(--card);color:var(--ink);border:2px solid var(--card-edge);box-shadow:0 4px 0 var(--card-edge)}
/* 600 is bold enough for Fredoka: 700 is kept for the main titles */
.btn.small{font-size:1rem;padding:8px 14px;min-height:44px;border-radius:12px}
.btn:disabled{opacity:.45;pointer-events:none}
h1,h2,h3,h4{margin:0;font-weight:700}
.on-bg{color:var(--on-bg)}
.note{font-size:1rem;color:var(--ink-soft)}
.hero{display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center;padding:18px 22px;margin-bottom:18px}
.hero h1{font-size:clamp(1.6rem,4vw,2.4rem)}
.hero p{margin:6px 0 0;font-family:var(--font-read);font-size:1.15rem;color:var(--ink-soft)}
.worlds{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px}
.world-card{padding:18px;text-align:left;display:flex;flex-direction:column;gap:6px;transition:transform .15s;overflow:hidden}
.world-card:active{transform:scale(.98)}
.world-card .wicon{font-size:3rem;line-height:1;width:72px;height:72px;border-radius:20px;display:grid;place-items:center;margin-bottom:4px}
.world-card h3{font-size:1.3rem}
.world-card .sub{font-family:var(--font-read);color:var(--ink-soft)}
.world-card .wstars{font-weight:600;color:var(--wood-dark)}
.world-card .free-note{font-size:1rem;font-weight:600;color:var(--ink-soft)}
.stone.paid .lt,.stone.paid .lb{opacity:.6}
.stone.paid .num{filter:grayscale(.5)}
.stone .padlock{position:relative;display:block;width:26px;height:20px;margin-top:10px;border-radius:6px;background:var(--gold);border:3px solid var(--wood-dark)}
.stone .padlock i{position:absolute;left:3px;top:-14px;width:14px;height:14px;border:3px solid var(--wood-dark);border-bottom:0;border-radius:9px 9px 0 0}
.stone .new-badge.full{background:var(--ink-soft);color:#fff}
.world-card .ribbon{position:absolute;top:14px;right:-34px;transform:rotate(35deg);background:var(--gold);padding:3px 40px;font-size:.85rem;font-weight:600}
.home-actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:18px}
.map{padding:20px;margin-top:6px}
.map-head{display:flex;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap}
.map-head h2{font-size:1.6rem}
.world-intro{font-family:var(--font-read);font-size:1.1rem;color:var(--ink-soft);margin:0 0 8px}
.path{position:relative;display:flex;flex-direction:column;gap:14px;padding:10px 0}
.stone{display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:20px;background:#F5EEDF;border:2px dashed var(--card-edge);width:min(560px,100%);text-align:left;transition:transform .15s}
.stone:nth-child(even){margin-left:auto}
.stone .num{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font-size:1.5rem;font-weight:600;color:#fff;flex:none;box-shadow:0 4px 0 rgba(0,0,0,.18)}
.stone .lt{font-weight:600;font-size:1.1rem}
.stone .lb{font-family:var(--font-read);color:var(--ink-soft);font-size:1rem}
.stone .eg{white-space:nowrap;background:#fff;border-radius:8px;padding:0 6px}
.stone .ls{font-size:1.2rem;letter-spacing:2px}
.stone .new-badge{display:inline-block;margin-top:4px;padding:2px 12px;border-radius:999px;background:var(--gold);color:var(--ink);font-weight:600;font-size:.95rem;box-shadow:0 2px 0 rgba(74,59,44,.18)}
.stone.locked{opacity:.55;filter:grayscale(.6)}
.stone.bad{animation:shake .45s}
.game-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.game-top .gt{font-weight:600;color:var(--on-bg);font-size:1.1rem}
.chip.extra{background:linear-gradient(180deg,#E9F4FB,#CFE6F5);border-color:#9CC3DE;color:#245A91;font-size:1rem;padding:4px 12px}
.pips{display:flex;gap:6px;margin-left:auto}
.pip{width:16px;height:16px;border-radius:50%;background:var(--card);border:2px solid var(--card-edge)}
.pip.done{background:var(--leaf);border-color:var(--leaf-dark)}
.pip.now{background:var(--gold);border-color:#C99A2E;transform:scale(1.25)}
.game-main{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:16px;align-items:start}
.game-main.full{grid-template-columns:minmax(0,1fr)}
/* Bonnie's Walk: a little meadow scene with a winding trail of stepping stones */
.walk-path{position:relative;overflow:hidden;padding:0;margin-bottom:14px;border-color:#A9CF8A;background:linear-gradient(180deg,#BFE6F7 0%,#DDF2FA 42%,#CBE8AE 62%,#B3DB91 100%)}
.walk-sky{position:absolute;inset:0;pointer-events:none}
.walk-sky .sun{position:absolute;right:7%;top:12px;width:38px;height:38px;border-radius:50%;background:radial-gradient(circle,#FFE79A 55%,#FFD25A 56%);box-shadow:0 0 0 8px rgba(255,226,120,.35),0 0 0 18px rgba(255,226,120,.15);animation:sunPulse 4s ease-in-out infinite}
.walk-sky .cloud{position:absolute;height:16px;border-radius:999px;background:#fff;opacity:.9;animation:cloudDrift 38s linear infinite}
.walk-sky .cloud::before,.walk-sky .cloud::after{content:"";position:absolute;background:#fff;border-radius:50%}
.walk-sky .cloud::before{width:22px;height:22px;left:10px;top:-11px}.walk-sky .cloud::after{width:16px;height:16px;left:26px;top:-7px}
.walk-sky .c1{width:58px;top:22px;left:14%}.walk-sky .c2{width:44px;top:44px;left:58%;animation-duration:52s;animation-delay:-20s;opacity:.75}
.walk-sky .hill{position:absolute;bottom:-60px;border-radius:50%;background:#A6D37E}
.walk-sky .h1{left:-10%;width:65%;height:150px;background:#B6DD8E}.walk-sky .h2{right:-12%;width:70%;height:170px;background:#9FCD76}
.walk-sky .deco{position:absolute;bottom:64%;font-size:1.6rem;line-height:1;filter:drop-shadow(0 2px 0 rgba(60,90,40,.15))}
.walk-sky .deco.small{font-size:1.1rem;bottom:60%}
.walk-track{position:relative;display:flex;justify-content:space-between;align-items:flex-end;height:150px;padding:0 3% 14px}
.walk-line{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}
.walk-line path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.walk-line .trail{stroke:#D6B57C;stroke-width:24}
.walk-line .trail-mid{stroke:#E9D2A2;stroke-width:14}
.walk-line .trail-done{stroke:#C99A2E;stroke-width:5;stroke-dasharray:1 13;opacity:.85}
.walk-line .trail-dig{stroke:#9A6A3A;stroke-width:4;stroke-dasharray:2 9;opacity:.8}
.wstone{position:relative;z-index:1;width:62px;height:42px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#FFFDF7,#EDE3CF);border:3px solid #CDB991;display:grid;place-items:center;box-shadow:0 4px 0 rgba(74,59,44,.18);transition:background .35s,border-color .35s,transform .35s}
.wstone:nth-of-type(even){margin-bottom:34px}
.wstone .wicon{font-size:1.25rem;line-height:1;transition:opacity .3s,transform .3s}
.wstone .wpaw{position:absolute;font-size:1.2rem;opacity:0;transform:scale(.4) rotate(-20deg);transition:opacity .3s,transform .4s cubic-bezier(.3,1.6,.5,1)}
.wstone.done{background:radial-gradient(circle at 40% 35%,#FFE9A8,var(--gold));border-color:#C99A2E}
.wstone.done .wicon{opacity:0;transform:scale(.5)}
.wstone.done .wpaw{opacity:1;transform:scale(1) rotate(-12deg)}
.wstone.now{border-color:var(--leaf);transform:scale(1.08);animation:stoneGlow 1.6s ease-in-out infinite}
.wbowl{position:relative;z-index:1;width:64px;height:58px;display:grid;place-items:center;margin-bottom:8px}
.wbowl span{font-size:2.3rem;line-height:1;filter:drop-shadow(0 3px 0 rgba(74,59,44,.18))}
.wbowl b{position:absolute;right:-6px;bottom:-2px;font-size:1.1rem;background:var(--berry);border:2px solid var(--berry-dark);border-radius:8px 8px 14px 14px;padding:1px 4px;line-height:1.1}
.wdig{position:absolute;z-index:1;width:52px;height:30px;opacity:0;transform:scale(.3);transition:opacity .3s,transform .45s cubic-bezier(.3,1.6,.5,1)}
.wdig.on{opacity:1;transform:scale(1)}
.wdig .mini-heap{position:absolute;inset:6px 0 0;border-radius:50% 50% 40% 40%/80% 80% 30% 30%;background:linear-gradient(180deg,#A9773F,#7E5430)}
.wdig .sniff{position:absolute;left:50%;top:-26px;transform:translateX(-50%);font-size:1.2rem;animation:sniffBob .7s ease-in-out infinite alternate}
.wdig.dug .mini-heap{inset:14px 2px 0;border-radius:50%;background:radial-gradient(ellipse at 50% 40%,#3E2A18 45%,#7E5430 47%)}
.wdig.dug .sniff{animation:none;font-size:1rem}
.walker{position:absolute;left:0;top:0;width:78px;height:78px;z-index:3;transition:transform .85s cubic-bezier(.45,1.25,.6,1);pointer-events:none}
.walker-bob{width:100%;height:100%}
.walker.trot .walker-bob{animation:trot .85s ease-in-out}
.walker svg{width:100%;height:100%;overflow:visible}
.walk-hello{padding:22px 24px}
.walk-hello-in{display:flex;align-items:center;gap:18px;justify-content:center;font-family:var(--font-read);font-size:1.3rem;text-align:left}
.walk-hello-in .bonnie{width:110px;height:110px;flex:none}
.walk-hello-in p{margin:0 0 10px}
.walk-stops{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:1.5rem}
.walk-stops i{font-style:normal;color:var(--ink-soft);font-size:1rem}
.walk-in{animation:walkIn .35s ease-out}
@keyframes walkIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes trot{0%,100%{transform:translateY(0) rotate(0)}20%{transform:translateY(-12px) rotate(-4deg)}40%{transform:translateY(0) rotate(0)}60%{transform:translateY(-9px) rotate(4deg)}80%{transform:translateY(0)}}
@keyframes stoneGlow{0%,100%{box-shadow:0 0 0 4px rgba(107,163,104,.35),0 4px 0 rgba(74,59,44,.18)}50%{box-shadow:0 0 0 9px rgba(107,163,104,.18),0 4px 0 rgba(74,59,44,.18)}}
@keyframes sunPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes cloudDrift{from{transform:translateX(0)}50%{transform:translateX(60px)}to{transform:translateX(0)}}
@keyframes sniffBob{from{transform:translate(-50%,0)}to{transform:translate(-50%,-6px)}}
/* the walk in the other themes */
body[data-theme="night"] .walk-path{background:linear-gradient(180deg,#2B3266 0%,#3C4583 45%,#476B55 63%,#3D5E49 100%);border-color:#56609A}
body[data-theme="night"] .walk-sky .sun{background:radial-gradient(circle at 35% 40%,#FFF8DC 55%,#E8DEB6 56%);box-shadow:0 0 0 8px rgba(255,248,220,.12)}
body[data-theme="night"] .walk-sky .cloud,body[data-theme="night"] .walk-sky .cloud::before,body[data-theme="night"] .walk-sky .cloud::after{background:#8C93C4}
body[data-theme="night"] .walk-sky .h1{background:#4E7A5D}body[data-theme="night"] .walk-sky .h2{background:#41694F}
body[data-theme="snow"] .walk-path,body[data-theme="christmas"] .walk-path{background:linear-gradient(180deg,#CFE4F5 0%,#E8F2FA 45%,#F4F8FC 63%,#E3EDF5 100%);border-color:#BFD3E6}
body[data-theme="snow"] .walk-sky .h1,body[data-theme="christmas"] .walk-sky .h1{background:#FFFFFF}
body[data-theme="snow"] .walk-sky .h2,body[data-theme="christmas"] .walk-sky .h2{background:#EEF4FA}
body[data-theme="sea"] .walk-path{background:linear-gradient(180deg,#BCEBF2 0%,#DDF6F8 42%,#F3E2B8 62%,#EBD49C 100%);border-color:#9ED3D8}
body[data-theme="sea"] .walk-sky .h1{background:#7CC9D6}body[data-theme="sea"] .walk-sky .h2{background:#F1DEAE}
body[data-theme="space"] .walk-path{background:linear-gradient(180deg,#1B2150 0%,#2A3270 45%,#7A7F95 63%,#666B82 100%);border-color:#3B4380}
body[data-theme="space"] .walk-sky .sun{background:radial-gradient(circle at 35% 40%,#F6B66A 55%,#D9783A 56%);box-shadow:0 0 0 8px rgba(246,182,106,.15)}
body[data-theme="space"] .walk-sky .cloud,body[data-theme="space"] .walk-sky .cloud::before,body[data-theme="space"] .walk-sky .cloud::after{background:#3B4380}
body[data-theme="space"] .walk-sky .h1{background:#8E93A8}body[data-theme="space"] .walk-sky .h2{background:#7A7F95}
body[data-theme="volcano"] .walk-path{background:linear-gradient(180deg,#3A211B 0%,#5A2E22 45%,#4A2F28 63%,#3A2520 100%);border-color:#6B3A2C}
body[data-theme="volcano"] .walk-sky .sun{background:radial-gradient(circle at 35% 40%,#FFC14D 55%,#FF6A2A 56%);box-shadow:0 0 0 8px rgba(255,120,40,.2)}
body[data-theme="volcano"] .walk-sky .cloud,body[data-theme="volcano"] .walk-sky .cloud::before,body[data-theme="volcano"] .walk-sky .cloud::after{background:#6B4A44}
body[data-theme="volcano"] .walk-sky .h1{background:#5A3A32}body[data-theme="volcano"] .walk-sky .h2{background:#4A2F28}
body[data-theme="pixel"] .walk-sky .h1{background:#63C74D}body[data-theme="pixel"] .walk-sky .h2{background:#4FA83D}
/* the dig */
.dig{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center}
.dig-head{display:inline-flex;align-items:center;gap:8px;font-weight:600;color:#7E5430;background:#F6E7CF;border:2px dashed #C9A16E;border-radius:999px;padding:6px 16px}
.dig-nose{display:inline-block;animation:sniffBob .5s ease-in-out infinite alternate}
.dig-q{font-family:var(--font-read);font-size:clamp(1.5rem,3.6vw,2.1rem);margin:6px 0 4px;line-height:1.35}
.dig-field{display:flex;justify-content:center;align-items:flex-end;gap:clamp(12px,4vw,34px);width:100%;padding:70px 10px 10px;border-radius:24px;background:radial-gradient(ellipse at 50% 120%,#9ECB78 0 60%,transparent 61%),linear-gradient(180deg,transparent 40%,#BFE0A0 40%)}
.mound{position:relative;width:clamp(96px,22vw,150px);height:clamp(110px,22vw,150px);background:none;border:0;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.mound .heap{position:absolute;left:0;right:0;bottom:22px;height:62%;border-radius:50% 50% 42% 42%/78% 78% 28% 28%;background:radial-gradient(circle at 35% 30%,#B98550 0 22%,transparent 23%),linear-gradient(180deg,#A9773F,#7A5030);box-shadow:inset 0 -8px 0 rgba(0,0,0,.12),0 6px 0 rgba(74,59,44,.15);transition:transform .45s cubic-bezier(.3,1.5,.5,1),height .45s,border-radius .45s,background .3s}
.mound .heap::before{content:"";position:absolute;left:18%;top:-8px;width:16px;height:12px;background:radial-gradient(ellipse at 50% 100%,#6BA368 60%,transparent 62%)}
.mound .stake{position:absolute;left:50%;bottom:0;transform:translateX(-50%);min-width:64px;padding:6px 12px;font-family:var(--font-read);font-weight:700;font-size:clamp(1.3rem,3vw,1.7rem);color:#3B2A1A;background:linear-gradient(180deg,var(--wood-light),var(--wood));border-bottom:5px solid var(--wood-dark);border-radius:10px;box-shadow:0 4px 8px rgba(74,59,44,.2);z-index:2}
.mound .find{position:absolute;left:50%;bottom:44%;transform:translate(-50%,20px) scale(.2);font-size:clamp(2.2rem,6vw,3rem);opacity:0;z-index:1;transition:transform .5s cubic-bezier(.3,1.7,.5,1) .15s,opacity .2s .15s}
.mound:not(.dug):hover .heap,.mound:not(.dug):focus-visible .heap{transform:translateY(-4px) scale(1.03)}
.mound:not(.dug):active .heap{transform:scale(.96)}
.mound.dug{cursor:default}
.mound.dug .heap{height:28%;border-radius:50%;background:radial-gradient(ellipse at 50% 45%,#3E2A18 0 48%,#7E5430 50%,#A9773F 100%)}
.mound.dug .find{opacity:1;transform:translate(-50%,0) scale(1)}
.mound.treasure .find{bottom:58%;font-size:clamp(2.8rem,7vw,3.6rem);filter:drop-shadow(0 0 10px rgba(255,214,90,.95)) drop-shadow(0 0 3px #fff);animation:treasure 1.2s ease-in-out .6s infinite alternate}
.mound.treasure::after{content:"";width:1.3em;height:1.3em;background:var(--pic-sparkle) center/contain no-repeat;position:absolute;left:50%;bottom:86%;transform:translateX(-50%);font-size:1.6rem;animation:sniffBob .6s ease-in-out infinite alternate}
.mound.treasure .stake{background:linear-gradient(180deg,#BFE3A8,var(--leaf));border-color:var(--leaf-dark)}
.mound.junk{opacity:.55}
.mound.junk .find{filter:grayscale(.2)}
.mound.glow .heap{box-shadow:0 0 0 7px rgba(242,193,78,.75),inset 0 -8px 0 rgba(0,0,0,.12)}
.mound .clod{position:absolute;left:50%;bottom:40%;width:10px;height:9px;border-radius:40%;background:#8A5D34;z-index:3;animation:clod .8s ease-out forwards}
.dig-tip{margin:2px 0 0;color:var(--ink-soft);font-family:var(--font-read)}
.dig-tip.found{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 8px;margin-top:8px;padding:8px 14px;border-radius:14px;background:#FFF3C4;border:2px solid var(--gold);color:var(--ink);font-size:1.1rem;animation:snap .4s cubic-bezier(.3,1.6,.5,1)}
.dig-tip .dig-tally{font-weight:700;white-space:nowrap}
@media (prefers-reduced-motion:reduce){.dig-tip.found{animation:none}}
@keyframes clod{0%{transform:translate(0,0) scale(1);opacity:1}60%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(.6) rotate(90deg);opacity:0}}
@keyframes treasure{from{transform:translate(-50%,0) rotate(-6deg)}to{transform:translate(-50%,-6px) rotate(6deg)}}
.paw-stamp{font-size:3.2rem;line-height:1;margin:4px auto 0;width:84px;height:84px;display:grid;place-items:center;border-radius:50%;border:4px dashed var(--leaf);transform:rotate(-12deg);animation:stamp .5s ease-out}
@keyframes stamp{from{transform:rotate(-12deg) scale(1.8);opacity:0}to{transform:rotate(-12deg) scale(1);opacity:1}}
@media (max-width:560px){.wstone,.wbowl{width:44px;height:32px}.wstone .wicon,.wstone .wpaw{font-size:.95rem}.wstone:nth-of-type(even){margin-bottom:24px}.wbowl span{font-size:1.7rem}.walker{width:58px;height:58px}.walk-track{height:122px}.walk-sky .deco{font-size:1.2rem}.walk-hello-in{flex-direction:column;text-align:center}.walk-hello-in .bonnie{width:84px;height:84px}.walk-stops{justify-content:center}}
@media (prefers-reduced-motion:reduce){.walker,.wstone,.wstone .wicon,.wstone .wpaw,.wdig,.mound .heap,.mound .find{transition:none}.walk-in,.paw-stamp,.walker.trot .walker-bob,.wstone.now,.walk-sky .sun,.walk-sky .cloud,.wdig .sniff,.dig-nose,.mound.treasure .find,.mound .clod{animation:none}}
.play-card{padding:22px;min-height:440px}
.dock{position:sticky;top:12px;display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px}
.bubble{background:#fff;border:2px solid var(--card-edge);border-radius:18px;padding:12px 14px;font-family:var(--font-read);font-size:1.15rem;line-height:1.35;position:relative;width:100%;min-height:64px}
.bubble::after{content:"";position:absolute;bottom:-11px;left:50%;margin-left:-10px;border:10px solid transparent;border-top-color:#fff;border-bottom:0}
.bubble::before{content:"";position:absolute;bottom:-14px;left:50%;margin-left:-12px;border:12px solid transparent;border-top-color:var(--card-edge);border-bottom:0}
.bubble.pop{animation:pop .35s}
.bubble b{color:var(--accent-dark)}
.ladder{display:flex;gap:6px;align-items:center;font-size:.9rem;color:var(--ink-soft)}
.ladder .rung{width:24px;height:24px;border-radius:50%;background:#F1E8D6;color:var(--ink);display:grid;place-items:center;font-size:.95rem}
.ladder .rung.on{background:var(--gold)}
.bonnie{position:relative;width:140px;height:140px;cursor:pointer;flex:none;transition:transform .2s}
.bonnie svg{width:100%;height:100%;overflow:visible}
.bonnie.small{width:90px;height:90px}
.bonnie.big{width:170px;height:170px}
.bonnie .eyes{transform-origin:60px 52px;animation:blink 5s infinite}
.bonnie .tail{transform-origin:86px 100px;animation:wag 1.4s ease-in-out infinite}
.bonnie.wiggle{animation:wiggle .6s}
.bonnie.happy{animation:hop .55s}
.bonnie.giggle{animation:giggle .9s}
.bonnie .ear-l{transform-origin:33px 42px;transition:transform .3s}
.bonnie .ear-r{transform-origin:87px 42px;transition:transform .3s}
.bonnie.giggle .ear-l{transform:rotate(18deg)}
.bonnie.giggle .ear-r{transform:rotate(-18deg)}
.heart{position:fixed;pointer-events:none;z-index:60;font-size:1.6rem;animation:floatUp 1.2s ease-out forwards}
.row-btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;align-items:center}
.tabs{display:flex;gap:8px;margin:12px 0;flex-wrap:wrap}
.tab{padding:10px 18px;min-height:44px;border-radius:14px;background:var(--card);border:2px solid var(--card-edge);font-weight:600}
.tab.on{background:var(--accent-dark);color:#fff;border-color:var(--accent-dark)}
.shop-hello{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.shop-say{font-family:var(--font-read);font-size:1.2rem;flex:1;min-width:200px}
.shop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}
.shop-grid .tier{grid-column:1/-1;margin-top:6px;color:var(--wood-dark)}
.item{padding:16px;text-align:center;display:flex;flex-direction:column;gap:8px;align-items:center}
.item .ie{font-size:3rem;line-height:1.1;min-height:3.3rem}
.hatprev{width:84px;height:84px}.hatprev svg{width:100%;height:100%;overflow:visible}
.hatprev.big{width:140px;height:140px;margin:0 auto}
.swatch{width:70px;height:50px;border-radius:12px;border:2px solid var(--card-edge)}
.swatch.big{width:140px;height:90px;margin:0 auto 8px}
.item .cost{font-weight:600;color:var(--wood-dark)}
.meter{display:block;width:100%;height:10px;border-radius:99px;background:#EFE5D0;overflow:hidden}
.meter i{display:block;height:100%;background:var(--leaf);border-radius:99px}
.modal .item{margin:10px auto;max-width:240px;box-shadow:none}
.hold{position:relative;overflow:hidden;touch-action:none;-webkit-touch-callout:none;min-height:72px;font-size:1.2rem;width:100%;margin-top:10px}
.hold .fill{position:absolute;inset:0;background:rgba(255,255,255,.35);transform:scaleX(0);transform-origin:left}
.hold.holding .fill{transform:scaleX(1);transition:transform 3s linear}
.hold .lbl{position:relative}
.parent{padding:22px;display:flex;flex-direction:column;gap:18px}
.parent section{border-top:2px dashed var(--line);padding-top:14px}
.parent h4{margin:12px 0 4px}
.parent .note{font-size:.93rem}
.parent label{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0;font-weight:500;min-height:44px}
.parent input[type=checkbox],.parent input[type=radio]{width:24px;height:24px;flex:none;accent-color:var(--leaf-dark)}
.parent label.tick{flex-wrap:nowrap}
.parent .group{border-top:3px solid var(--line);padding-top:14px}.parent .group h3{font-size:1.3rem}.parent .group+section{border-top:0;padding-top:0}
.parent summary{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer;list-style:none}
.parent summary::-webkit-details-marker{display:none}
.parent summary::after{content:'';margin-left:auto;margin-right:6px;width:9px;height:9px;border:solid var(--ink-soft);border-width:0 3px 3px 0;border-radius:2px;transform:rotate(-45deg);transition:transform .15s}
.parent details[open]>summary::after{transform:rotate(45deg)}
.parent details.how{margin-top:8px}.parent details.how summary{font-weight:600;font-size:.95rem;justify-content:flex-start}.parent details.how summary::after{margin-left:0}
.parent input[type=text],.parent input[type=number],.parent select{font-family:inherit;font-size:1rem;padding:8px 10px;min-height:44px;border-radius:10px;border:2px solid var(--card-edge);background:#fff;color:var(--ink)}
.parent .remind-when label{display:inline-flex;align-items:center;gap:8px;margin:0}
/* the grown-ups area (24 November 2026): one page for the whole game, its sections behind wooden tabs, in the meadow look */
.gu-page .hud,.gu-page .meadow{display:none!important}
.gu-page #app{max-width:820px;padding-top:10px} /* (the page itself already starts below the status bar) */
@media (max-width:520px){.gu-page #app{padding-left:8px;padding-right:8px}.parent.gu{padding:14px 12px 24px}}
.parent.gu{padding:16px 18px 26px;gap:14px}
.gu-top{display:flex;align-items:center;gap:12px;min-width:0}
.gu-top h2{margin:0;font:700 clamp(22px,6vw,28px) Fredoka,var(--font-ui),sans-serif;color:#5C3D1E}
.gu-back{display:inline-flex;align-items:center;gap:6px;min-height:46px;min-width:46px;padding:0 14px 0 20px;border:0;cursor:pointer;flex:none;
  font:700 18px Fredoka,var(--font-ui),sans-serif;color:#5C3D1E;background:#EDC994;clip-path:polygon(14px 0,100% 0,100% 100%,14px 100%,0 50%);
  box-shadow:inset 0 -4px 0 rgba(154,106,58,.55)}
.gu-back svg{width:20px;height:20px;flex:none}
.gu-back:focus-visible{outline:3px solid #B88A1E;outline-offset:2px}
.gu-tabs{position:sticky;top:0;z-index:3;display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:4px;margin:0 -4px;padding:8px 4px;background:var(--card)}
.gu-page .gu-tabs{top:env(safe-area-inset-top)}
.gu-tab{display:grid;justify-items:center;align-content:center;gap:2px;min-height:60px;min-width:0;padding:6px 2px;border-radius:12px;border:2px solid #E2CFA8;background:#FFF6E2;
  color:#5C3D1E;font:700 clamp(13px,3.9vw,17px)/1.1 Fredoka,var(--font-ui),sans-serif;cursor:pointer;box-shadow:0 2px 0 #E2CFA8}
.gu-tab svg{width:24px;height:24px;color:#9A6A3A}
.gu-tab span{white-space:nowrap} /* a section name never breaks in the middle of a word */
.gu-tab[aria-selected="true"]{background:#EDC994;border-color:#9A6A3A;box-shadow:inset 0 -3px 0 rgba(154,106,58,.45),0 2px 0 #9A6A3A}
.gu-tab[aria-selected="true"] svg{color:#5C3D1E}
.gu-tab:focus-visible{outline:3px solid #B88A1E;outline-offset:2px}
.gu-panel{display:flex;flex-direction:column;gap:14px}
.gu-panel[hidden]{display:none}
.gu-h{margin:2px 0 0;font:700 22px Fredoka,var(--font-ui),sans-serif;color:#5C3D1E}
.gu-panel>section:first-of-type{border-top:0;padding-top:0}
.gu-n{display:inline-flex;align-items:center;gap:4px}
.gu-worlds{list-style:none;margin:8px 0 0;padding:0}
.gu-worlds li{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:8px 0;border-bottom:1px dashed var(--line)}
.gu-worlds small{color:var(--ink-soft);margin-left:4px;white-space:nowrap}
.gu-worlds b{white-space:nowrap}
.prize-row{display:grid;grid-template-columns:40px 1fr 90px auto;gap:8px;align-items:center;margin:10px 0}
.prize-row input{width:100%}
.prize-row .pe{font-size:1.6rem;text-align:center}
.prize-row .pdesc{grid-column:2/4}
.prize-start{background:#FFF6D6;border:2px solid #E9C95B;border-radius:14px;padding:8px 12px;font-weight:600;margin:8px 0}
.prize-edit{margin:6px 0 2px}
.redeem{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}
.log-wrap{overflow-x:auto}
.log.week td{font-weight:700;font-size:1.05rem}.log.week td small{font-weight:500;color:var(--ink-soft,#7A6A5E);font-size:.8rem}
.week-list{margin:4px 0 8px 1.2em;padding:0}.week-list li{margin:4px 0}
.log{border-collapse:collapse;font-size:.9rem;min-width:100%}
.log th,.log td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;white-space:nowrap}
.modal-bg{position:fixed;inset:0;background:rgba(58,45,30,.45);z-index:80;display:grid;place-items:center;padding:16px;animation:fade .2s;overflow-y:auto}
.sr{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0} /* words for VoiceOver only */
.modal:focus{outline:none}
.gu-tip{text-align:left;margin:0 0 16px;padding-left:20px;line-height:1.4}.gu-tip li{margin:6px 0}
${TIP_CSS}
.modal{max-width:460px;width:100%;padding:26px;text-align:center;animation:pop .35s}
.modal h2{font-size:1.7rem;margin-bottom:6px}
.modal p{font-family:var(--font-read);font-size:1.15rem}
.modal p.note{font-family:var(--font-ui);font-size:1rem}
.modal p.kind{color:var(--leaf-dark);font-weight:700}
.modal .btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px}
.modal input:focus{outline:3px solid var(--accent);outline-offset:1px}
.modal input{font-size:1.5rem;width:140px;text-align:center;padding:8px;border-radius:12px;border:2px solid var(--card-edge);font-family:inherit}
.stars-big{font-size:3rem;letter-spacing:6px}
.stars-big span{display:inline-block;animation:starIn .5s both}
.stars-big span.off{opacity:.45}
.fly{position:fixed;z-index:90;pointer-events:none;font-size:1.8rem;transition:transform .8s cubic-bezier(.5,-0.3,.6,1),opacity .8s}
.confetti{position:fixed;top:-40px;z-index:85;pointer-events:none;font-size:1.6rem;animation:fall linear forwards}
.banner{position:fixed;left:50%;top:80px;transform:translateX(-50%);z-index:95;background:linear-gradient(180deg,#FFE48A,#F2C14E);border:3px solid #C99A2E;border-radius:20px;padding:12px 22px;font-weight:600;font-size:1.3rem;box-shadow:var(--shadow);animation:bannerIn 2.4s forwards;pointer-events:none;text-align:center;white-space:nowrap}
.shake{animation:screenShake .4s}
.float-plus{position:fixed;z-index:92;pointer-events:none;font-weight:700;font-size:1.5rem;color:var(--leaf-dark);animation:floatUp 1s ease-out forwards;text-shadow:0 2px 0 #fff}
.drag-ghost{position:fixed!important;z-index:100;pointer-events:none;transform:scale(1.12) rotate(-4deg);box-shadow:0 18px 30px rgba(0,0,0,.25)!important;margin:0!important}
.meadow{position:fixed;left:0;right:0;bottom:0;height:90px;z-index:1;pointer-events:none;background:radial-gradient(14px 10px at 8% 30%,#F7D96B 40%,transparent 42%),radial-gradient(12px 9px at 27% 45%,#fff 40%,transparent 42%),radial-gradient(14px 10px at 61% 35%,#F08A4B 40%,transparent 42%),radial-gradient(12px 9px at 83% 40%,#fff 40%,transparent 42%),radial-gradient(14px 10px at 94% 25%,#F7D96B 40%,transparent 42%),linear-gradient(180deg,transparent 0 20%,#9CCB7C 20% 100%);border-top-left-radius:50% 30px;border-top-right-radius:50% 30px}
@keyframes bump{50%{transform:scale(1.25)}}
@keyframes pop{0%{transform:scale(.85);opacity:.4}70%{transform:scale(1.04)}100%{transform:scale(1);opacity:1}}
@keyframes blink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}
@keyframes wag{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(18deg)}}
@keyframes wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
@keyframes hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-22px) scale(1.04)}}
@keyframes bonnieSpin{0%{transform:translateY(0) rotate(0)}35%{transform:translateY(-40px) rotate(180deg) scale(1.1)}70%{transform:translateY(-10px) rotate(360deg)}85%{transform:translateY(0) scale(1.08,.92)}100%{transform:none}}
.bonnie-spin{animation:bonnieSpin 1.2s cubic-bezier(.3,1.2,.5,1) !important}
@media (prefers-reduced-motion:reduce){.bonnie-spin{animation:none !important}}
@keyframes giggle{0%,100%{transform:rotate(0)}10%,50%{transform:rotate(-10deg) scale(1.05)}30%,70%{transform:rotate(10deg) scale(1.05)}}
@keyframes floatUp{0%{opacity:1;transform:translateY(0) scale(.8)}100%{opacity:0;transform:translateY(-90px) scale(1.2)}}
@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}
@keyframes fade{from{opacity:0}}
@keyframes starIn{0%{transform:scale(0) rotate(-90deg)}80%{transform:scale(1.3)}100%{transform:scale(1)}}
@keyframes fall{to{transform:translateY(110vh) rotate(720deg)}}
@keyframes bannerIn{0%{transform:translate(-50%,-30px) scale(.6);opacity:0}12%{transform:translate(-50%,0) scale(1.08);opacity:1}20%{transform:translate(-50%,0) scale(1)}85%{opacity:1}100%{opacity:0;transform:translate(-50%,-20px)}}
@keyframes screenShake{0%,100%{transform:translate(0)}20%{transform:translate(-5px,3px)}40%{transform:translate(5px,-3px)}60%{transform:translate(-3px,-2px)}80%{transform:translate(3px,2px)}}
@media (hover:hover){.world-card:hover{transform:translateY(-3px) rotate(-.4deg)}.stone:not(.locked):hover{transform:scale(1.02)}}
@media (max-width:820px){
  .game-main{grid-template-columns:minmax(0,1fr)}
  .dock{position:static;flex-direction:row;flex-wrap:wrap;justify-content:center;order:-1;padding:10px}
  .dock .bonnie{width:84px;height:84px}
  .dock .bubble{flex:1;min-width:180px;width:auto}
  .dock .bubble::after,.dock .bubble::before{display:none}
  .play-card{padding:16px;min-height:0}
  .hero{grid-template-columns:1fr;justify-items:center;text-align:center}
}
/* (2026-12) The top bars of a level and of Bonnie's Walk: the same wooden signs as the maps, the Bone Shop and the journal.
   A back sign is a signpost pointing left with the place it goes to ("‹ Map", "‹ Clubhouse"); the streak and the bones are
   wooden tags at the right-hand end. In a level the whole bar is one row: ‹ Map, the place and level with the dots under
   it, then the streak and the bones (the page's own top bar, with home and shop, is hidden while a level is played). */
.icon-btn.wood-tag{gap:4px;min-height:46px;min-width:48px;padding:0 12px 0 20px;border:0;border-radius:0;background:#EDC994;color:#5C3D1E;
  font:700 1.15rem Fredoka,system-ui,sans-serif;clip-path:polygon(14px 0,100% 0,100% 100%,14px 100%,0 50%);box-shadow:inset 0 -4px 0 rgba(154,106,58,.55);filter:drop-shadow(0 2px 0 #9A6A3A);flex:none;white-space:nowrap}
.icon-btn.wood-tag:active{transform:translateY(2px);filter:none}
.icon-btn.wood-tag:focus-visible{outline:3px solid #C99A2E;outline-offset:2px}
.wood-tag .chev{width:22px;height:22px;flex:none}
.hud .chip,.wood-chips .chip{border:0;border-radius:10px;background:#EDC994;color:#5C3D1E;font-family:Fredoka,system-ui,sans-serif;font-weight:700;min-height:42px;box-shadow:inset 0 -4px 0 rgba(154,106,58,.55),0 2px 0 #9A6A3A}
.hud .chip.streak.hot,.wood-chips .chip.streak.hot{background:linear-gradient(180deg,#FFE7A8,#F2C14E);box-shadow:inset 0 -4px 0 #D9A22F,0 2px 0 #9A6A3A}
.wood-chips{display:flex;gap:6px;align-items:center}
.wood-chips:empty{display:none}
body.in-level .hud{display:none}
.game-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;column-gap:12px;row-gap:4px}
.game-top #back{grid-column:1;grid-row:1 / span 2}
input[type="number"]{-moz-appearance:textfield;appearance:textfield}
input[type="number"]::-webkit-inner-spin-button,input[type="number"]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.game-top .gt{grid-column:2;grid-row:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.game-top .pips,.game-top.boss-on .boss{grid-column:2;grid-row:2;margin-left:0;justify-self:start}
.game-top .chip.extra{grid-column:3;grid-row:1 / span 2}
.game-top .wood-chips{grid-column:4;grid-row:1 / span 2}
.game-top.boss-on .wood-chips{grid-row:1}.game-top.boss-on .boss{grid-column:2 / -1}
/* Bonnie's Walk: "‹ Clubhouse", then its name, the streak and the bones */
.walk-page .hud .title{cursor:default}
/* Phones (and narrow iPad windows): the top bar is one slim row, so the question starts near the top.
   The words "Clubhouse" and "Bone Shop" are hidden (VoiceOver still reads them), the game's name is cut short
   with "…" if it doesn't fit, and in a level ← Map sits beside the world's name with the progress dots under it. */
@media (max-width:560px){
  .stone .eg{display:none} /* (17 November 2026) a world map's white example boxes ran off the card on a phone; the level's own line says enough */
  .stone{gap:12px;padding:8px 12px}.stone .num{width:46px;height:46px;font-size:1.3rem}.stone .lb{line-height:1.3}.stone .ls{font-size:1rem}
  .hud{flex-wrap:nowrap;gap:6px;margin-bottom:8px}
  .hud .lbl{display:none}
  .hud .icon-btn{min-width:44px;justify-content:center;padding:8px 10px;font-size:1.15rem}
  .hud .title{flex:1 1 auto;min-width:0;font-size:1.05rem;gap:6px;margin-right:0}
  .hud .title #appTitle{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .hud .title .who{display:none}
  .hud .chip{flex:none;padding:5px 10px;min-height:40px}
  .hud .chip.bones{font-size:1.05rem}
  .game-top{column-gap:8px;row-gap:2px;margin-bottom:8px}
  .game-top .gt{font-size:1rem;line-height:1.05;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2} /* a long name takes two lines, never "The Array Or…" */
  .game-top .gt svg,.game-top .gt-lv{display:none}
  .game-top .pips{gap:5px}
  .icon-btn.wood-tag{font-size:1.05rem;padding:0 10px 0 18px}
  .wood-chips{gap:4px}
  .wood-chips .chip{padding:5px 9px;min-height:40px}
  .game-top .pip{width:11px;height:11px}
  .game-top .pip.now{transform:scale(1.2)}
  @media (max-width:390px){.game-top .gt-the{display:none}.game-top .pips{gap:3px}.game-top .pip{width:9px;height:9px;border-width:2px}}
  .game-top .chip.extra{font-size:.95rem;padding:4px 10px}
  /* Bonnie's card goes under the question, as a slim card: Bonnie and her words, then Ask Bonnie and the hints */
  .game-main{gap:12px}
  .dock{order:1;display:grid;grid-template-columns:56px minmax(0,1fr) auto;align-items:center;gap:8px 10px;padding:10px 12px}
  .dock .bonnie{grid-column:1;grid-row:1;width:56px;height:56px}
  .dock .bubble{grid-column:2 / span 2;grid-row:1;min-width:0;width:auto;min-height:0;padding:8px 12px;font-size:1.1rem}
  .dock #askBtn{grid-column:1 / span 2;grid-row:2;justify-self:start}
  .dock .ladder{grid-column:3;grid-row:2}
  /* the Bone Shop: Bonnie beside her words, the three tabs on one row, and two things to a row */
  .card.shop{padding:14px!important}
  .shop-hello{flex-wrap:nowrap;gap:10px}
  .shop-hello .bonnie{width:72px;height:72px}
  .shop-say{min-width:0;font-size:1.1rem;margin:0}
  .shop .tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
  .shop .tab{padding:8px 4px;text-align:center;line-height:1.2}
  .shop .tab .lbl{display:none}
  .shop-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .shop-grid .item{padding:12px 8px;gap:6px}
  .shop-grid .hatprev{width:72px;height:72px}
  /* the world list: Bonnie beside her words, and each world's picture beside its name */
  .hero{grid-template-columns:auto minmax(0,1fr);justify-items:start;text-align:left;gap:12px;padding:12px 14px;margin-bottom:12px}
  .hero .bonnie.big{width:72px;height:72px}
  .hero h1{font-size:1.35rem}
  .hero p{font-size:1.05rem;margin-top:2px}
  .hero p.note{display:none}
  .worlds{gap:10px}
  .world-card{display:grid;grid-template-columns:56px minmax(0,1fr);column-gap:12px;row-gap:2px;align-items:center;padding:12px 14px}
  .world-card .wicon{grid-row:1 / span 5;align-self:start;width:56px;height:56px;font-size:2.2rem;margin:0}
  .world-card > :not(.wicon):not(.ribbon){grid-column:2}
  .world-card h3{font-size:1.1rem;line-height:1.2}
  /* boxes such as the grown-ups' sum sit near the top, where the iPhone's keyboard doesn't cover them */
  .modal-bg{place-items:start center;padding-top:calc(env(safe-area-inset-top) + 24px)}
}
@media (max-width:430px){ /* most phones: "Maths" and "Words" (the biggest, 440 wide, have room for "Meadow Maths") */
  .hud .title .mw{display:none}
  .walk-page .hud .title{display:none} /* the walk's own picture says "Stop 1 of 5" just below */
  .walk-page .hud .chip.streak{margin-left:auto}
}
@media (max-width:520px){
  .prize-row{grid-template-columns:32px 1fr 70px auto}
  .banner{white-space:normal;width:calc(100vw - 32px)}
}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}`;

/* =========================================================
   START A GAME
   options: subject ('english', 'maths'…), title ('Meadow Words'), icon,
   greets (Bonnie's hellos), testVoice (the grown-ups' Test voice line), homeHref (the Clubhouse), needName (go to the
   Clubhouse when no name is set), readAloudOption, assetBase ('../' when the
   page is in a subfolder, so Bonnie's recordings are found), saveKey (testing only).
   ========================================================= */
function startGame(opts = {}) {
  if (window.__VOICE_LINES_ONLY__) { GAME = { greets: [], ...opts }; S = load(); return; } // tools/make-voice.mjs only reads the lines
  GAME = { title: 'Meadow', icon: 'daisy', homeHref: 'index.html', needName: true, greets: ['Hello {N}! Pick a world to explore!'], ...opts };
  if (opts.saveKey) KEY = opts.saveKey;
  S = load();
  if (GAME.needName && !S.name) { location.replace(GAME.homeHref); return; }
  // an old link to a game's own grown-ups area (game.html#grownups): the grown-ups page, without loading the game
  if (!GAME.grownUpsPage && !GAME.walk && location.hash === '#grownups') { location.replace(`${GAME.assetBase || ''}grown-ups.html?from=${GAME.subject === 'english' ? 'words' : 'maths'}`); return; }
  if (GAME.grownUpsPage) { // grown-ups.html: back to where the grown-up came from (only ever one of the game's own pages)
    const from = new URLSearchParams(location.search).get('from'), B = { club: ['index.html', 'Clubhouse'], maths: ['meadow-maths.html', 'Maths'], words: ['meadow-words.html', 'Words'] }[from] || ['index.html', 'Clubhouse'];
    GAME.backHref = (GAME.assetBase || '') + B[0]; GAME.backLabel = B[1];
    document.body.classList.add('gu-page');
  }
  addStyle(CSS, 'meadow-core-css'); addStyle(BOSS_CSS, 'meadow-boss-css');
  if (!$('link[href*="fonts/fonts.css"]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = 'fonts/fonts.css';
    document.head.appendChild(l);
  }
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="meadow" aria-hidden="true"></div>
    <div id="app">
      <header class="hud">
        <a class="icon-btn wood-tag" href="${esc(GAME.homeHref)}" title="Back to the Clubhouse" aria-label="Back to the Clubhouse">${CHEVRON}<span>Clubhouse</span></a>
        <div class="title" id="homeLink" role="button" tabindex="0"><span aria-hidden="true">${MeadowArt.icon(GAME.icon)}</span> <span id="appTitle"></span></div>
        <div class="chip streak" id="streakChip" title="Right answers in a row"><span class="flame" aria-hidden="true">${MeadowArt.pic('flame')}</span> <span id="streakNum">0</span><span class="sr"> right in a row</span></div>
        <div class="chip bones" id="boneChip" title="Your bones">${boneSVG()} <span id="boneNum">0</span><span class="sr"> bones</span></div>
        <button class="icon-btn" id="shopBtn" aria-label="Bone Shop"><span aria-hidden="true">${MeadowArt.pic('basket')}</span><span class="lbl"> Bone Shop</span></button>
      </header>
      <main id="screen"></main>
    </div>`);
  if (window.BonnieVoice) Object.assign(window.BonnieVoice, { base: GAME.assetBase || '', getName: nameOf, getAudio: ac, getRate: () => S.voiceRate || .9, enabled: () => S.voice !== false });
  document.body.classList.toggle('walk-page', !!GAME.walk);
  if (GAME.walk) { // Bonnie's Walk: no shop or world list here, and leaving part-way asks first
    $('#shopBtn').style.display = 'none'; $('#homeLink').style.cursor = 'default';
    const club = $('.hud a.icon-btn'); club.onclick = e => { e.preventDefault(); stopWalk(GAME.homeHref); };
  } else {
    $('#homeLink').onclick = () => { shopFromClub = false; homeScreen(); };
    $('#shopBtn').onclick = () => { sfx.pop(); shopScreen({ welcome: true }); };
  }
  document.addEventListener('pointerdown', () => ac(), { once: true });
  music().setup({ track: GAME.walk || GAME.grownUpsPage ? null : { maths: 'maths-map', english: 'words-map' }[GAME.subject], base: GAME.assetBase || '',
    getAudio: ac, enabled: () => { const s = S || load(); return s.music !== false && s.clubSound !== false; } });
  if (GAME.walk) window.addEventListener('resize', () => { if (G && G.walk) renderPath(); });
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { S = load(); renderHud(); applyTheme(); } });
  applyTheme(); renderHud(); Voice().load(); checkFullGame();
  // game.html#shop opens the Bone Shop straight away (the Clubhouse links there)
  // game.html#grownups opens the grown-ups area (after the sum check): the Clubhouse links there
  if (GAME.walk) startWalk();
  else if (GAME.grownUpsPage) parentGate(parentScreen); // nothing of the games here: no hello from Bonnie, no map
  else if (location.hash === '#shop') { shopFromClub = true; shopScreen({ welcome: true }); }
  else if (location.hash === '#grownups') { parentFromClub = true; homeScreen(); parentGate(); }
  else homeScreen();
}

window.Meadow = {
  version: SAVE_VERSION,
  RULES, HATS, SLOTS, THEMES, COATS, STARTER_PRIZES, OLD_IDS, OLD_KEYS, LINES,
  // content
  registerWorld, addLevels, worlds: subjectWorlds, world: worldById, visibleWorlds, shownYears, levelUnlocked, starSummary, starsThisWeek, weekStart, today: () => localDay(),
  // play
  startGame, startLevel, correct, wrong, helped, askedBonnie, next, finishLevel, bubble, later, learner, isBusy, round,
  streak: { get: () => streak, set: n => { streak = n; renderHud(); }, heat: heatOf, opts: STREAK }, // Bigger streaks (1.2), for the tests
  teach: { at: teachAt, CHANCE: TEACH_LEVEL_CHANCE }, // Teach Bonnie (for the tests)
  // for js/meadow-quiz.js: the run of questions being played, and the engine's own parts of a question screen
  run: { get: () => G, set: g => { G = g; }, ctx, dock: dockHTML, pips: renderPips, shown: questionShown, askBonnie: () => askBonnie(), endCards },
  runsToday: key => runsToday(S || load(), key), countRun: (s, key) => { const d = rollDay(s); d.normalRuns[key] = (d.normalRuns[key] || 0) + 1; },
  nameCase, // "harvey" → "Harvey"
  weekReport, weekPanel: () => weekPanelHTML(), // the grown-ups "this week" numbers, and the panel
  startWalk, walkInfo, walk: { MIXES: WALK_MIXES, KEY: WALK_KEY, BONUS: WALK_BONUS, walkable, plan: () => { S = load(); return planWalk(); }, stop: stopWalk,
    skipHello: () => { if (G && G.walk && !G.done && !$('#area')) walkStep(); }, // tests: show the first question now
    dig: DIG, makeDig, digLines, treasures: TREASURES }, // the surprise dig (tests set dig.chance)
  // save
  save: { get key() { return KEY; }, load: () => (S = load()), get: () => S, mutate, migrate, readOld, normalise, catchUp, oldPrint },
  stars: (worldId, levelId) => { if (!S) S = load(); return S.stars[worldId + '/' + levelId] || 0; },
  // screens
  home: () => homeScreen(), worldMap: id => worldScreen(id), shop: opts => shopScreen(opts || {}), grownUps: () => parentGate(),
  openGrownUps, // the game's Grown-ups buttons: the sum, then grown-ups.html (tab: 'general', 'players', 'maths', 'words' or 'rewards')
  // the App Store app's free taster and unlock
  players: { MAX: MAX_PLAYERS, KEY: PLAYERS_KEY, on: () => inApp(), list: playerList, board: familyBoard, add: addPlayer, switchTo: switchPlayer, remove: removePlayer },
  fullGame: { FREE_LEVELS, KEY: FULL_KEY, has: hasFullGame, paid: paidLevel, box: paidModal, unlock: unlockScreen, check: checkFullGame },
  // Ranks (1.2): the steps, the player's rank, the badge and the card (see RANKS)
  ranks: { LIST: RANKS, TIERS: RANK_TIERS, AT: RANK_AT, of: rankOf, label: rankLabel, forEarned: rankFor, spent: spentOf, badge: rankBadgeSVG,
    card: showRankCard, due: rankUpDue, check: rankCheck, nowLine: rankNowLine, upLine: rankUpLine },
  // Bonnie's first-time help (the Clubhouse uses at() for the walk and the shop)
  tips: { IDS: TIP_IDS, GROWNUPS_KEY: GROWNUPS_TIP_KEY, due: tipDue, at: tipAt, CSS: TIP_CSS },
  // the App Store app's weekly reminders (for the tests)
  reminders: { KEY: REMIND_KEY, IDS: REMIND_IDS, GAP_DAYS: REMIND_GAP_DAYS, HOURS: REMIND_HOURS, LINES: REMIND_LINES,
    DAILY_IDS, DAILY_HOURS, DAILY_LINES, dailyDates,
    settings: reminderSettings, set: saveReminderSettings, dates: reminderDates, schedule: scheduleReminders, ask: askReminders },
  // UI kit for world files
  ui: { $, $$, esc, fmt, rand, randInt, shuffle, wait, plural, reduceMotion, say, hush, whenQuiet, sfx, tone, ac, animate, hearts, banner, confetti,
    shakeScreen, tickle, tickleEgg, revealOnPhone, addBones, draggable, modal, bonnieSVG, bonePath, boneSVG, bonnieHTML, hatSVG, refreshBonnies, show,
    applyTheme }, // the theme and Bonnie's coat colour
  spokenLines, hostLines, numberLines,
  // Boss levels (1.2): Captain Croak's showdown at the end of every world (see BOSS)
  croak: { NAME: CROAK, svg: croakSVG },
  boss: { get intro() { return BOSS.intro; }, set intro(v) { BOSS.intro = !!v; }, BONES: { FIRST: BOSS.FIRST_BONES, AGAIN: BOSS.AGAIN_BONES }, LINES: BOSS.says, is: (wid, li) => isBoss(worldById(wid), li), won: wid => bossWon(wid),
    wins: () => ({ ...((S || load()).bosses || {}) }), bones: bossBones, left: () => (G && G.boss ? G.boss.left : null) },
  // the children in the questions and stories: [{ name, pronoun, their }], and one picked at random
  characters: CHARACTERS, character,
  // tests only: pretend the date is something else (fn returns a Date; leave it out to go back to the real clock)
  setClock: fn => { clock = typeof fn === 'function' ? fn : () => new Date(); },
};
})();
