# Harvey's Meadow Clubhouse

An arcade home page linking Harvey's learning games. Bones earned in any game go into one shared bone bowl.

| File | What it is |
| --- | --- |
| `index.html` | **Harvey's Meadow Clubhouse**, the home page. Shows the bone total and links to each game. |
| `meadow-maths.html` | **Harvey's Meadow Maths** (described below). |
| `meadow-words.html` | **Harvey's Meadow Words**: Year 2 English, with Phonics Forest, Tricky Word Trail, Sentence Meadow and Bonnie's Story Nook. |

The player's name is entered on the Clubhouse page the first time it opens (and changed there with **✏️ Change name**). Every game uses it in titles and in Bonnie's dialogue. It always starts with a capital letter, like Bonnie's ("harvey" is saved and shown as "Harvey", "mary-jane" as "Mary-Jane"), and a saved name typed in lowercase is put right the next time a page opens.

In Sentence Meadow's capital letters questions, Bonnie, every word of the player's own name, the days, the months (but not "may" and "march", which are ordinary words too), London, Sam, Christmas and "I" always need a capital, in every sentence (`ALWAYS_CAPS` in `worlds/y2-english-sentences.js`). In Word Order the capitals aren't his job, so putting a repeated word ("the … the") in the other spot never counts against him. If a game is opened before a name has been entered, it sends the player to the Clubhouse first.

Every map has a sign that goes back to the Clubhouse, and every back sign names where it goes ("‹ Clubhouse", "‹ Maths", "‹ Map"). Inside a level the only way out is ‹ Map, and once a question has been answered Bonnie asks before leaving (bones are kept; stars only come at the end). The Grown-ups button is a cog: a padlock only ever means something is locked. All games share one save (`meadow-save-v1` in `localStorage`): bones, the player's name, Bonnie's dress-up, themes, the real-life prize list, the record of bones spent and every level's stars. (The old games saved to `harvey-splitter-v1` and `meadowWords_english_v1`; those are kept, read only.)

To add another game, add an entry to the `GAMES` list in the `CONFIG` block at the top of the script in `index.html`.

# Harvey's Meadow Maths

A Year 2 (Key Stage 1) maths game for iPad, built for Harvey with help from Bonnie, the family's brown cockapoo.

Eight worlds:

- **The Partitioning Park:** splitting numbers into tens and ones (for example 47 = 40 + 7), with base-ten blocks and counters.
- **Number Bonds Burrow:** adding and taking away: number bonds to 10 and 20, tens facts to 100, 2-digit sums, three numbers and fact families.
- **The Stepping Stone River:** number lines from 0 to 100. Harvey drags Bonnie along the line to find numbers.
- **The Array Orchard:** equal groups, rows of apples and the 2, 5 and 10 times tables.
- **The Sharing Pond:** sharing fairly, grouping, halves, thirds and quarters.
- **Harbour Market:** coins and notes, making amounts, pounds and pence, shopping and giving change.
- **Shape Castle:** flat and solid shapes, sides and corners, mirror lines, faces and edges.
- **The Clock Tower:** telling the time to 5 minutes, setting a clock, minutes and hours, how long and what time later.
- **Captain's Cove:** reasoning. Captain Croak, a pirate frog, makes conjectures (ideas that might be true). Harvey tests them, busts them or proves them.

The player's name (entered on the Clubhouse page) is used in the game's title, throughout Bonnie's dialogue and in the story questions.

The game is designed around resilience. There are no timers, no lives and no red "wrong" screens. Asking Bonnie for help never costs anything.

## Playing it

Open `index.html` (the Clubhouse) in Safari on the iPad and pick a game.

### Installing on the iPad and playing offline

The Clubhouse is a Progressive Web App (PWA), so it can be installed and then played with no internet connection.

1. Open the site in **Safari** while online, and let the Clubhouse load fully.
2. Tap **Share → Add to Home Screen**. The icon is Bonnie with "Meadow Club".
3. Open it from the home screen. It runs full screen, like an app.

The Clubhouse page shows a small banner with these steps until it's added (or someone taps ✕). On Android phones and in Chrome on a computer the banner has an **Install** button instead, which adds it in one tap.

After the first visit, all four pages (including Bonnie's Walk), the icons and the fonts are saved on the iPad, so everything works offline. When the iPad is online, the newest version of each game loads automatically.

**Saved progress and the home screen icon:** on iPad, an app added to the home screen usually keeps its own saved progress, separate from Safari. If the player has been using Safari until now, their bones and progress may not appear in the installed app. If so, a grown-up can set the bone balance in the grown-ups settings, and the name is entered again on the Clubhouse page.

The first time the Clubhouse opens, Bonnie asks for the player's name.

### The Partitioning Park (8 paths)

| | Path | What it practises |
|---|---|---|
| 1 | Teen Numbers | 11 to 19 as a ten and some ones |
| 2 | Tens and Ones | 2-digit numbers |
| 3 | Missing Parts | 63 = 60 + ? |
| 4 | Hundreds | 3-digit numbers |
| 5 | Tricky Zeros | Numbers like 405 |
| 6 | Split It Another Way | 45 = 30 + 15 (swapping a ten for ten ones) |
| 7 | Thousands | 4-digit numbers (stretch) |
| 8 | Partition to Add | 34 + 25 by adding tens, then ones |

**Tens are bundles, not ones.** To avoid the "4 rods = 4" trap, every ten-rod is strapped like a bundle and carries a "10" tag, and tens and ones sit on differently tinted trays. Tapping the rods counts them in tens out loud ("10, 20, 30, 40!"), with each rod lighting up in turn. Bonnie's clue says "Those long rods are super bundles worth 10 each! Count by tens: 10, 20, 30, 40!", and her step card counts along too. Counters in the hundreds levels count in 10s or 100s the same way.

### Number Bonds Burrow (7 burrows)

Year 2 asks children to recall addition and subtraction facts to 20 fluently and use them for facts up to 100. The main picture is the **burrow frame**: a ten frame drawn as 10 burrow holes in two rows of 5 (two frames for numbers up to 20). Bones are the first number and carrots the second. Harvey taps an empty hole to drop one in, or taps a bone for Bonnie to eat it. Nothing under the picture counts for him, so the answer is never given away.

| | Burrow | What it practises | Easy version |
|---|---|---|---|
| 1 | Bonds to 10 | Pairs that make 10, both ways round (7 + ? = 10, 10 − 3) | Pairs to 5 and 6 |
| 2 | Bonds to 20 | Facts to 20, filling the first burrow to 10 first (8 + 5 = 13, 14 − 6 = 8) | No crossing 10 |
| 3 | Tens Facts | Using a bond to 10 for tens, with bags of 10 (3 + 7 = 10, so 30 + 70 = 100) | Totals to 50 |
| 4 | Ones and Tens | A 2-digit number add or take away ones or tens (46 + 3, 46 + 30, 58 − 20), with base-ten blocks | No crossing a ten |
| 5 | Two-Digit Diggers | 2-digit add and take away 2-digit, tens first then ones (34 + 25, 67 − 24) | No exchanging |
| 6 | Three Little Numbers | Adding three numbers by spotting a bond to 10 (4 + 6 + 3) | Totals to 10 |
| 7 | Fact Families | Missing numbers (? − 8 = 7), using one fact for another, and "true or false: 5 − 3 = 3 − 5" | Within 10 |

Word problems with the player's name and Bonnie come up in every level. The world is in `worlds/y2-maths-number-bonds.js`; the burrow frame is in the kit (`vis: { type: 'burrow' }`, made with `MeadowMaths.burrow({...})`), so other worlds can use it too. `tests/number-bonds-test.html` checks every kind of question (see "Try it" below).

### The Stepping Stone River (5 stones)

| | Stone | What it practises |
|---|---|---|
| 1 | Full Tick Trails | Missing numbers on fully marked lines (0–20, 0–50) |
| 2 | Stepping Stones | Counting on and back in 2s, 5s and 10s |
| 3 | Midpoint Explorers | Estimating on a line with only 0, 50 and 100 marked (within 2 counts as right) |
| 4 | Tens Boundaries | Which two tens a number sits between |
| 5 | Froggy Jumps | Adding and taking away ones and tens by jumping along the line |

### The Array Orchard (5 trees)

| | Tree | What it practises |
|---|---|---|
| 1 | Bone Groups | Equal groups as repeated addition (5 + 5 + 5) |
| 2 | Grid Builder | Tap or drag to grow rows and columns of apples (up to 5 × 10) |
| 3 | The Swapping Tree | Turning the array shows 3 × 4 = 4 × 3 |
| 4 | Times Tables Harvest | 2, 5 and 10 times tables, with skip-counting help |
| 5 | Word Problems | Little stories with groups, using the player's name |

### The Sharing Pond (7 lily pads)

| | Lily pad | What it practises |
|---|---|---|
| 1 | Equal Sharing | Tapping bones into bowls until the share is fair (12 ÷ 3) |
| 2 | Grouping | Filling baskets of 2, 5 or 10 to see how many fit |
| 3 | Half a Pond | Halves of amounts, shared between two lily pads |
| 4 | Quarter Splitting | Quarters of amounts and shapes, and naming ½, ¼ and ¾ |
| 5 | Inverse Check | Using a times fact to solve a sharing fact, and back again |

There are two more lily pads: **6 Thirds Island** (a third of an amount, which shape is cut into thirds, what fraction is shaded) and **7 Three Quarters** (three quarters of an amount and of a shape, and two quarters are the same as a half). They come from `worlds/y2-maths-sharing-fractions.js`.

### Harbour Market (7 stalls)

Coins and notes are our own drawings (never copies of real coin designs), in the right colours, sizes and shapes. Money is always in p and £, never bones, and word problems use the story characters, never the player's name.

| | Stall | What it practises |
|---|---|---|
| 1 | Coin Spotting | Every coin and note, which is worth most, and the p and £ signs |
| 2 | Counting Coins | How much money is there? Biggest coin first, then count on |
| 3 | Make the Amount | Tap coins into Bonnie's purse to make a price |
| 4 | Another Way | The same amount with different coins, and the fewest coins |
| 5 | Pounds and Pence | £1 is 100p; counting pounds, notes, and pounds and pence together |
| 6 | Market Shopping | Add two prices from a stall; how much more is one than the other? |
| 7 | Giving Change | Count on from the price to the coin that was paid |

The world is in `worlds/y2-maths-money.js`; the coins, notes, purse and market stall are in the kit (`vis: { type: 'coins' | 'purse' | 'stall' }`). `tests/money-test.html` checks every kind of question.

### The Clock Tower (7 levels)

Times are always in words ("quarter past 3"), never digital. The clock's hands move with −5 and +5 buttons, and a "Count in 5s" button lights the numbers round the face.

| | Level | What it practises |
|---|---|---|
| 1 | O'Clock and Half Past | The long hand at 12 or at 6 |
| 2 | Quarter Past and To | The long hand at 3 or at 9 |
| 3 | Five-Minute Steps | Count round the clock in 5s ("20 past 2", "25 to 7") |
| 4 | Set the Clock | Move the hands to show a time |
| 5 | Minutes and Hours | 60 minutes in an hour, 24 hours in a day, half and quarter hours |
| 6 | How Long? | The time between two clocks, and which takes longer |
| 7 | Before and After | What time it will be later or was earlier, and Bonnie's day in order |

The world is in `worlds/y2-maths-time.js`; the clock is in the kit (`vis: { type: 'clock' | 'clocks' }`). `tests/time-test.html` checks every kind of question. On the meadow map, the tower's clock shows the real time when the map opens.

### Captain's Cove (6 levels)

Captain Croak floats on his lily-pad raft and makes a claim, called a **conjecture**, in a speech scroll. Harvey decides whether he's right and says how he knows. Bonnie is still the helper.

| | Level | What it practises |
|---|---|---|
| 1 | True or False? | Is the claim true? Then pick the best of 3 reasons |
| 2 | Treasure Chests | Drag the claim into the Always, Sometimes or Never chest |
| 3 | Test the Captain | Tap numbers to test a claim. One that doesn't fit busts it |
| 4 | Spot the Mistake | Tap the wrong step in the Captain's working, then fix it |
| 5 | Prove It! | The claim is true: prove it with blocks, a number line or a picture |
| 6 | Odd One Out | Which of 4 numbers doesn't belong, and why? Any right answer counts |

Every claim is made by code with its own check, so none is ever marked wrongly, and claims never contain their own answer. The world is in `worlds/y2-maths-captains-cove.js`; the Captain's drawing and name (`CAPTAIN`) are at the top. The claim screens (verdict and reason, treasure chests, the tester and the worked steps) are in the kit, so another world could have a host too. `tests/captains-cove-test.html` checks every kind of question. Tap the Captain and he says one of his lines.

## How Bonnie helps

The **Ask Bonnie** button, or a wrong answer, moves one step up a help ladder:

1. **Clue:** a short spoken hint, with the important part of the picture glowing.
2. **Step by step:** a card of small questions, each with big buttons to tap.
3. **Guided:** the exact buttons to press glow, or a green zone shows where Bonnie goes.

Harvey always gives the final answer himself.

Asking for help is framed as a superpower. Each Ask pops up a **Scout Tip!** badge, and the first one in each play of a level earns a **+1 Scout bone**. Bonnie plays a silly sidekick: her clues come with lines like "Bonnie's tail got in the way!", and on the step-by-step card she sometimes makes a funny wrong guess ("Is it… 100?!") so Harvey can put her right.

The game also adjusts the difficulty quietly. After two answers in a row that needed step-by-step or guided help, the next questions get easier, for example smaller numbers or extra labels. After two answers in a row done solo or with just a clue, it goes back to normal. Nothing on screen shows this.

## Bones and the Bone Shop

Bones work the same in every game and world:

- **Normal plays:** the first **2** plays of each level each day pay **1 bone** for every right answer.
- **Extra practice:** the 3rd and later plays of that level on the same day pay no bones per answer, but **3 bonus bones** for finishing. An **Extra practice** chip shows in the top bar, and Bonnie says so at the start, so the missing answer bones don't look like a bug. Everything else (sounds, streak banners, stars, MASTERED) works as usual.
- **Asking Bonnie:** **+1 bone** once per play, in any play.
- **New best stars:** **3 bones** for each star better than the best so far.
- There's no limit across the game: five different levels in a day all pay normally. Practice is never limited, only how fast bones come.
- So a 10-question level played 5 times in one day (3 stars the first time) pays (10 + 9) + 10 + 3 + 3 + 3 = 38 bones.

The **Bone Shop** can be opened from the Clubhouse (the **Bone Shop** button under the games, or at the top), or from inside either game. It has three tabs:

- **Real prizes:** set by grown-ups, shown in tiers. When he has enough bones he taps **Redeem**, and a grown-up holds a button for 3 seconds to say yes.
- **Bonnie's hats:** Pirate Eyepatch (50), Party Hat (75), Wizard Hat (150), Crown (300). Bonnie wears the chosen hat everywhere, even on the number line.
- **Meadow themes:** Daytime Meadow (free), Sunset Trail (100), Under the Sea (200), Spooky Moonlit Night (250), Christmas Lights (350), Winter Snow (400).

The starter real-life prizes (you can edit, delete or add your own in the grown-ups panel):

| Tier | Prizes |
|---|---|
| Little treats | Choose the after-school snack (30), Stay up 10 mins late (40), Be the DJ for the car journey (50) |
| Small prizes | 15 mins extra gaming/screen time (100), Choose tonight's dessert (120), 30 minutes later bedtime (150) |
| Medium prizes | Special treat from the corner shop (300), Choose the Friday night family movie (400), Small toy or trading card pack (500) |
| Big goals | Trip to the bowling alley (1,000), Small buildable toy set (1,200), Special weekend outing with a parent (1,500) |

If an earlier starter list was never edited, the game swaps in this list automatically. If you had edited them, your list is kept; the grown-ups panel has a **Use the starter prize list** button to switch over.

Hats and themes are bought once and kept. He can swap between the ones he owns for free. Purchases appear in the grown-ups list of prizes claimed.

## Ranks (1.2)

Every player has a rank that goes up with **every bone they have ever earned**: Pup, Explorer, Ranger and Legend, each in three steps (Pup 1 to Legend 3). Spending bones in the shop or on prizes never lowers it, and neither does a grown-up lowering the balance or resetting stars, so a rank never goes down.

| Rank | 1 | 2 | 3 |
|---|---|---|---|
| Pup | 0 | 50 | 120 |
| Explorer | 200 | 320 | 480 |
| Ranger | 700 | 950 | 1,250 |
| Legend | 1,600 | 2,100 | 2,700 |

(Bones earned in all. At about 30 to 40 bones on a day of steady play: Explorer in the first week or so, Ranger in about a month, Legend after two or three months.)

- **Where it shows:** a badge and the rank under the player's name on the Clubhouse (tap it for the journal's Ranks page), a badge in the top bar of the maps and level maps (tap it to see how far to the next rank), and a **Ranks** page in the explorer's journal with a stamp for every rank. VoiceOver reads the rank with the name ("Sam, Ranger 2").
- **Going up:** at the end of a level or a walk (never in the middle of a question), a card with the new badge, Bonnie, a fanfare and her line ("Wow, Sam! You're a Ranger now!"). Reduce Motion keeps the badge still and leaves out the confetti. If a new level starts before the card has its moment, it waits for the end of that level.
- **Players who update from 1.1** get their rank straight away, from the balance plus every bone spent (each purchase and prize is in the save with its cost), and see its card at the end of their next level or walk.
- **Grown-ups:** the Rewards page shows each player's rank and the bones earned in all. Bones a grown-up adds there count towards the rank.
- The steps are `RANK_AT` in `js/meadow-core.js` (see RANKS there). Changing them later never takes a rank away. The tests are in `tests/ranks-test.html`.
- **Bonnie's rank lines** are in `LINES.rankUp`, `LINES.rankNow` and `LINES.rankTop`. They are recorded (60 clips, 4 December 2026), so Bonnie says them in her usual voice. The steps are said as words ("Ranger two"), so each is a recorded line.

## Boss levels: Captain Croak's showdown (1.2)

The **last level of every world**, in Maths and in Words, is a showdown with **Captain Croak**, the cheeky frog pirate from Captain's Cove. The questions are the level's own; only the moment around them is bigger. Nothing can be lost.

- **The level map** shows Captain Croak on his raft beside the last stone, and its tag says **Showdown**. Once he's beaten, his hat is knocked askew. Locked levels and the free taster's full-game levels stay locked exactly as before.
- **Before the first question:** a card with Captain Croak and his challenge ("Arr! Nobody beats Captain Croak!") and a **Let's go!** button.
- **The boss bar** sits in the top bar in place of the question dots: Captain Croak's head and one notch for each question. A right answer knocks a notch off (with a wobble and a thud). A wrong answer never puts one back, so he can only be beaten more slowly. Bonnie's help, the hints and the warm-ups work as usual (warm-ups don't touch the bar). He says something when he's half beaten and when one notch is left, after Bonnie has finished her well done.
- **Beating him:** the level-complete card says **You beat Captain Croak!**, with him knocked over, his beaten line, and the first time **New stamp in your journal!** The journal has a **Croak** page with a stamp for every place where he's been beaten.
- **Boss bones:** **10 bones** the first time each world's Captain Croak is beaten (in any play), then **2 bones** for each later win in a normal play, and none in extra practice (which already pays its 3). A whole 8-question level pays 8 answer bones and up to 9 star bones, so even a first win doesn't swamp it. Boss bones count towards ranks like any other bones.
- **Saved** in each player's save (`bosses`: the day of the first win and how many wins), never taken away and not touched by resetting stars. Backups carry it.
- **His voice:** Captain Croak's lines (`BOSS.says` in `js/meadow-core.js`) are recorded in his own voice into `audio/captain/` (`npm run voice:check` lists any still to record). A line without a recording stays on screen in his speech bubble and he says nothing in the app, so the showdown never waits for a recording. Bonnie's journal lines for the Croak page are in `js/meadow-look.js`.
- **Music:** showdowns have their own track, "Captain Croak's Chase", the only music on a question screen. It's softer than the maps' music, dips whenever Bonnie or Captain Croak speaks, starts from the top each time and fades out as he's beaten. The grown-ups' Music switch turns it off. Reduce Motion keeps Captain Croak still.
- The tests are in `tests/boss-test.html`. Test pages that play levels quickly can skip the challenge card with `Meadow.boss.intro = false`.

## Little extras

- A correct answer shakes the card a little, sends glowing bones and the answer's numbers popping out, and plays a bone rattle.
- Each level has a short story banner above the question, such as "Help Bonnie dig up her buried bone at 45!".
- After 5 seconds without a tap, a butterfly or frog wanders across, or Bonnie wiggles her ears.
- Tapping Bonnie tickles her.

## Bonnie's Walk

A big **🐾 Bonnie's Walk** button sits at the top of the Clubhouse, above the game cards. A walk is 5 quick questions, English and maths mixed, on a meadow path. It's there so maths turns up inside something friendly, instead of Harvey having to choose it.

- **The path:**
  - A little meadow scene (sky, sun, drifting clouds, hills) with a winding trail of 5 stepping stones and Bonnie's house and bone bowl at the end. The night, snow, Christmas and sea themes have their own colours (the night sky has a moon).
  - Each stone shows the icon of the game its question comes from, so he can see what's coming.
  - Each right answer turns a stone gold with a paw print, the walked part of the trail fills with paw dots, and Bonnie trots (with a little hop) to the next stone.
  - The question underneath is drawn by its own world (the English card, or the maths screen), but there are no "English" or "Maths" labels.
- **Nothing can be failed:**
  - There are no stars and no mistakes.
  - A wrong answer gets a kind word ("Hmm, let's sniff that one out together!"), and Bonnie's help moves up a rung by itself. For English that ends with Watch Me!, and for maths with glowing buttons.
  - The walk only moves on after a right answer.
- **The surprise dig:**
  - From his second walk ever, about one walk in two, Bonnie sniffs something between two stops (before stop 2, 3, 4 or 5). A ❗ dig spot pops up beside the path and she runs off to it.
  - Three dirt mounds with signs, and one quick question: a bond to 10, a double, add 10, a "Bonnie ate some bones" take-away, or which word rhymes (bone, cat, dig, ball, bee, sun, dog, cake).
  - The right mound: earth flies up and she finds treasure (a golden bone, her lost ball, a teddy, a jewel, a coin or a tiny crown), and 1 answer bone, as for any walk answer.
  - A wrong mound turns up something silly (an old sock, a muddy boot, a worm, soggy leaves), and her help goes up a rung: a clue, then she digs up a wrong mound herself, then the right one glows.
  - It's a bonus, not one of the 5 stops: the walk is still 5 stops. Everything she says in it has no numbers, so it's all in her recorded voice.
- **The questions:**
  - **English:** a random level he has at least one star in, at normal difficulty. A new player gets each English world's first level.
  - **Maths:** only the first 2 levels of each maths world, plus any maths level he already has a star in, always with easy numbers.
  - **Quick taps only:** the number pad or tapping an answer. Dragging along a number line, building grids or blocks, and Captain's Cove never come up.
  - Each walk starts its maths with a different world from the last walk, and never uses the same maths level twice.
- **The mix:** in Grown-ups (in either game) under **🐾 Bonnie's Walk**:
  - **Gentle** (the default): English, maths, English, maths, English.
  - **Even:** maths, English, maths, English, maths.
  - **More maths:** maths, maths, English, maths, maths.
- **Bones** (Bones v1.1, under the id `walk/daily`):
  - The first 2 walks each day pay 1 bone per right answer plus a **5-bone walk bonus**, so 10 in all.
  - Later walks that day are extra walks: 3 bones for finishing.
  - Asking Bonnie pays 1 bone in any walk.
- **The streak:**
  - The button shows "🐾 3 days in a row!" from 2 days on.
  - A missed day quietly drops it (no sad message), and the next walk starts again at 1.
  - Stopping a walk part-way (🏠 asks first) keeps the bones earned but doesn't count for the streak.
- **The page** is `bonnies-walk.html`. It loads every world file, so a new world file is added there too.

## The grown-ups "This week" panel

At the top of Grown-ups (in every game) a **📅 This week** panel shows the check-in numbers, so there's no need to export the save:

- **A table with three columns:** this week (Monday to today), last week, and the last 4 weeks. Its rows:
  - **Walks finished**
  - **Maths levels opened:** how many starts, how many different levels, and on how many days. Every one of these was Harvey's own choice from the map, because walks never open a level.
  - **New stars**, for English and for Maths
- **The walk streak.**
- **Maths opened this week:** each level, most opened first.
- **Where Bonnie's help was needed most in maths:** the 3 maths worlds where the step card or glowing buttons were used most, and the level where it happened most. This comes from the last play of each level (the same numbers as the "How each answer was reached" table further down).
- **How it's counted:**
  - Each level start is saved in `levelStarts` as `{ key, day, via }`. `via` is `map` (its stone), `again` (Play again) or `next` (Next level).
  - Starts older than 90 days are cleared when a new level starts.
  - Weeks run Monday to Sunday, local time.
  - A day after today (a clock moved back) is never counted.
  - Working out the numbers never changes the save.
  - On a game page that hasn't loaded the other game's worlds, their names are made from their ids (for example "Number bonds").

## Teach Bonnie

Now and then Bonnie has a go at a maths question herself, and Harvey checks her. It makes him the expert.

- **What he sees:**
  - A 🎓 **Teach Bonnie** chip, and Bonnie's answer in a dashed box: "I think it's 9! I had a try at this one. Can you check it for me?"
  - Two buttons: **That's right, Bonnie!** and **Oops, Bonnie!**
  - After **Oops**, the answer box empties: "Can you show me the right answer?" He types it on the usual number pad, and Bonnie says "You're a brilliant teacher, Harvey!"
  - If she was right and he agrees: "Phew! Thank you for checking my working!"
- **If he gets the check wrong:**
  - He says she's right when she isn't: "Hmm, are you sure? Let's count it together." The pad appears and Bonnie's help goes up a rung, as for any wrong answer.
  - He says "Oops" when she was right: "Let's check. I think I did get it this time!" Then he taps **That's right**.
  - **Ask Bonnie** while checking her means "let's work it out together": the pad appears with the help.
- **Bonnie's answers:** she's wrong about 2 times in 3, with a slip a child really makes (off by one, off by ten or forgetting to exchange, or the digits swapped). Her wrong answer is never the right one by accident.
- **Which questions:** any maths question with one whole-number answer box, in any world except Captain's Cove (`teach: false`). Number Lines has none, so it never gets one.
- **How often:**
  - **Maths levels:** about one level in two gets one Teach Bonnie question, never the first question and never a warm-up. If the chosen question can't be one, the next question that can is used. It counts like any other question: a wrong check is a mistake, help counts as help, and the right answer pays its bone.
  - **Bonnie's Walk:** one maths stop per walk, from his second walk ever (the very first walk stays simple). Nothing can be failed there, as with the rest of the walk.
- **Grown-ups:** under **🐾 Bonnie's Walk**, the **Teach Bonnie questions** box (on by default) turns it off everywhere. It's saved as `settings.teachBonnie`.
- **Where it lives:** the maths kit (`worlds/y2-maths-kit.js`) turns a question into a Teach Bonnie one when the core asks with `make({ teach: true })`. The core (`js/meadow-core.js`) decides when to ask. No world file has its own Teach Bonnie code.

## Warm-ups and hiding the gap

These make starting maths feel safe (the maths confidence pack, Stage 2: see `docs/MATHS_CONFIDENCE_PLAN.md`).

- **Maths warm-ups:**
  - Every maths level starts with **2 warm-up questions**: the level's own kinds of question with easy numbers, marked with a 🔥 **Warm-up** chip.
  - Warm-ups don't count for stars: their mistakes and help are ignored, and they're left out of the help table.
  - They pay answer bones like any other question, under the usual Bones v1.1 rules.
  - There are no warm-ups in Meadow Words or Captain's Cove.
  - Grown-ups can switch them off in the Meadow Maths settings (**Maths warm-ups**).
- **Clubhouse cards:**
  - Each card shows **⭐ N new stars this week** (Monday to Sunday) instead of the total.
  - With none yet this week, it shows **Ready when you are! 🐾**.
  - When every star in a game is won, it shows **All mastered 🏆**.
  - The full totals are still in the grown-ups area.
- **Level maps:** a level that has never been played shows a gold **New!** badge instead of three empty stars. Levels with stars look the same as before.
- **The star log:** each time a level's best stars go up, the save notes the level, the old and new stars and the date (`starLog`). This is what "this week" counts. Resetting a game's stars clears its part of the log too.

## For grown-ups

Tap the faded gear icon in the top-right of the home screen and answer the times-table question. From there you can:

- see whose name is being used (the name itself is changed on the Clubhouse page)
- set or reset the bone balance
- add, edit or delete prizes (title, description and cost)
- see which prizes have been claimed, with dates
- see a table for each level: how many answers were solo, after a clue, step by step or guided, and how many questions were made easier
- turn sound, read-aloud, "open all levels" and maths warm-ups on or off, or reset progress

## Saved progress

Progress, bones and prizes are saved **in the browser on that device** (in `localStorage`). Nothing is sent anywhere.

This means:

- Each device has its own progress.
- Clearing Safari's website data, or browsing in a Private tab, starts afresh.
- Updating the game file keeps progress, as long as the page address stays the same.

## The shared engine

`js/meadow-core.js` is the shared engine the game pages and Bonnie's Walk use: one save (`meadow-save-v1`), the star and bone rules, the world map, the level-complete screen, the Bone Shop, the grown-ups area and Bonnie. The pages themselves are short: `index.html` (the Clubhouse), `meadow-maths.html` and `meadow-words.html` each load the engine and their world files.

- **Old saves are only read.** The first time the engine runs, it copies `harvey-splitter-v1`, `meadowWords_english_v1` and `meadowClubhouse_sound` into `meadow-save-v1`. Words stars carry over. A Maths level that was done becomes 1 star. The old keys are never changed, so they stay as the rollback.
- **Catching up with the old saves.** Each time it loads, the engine checks whether the old saves have changed since it last looked (for example, the old games played offline on an iPad that still had them saved). If so it copies the new progress across: the best stars of both, every dress-up item owned in either, and the bones the old game earned or spent since. A save made in the beta, before go-live, takes the live bones instead, because beta bones were only for trying things out.
- **Stars:** 3 stars for at most 1 mistake and no help. 2 stars for at most 4 mistakes and at most 1 help. Otherwise 1 star. The best result is kept. A level unlocks once the one before has a star.
- **Bones:** the numbers are in `RULES` in the engine. 1 per right answer in the first 2 plays of a level each day (`NORMAL_RUNS_PER_DAY`), then extra practice plays pay 3 for finishing instead (`EXTRA_RUN_BONES`). +1 the first time Bonnie is asked in a play, and 3 per *new* star at the end. There are no streak multipliers.
- **Counting plays:** the save keeps `daily: { day, normalRuns: { 'worldId/levelId': n } }`, using the device's local date. A play is counted when it pays its first answer bone, in the same save, so quitting part-way uses one up, leaving before answering doesn't, and a refresh can't pay twice. A new day starts the counts again; if the clock goes backwards, the stored day and counts are kept.
- **Meadow Words:** its four worlds are in `worlds/y2-english-*.js`.
- **Meadow Maths:** `worlds/y2-maths-kit.js` is the question screen the maths worlds share: the number pad, the pictures (including the burrow frame), the number line and Bonnie's help ladder (a clue, then the step card, then glowing buttons). The worlds themselves are in `worlds/y2-maths-*.js`. Only the step card and the glowing buttons count as help for stars; a clue does not. Two helped questions in a row quietly switch to easier numbers until two clean ones in a row.
- **Clubhouse:** reads and writes only `meadow-save-v1` (name, Clubhouse sound), and shows each game's new stars this week and the walk streak. It loads every world file so it can count them, so a new world file is added there too.
- **Bonnie's dress-up:** the Bone Shop's first tab has three slots, so Bonnie can wear a hat, something on her face and something round her neck at once (`hat`, `face`, `neck` in the save). Items are listed in `HATS` in the engine, each with its `slot`, and drawn in `hatSVG`, `faceSVG` and `neckSVG`.
- **The old beta folder** has gone. Its old offline copy is cleared by the live `sw.js`.
- **Checking a world's questions:** open `tests/number-bonds-test.html`. It makes every kind of Number Bonds Burrow question thousands of times, in normal and easy mode, and checks that the sums are right, that Bonnie's step card ends on the answer, and that easy mode stays easy. It only makes questions, so it never touches the save. Run it after changing the world. `tests/captains-cove-test.html` does the same for Captain's Cove: every claim's truth, every chest, every test that busts a claim, exactly one wrong step in the Captain's working, proofs that add up and don't give the answer away, and every right odd-one-out answer and reason. `tests/money-test.html` and `tests/time-test.html` do the same for Harbour Market and the Clock Tower: every price, total and change, every coin plan, every clock reading in words, and that each step card ends on the answer.
- **Checking the "This week" panel:** open `tests/week-test.html`. It checks:
  - level starts are saved with the date and how, old saves load fine, and broken entries are dropped
  - walks never count as opening a level, and starts older than 90 days are cleared
  - every number in the panel, across a week boundary and with a clock moved back

  It uses its own test save and deletes it at the end.
- **Checking Teach Bonnie:** open `tests/teach-test.html`. It makes about 2,000 Teach Bonnie questions from every maths level and checks:
  - Bonnie's wrong answers are never right, and she's right about 1 time in 3
  - only single-number questions are used, and never Captain's Cove
  - about half of levels get one, never as the first question
  - one per walk from the second walk, none on the first walk, none with the setting off
  - the taps (right, oops, the pad, the kind lines), and that a wrong check counts as a mistake in a level

  It uses its own test save and deletes it at the end.
- **Checking Bonnie's Walk:** open `tests/walk-test.html`. It plans hundreds of walks with the real worlds and checks:
  - every mix's order
  - that maths only comes from the allowed levels, with easy numbers and quick taps
  - that wrong answers never move a walk on
  - the bones (2 normal walks a day, then extra walks)
  - the streak (including a missed day and a clock moved back)

  It also lists which maths levels came up. It uses its own test save and deletes it at the end. (It switches the surprise dig off, so every walk is 5 screens.)
- **Checking the surprise dig:** open `tests/dig-test.html`. It makes 600 dig questions and checks:
  - 3 different mounds with the answer among them, no numbers below 0, and rhymes that rhyme (and wrong ones that don't)
  - no dig on the very first walk, and exactly one, between two stops, on later walks
  - that the dig never uses up a stop
  - the mounds: a wrong one, the 3 help steps, the right one and its bone
  - the winding trail and the icons on the stones
  - that every dig line is on the voice list

  It uses its own test save and deletes it at the end.
- **Checking warm-ups and "this week":** open `tests/confidence-test.html`. It plays a pretend level with a pretend clock and checks that warm-ups come first, use easy numbers, pay bones and never change the stars, that new stars are logged and counted from Monday to Sunday (including a clock moved back), and the New! badges. It uses its own test save and deletes it at the end.
- **Checking the bone rules:** open `tests/bones-test.html`. It plays a pretend level many times with a pretend clock and checks the bones (5 plays in a day = 38, a new day, quitting, refreshing, a clock moved back, asking Bonnie, new stars, old saves). It uses its own test save and deletes it at the end. Run it after changing the bone rules.
- **Try it:** `tests/core-test.html` has a small practice world. It uses its own practice save (`meadow-save-test`), so it changes nothing. Its "Test tools" box shows what would be copied from this device's saves.
- **Going back to the old games:** the old pages are in git history (the commit before "Stage 7"). Putting them back needs no save changes, because the old saves were never touched; only progress made in the new games would be missing.

A world is one file that calls `Meadow.registerWorld({...})` with a stable `id`, a `subject`, a `year`, and `levels`. Each level has a stable `id` and either a list of `items` or a `make()` function. A `play(question, ctx)` function draws a question and calls `Meadow.correct(el)` or `Meadow.wrong(msg)`. Progress is stored as `worldId/levelId`, so worlds and levels can be reordered or added without breaking saves.

A file can also add levels to a world another file made, with `Meadow.addLevels(worldId, levels)` (Maths files use `MeadowMaths.addLevels`). `worlds/y2-maths-sharing-fractions.js` does this for the Sharing Pond. To add a file like this: put a `<script>` line for it after the world's own file in `meadow-maths.html` and `index.html`, and add it to `CORE_ASSETS` in `sw.js` (and bump `CACHE_VERSION`).

## Bonnie's recorded voice (Clubhouse, Meadow Words and Meadow Maths)

The Clubhouse and both games can play a recorded ElevenLabs voice for Bonnie instead of the device's built-in voice. Bonnie is currently voiced by **Shelley** (voice ID `4CrZuIW9am7gYAxgo2Af`). Both pages share the player in `bonnie-voice.js`. The clips are made once on a computer and uploaded with the games, so the iPad never needs the ElevenLabs key, and they work offline.

**Making the clips** (needs [Node.js](https://nodejs.org) 20 or newer):

1. Connect ElevenLabs once. This signs you in and saves an API key in `.env.local`, which `.gitignore` keeps off GitHub:

   ```bash
   npx -y @elevenlabs/cli@latest onboard init
   ```

2. Install the ElevenLabs SDK (once): `npm install`
3. See the voices on your account, and copy the ID of the one you want for Bonnie:

   ```bash
   npm run voice -- --list-voices
   ```

4. Check the size first. This uses no credits:

   ```bash
   npm run voice:check
   ```

   The full set is about 35,000 characters. With the default `eleven_v4` model that used about 14,000 credits (November 2026), because ElevenLabs charges fewer credits than characters for it. Re-runs after small edits cost only the new lines.
5. Make 20 clips, then listen to them in `audio/clips/`:

   ```bash
   npm run voice -- --voice VOICE_ID --limit 20
   ```

   Run the same command without `--limit 20` to finish. If it stops part way, run it again and it carries on.
6. Upload the new `audio` folder with GitHub Desktop (or **Add file → Upload files**).

**How it works:** each line is cut into short pieces (sentences, the "…" pauses in sounding out, and the player's name), and each piece has its own clip. When every piece of a line has a clip, Bonnie uses them; otherwise she says that line with the device voice. So:

- The player's name needs its own clip. `tools/names.txt` lists the names to record: about 100 popular names for children born 2019–20, plus Harvey, Rex, Samantha and Anthony. Add a name on its own line and run the script again; each name costs only a few credits. Lines with a name that isn't recorded use the device voice.
- Names marked with `*` in `tools/names.txt` (Harvey, Rex, Samantha, Anthony, Alaya and Rory) have every sentence containing their name recorded in one go, so there's no join around the name. That's about 52 sentences, or roughly 1,500 characters, per name. Other names are joined in, with the quiet ends of each clip trimmed so the joins are short.
- Prizes a grown-up adds or renames can't be recorded in advance. For those, Bonnie says "Hooray! Go and tell your grown-up what you unlocked!" in the recorded voice, and the prize name is shown on screen.
- After editing the words in the game, run the script again. It only makes the new lines and removes clips that are no longer used. Changing the voice ID or model remakes everything.
- **Meadow Maths** questions are full of numbers that change. Its greetings, its well-done lines, each world's fixed lines (`lines`, see `VOICE_LINES` in `worlds/y2-maths-number-bonds.js`) and every clue and step-card sentence with no number in it are recorded. The kit finds those by making lots of questions for every level (`helpLines` in `worlds/y2-maths-kit.js`, with a fixed run of "random" numbers so the list is the same every time). A line with a number in it ("What goes with 4 to make 6?", "Is it 99?! Oops, silly me.") still uses the device voice: there are thousands of versions, so recording them all isn't worth it. The same goes for **Read questions aloud** in Grown-ups, which reads each maths question with its numbers.
- **The very first line on a page** (for example "Walkies!" when Bonnie's Walk opens) waits up to 2.5 seconds for the clip list to load, so it's in Bonnie's voice too, not the device voice.
- **Captain Croak** (Captain's Cove) has his own voice, ID `PPzYpIqttlTYA83688JI`. His lines are the world's `HOST.lines`. Record them with `npm run voice -- --captain-voice PPzYpIqttlTYA83688JI` (add `--voice 4CrZuIW9am7gYAxgo2Af` to do Bonnie's new lines in the same run). His clips go in `audio/captain/`, listed in `audio/captain.json`, so they never mix with Bonnie's. Until they're recorded he uses the device voice, pitched lower.
- `npm run voice -- --dry-run` lists every new line it would record and how many characters that costs, without the key and without making anything.
- The reading speed setting only changes the device voice.
- Some letter sounds came out as letter names ("lll" was read as "L, L, L"), so the script sends ElevenLabs a different spelling for those (`SAY_AS` in `tools/make-voice.mjs`). The device voice still uses the game's own spelling.
- Letter sounds such as "buh" and "sss" are hard for any computer voice. To use your own recording, replace that clip's file in `audio/clips/` (keep the name). `audio/manifest.json` lists the words in each clip under `texts`. The script won't overwrite it unless the voice changes.
- Never put the API key in the games or commit it. The script only reads it from `.env.local` (through `npm run voice`) or the environment.

The grown-ups page shows whether the recorded voice is on and whether the name has a clip. When online, Meadow Words saves all the clips on the device in the background (about 1,300 small files, about 30 MB), so the voice also works offline.

## Hosting with GitHub Pages

1. Make sure the Clubhouse page in the repository is called `index.html`, with `meadow-maths.html` and `meadow-words.html` next to it.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then **Save**.
4. After a minute the Clubhouse is live at `https://<your-username>.github.io/<repository-name>/`, or at the custom domain in `CNAME`.

## Updating the game

When you add a new page or rename a file, also add it to `CORE_ASSETS` in `sw.js` and change `CACHE_VERSION` (for example to `meadow-club-v3`), so the offline copy picks it up. If you change the Google Fonts `<link>` on any page, update `FONT_CSS` in `sw.js` to match. Simply editing an existing game file needs no change to `sw.js`.


Each page is a single file, so updating a game means replacing that file (`meadow-maths.html`, `meadow-words.html` or the Clubhouse's `index.html`).

**On github.com (easiest):**

1. Open the repository and click **Add file → Upload files**.
2. Drag in the new file. It replaces the old one with the same name.
3. Add a short note such as "Add Froggy Jumps" and click **Commit changes**.

GitHub Pages updates itself within a minute or two. On the iPad, pull down to refresh.

**From a computer with Git:**

```bash
git add index.html meadow-maths.html meadow-words.html README.md
git commit -m "Describe the change"
git push
```

## Technical notes

- Each page is a single HTML file with plain JavaScript. There is nothing to install or build.
- The only outside requests are the two Google Fonts (Fredoka and Nunito). The game still works without them, using fallback fonts.
- Bonnie's voice uses the device's built-in speech, or recorded clips (see above). The game picks the most natural British English voice available, preferring enhanced or premium ones. On an iPad you can download a better voice in **Settings → Accessibility → Spoken Content → Voices → English → (UK voices)**. If speech isn't available, Bonnie plays a short chime instead.

## The App Store build (`app-store` branch)

This branch is the version for the App Store. The live site on `main` stays as it is.

- **No family recordings.** `audio/whole/` is gone, and no names are recorded whole (`tools/names.txt` has no `*`). Every name is joined in.
- **Fonts are bundled** in `fonts/` (Fredoka, Nunito, Andika, all SIL Open Font License), so nothing loads from Google. Run `sh tools/get-fonts.sh` once to download the font files.
- **Inside the app** (Capacitor), `window.MEADOW_IN_APP` is true: no service worker, no "Add to Home Screen" banner, and Bonnie's clips aren't downloaded again, because they're already in the app.
- **Saves are kept safe** by `js/app-storage.js`, which copies every Meadow save into the app's own storage and puts it back if iOS ever clears the web view.
- **Making the app:** see `docs/APP_SETUP.md`. In short: `npm install`, `npx cap add ios` once, then `npm run app:sync` and `npm run app:open`.
