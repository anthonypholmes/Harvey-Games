# Meadow Clubhouse: update plan

**Written:** 13 November 2026, the day version 1.0 (build 4) went to Apple for review.
**Refreshed 4 December 2026,** the day 1.1 was live on the App Store: 1.1 is marked done, and 1.2 is now "more game-like" plus background music, because Money and Time already shipped in 1.1.
**Pace (changed 17 November 2026):** Anthony works on this from home, mainly 9 to 5 on weekdays. Dates are targets, not promises: leave some slack in every release rather than planning every week flat out. Recording Bonnie's lines and waiting for Apple's reviews are the usual reasons a date slips.
**Where the work happens:** the `app-store` branch (the app's home since 4 December 2026). `main` is only the website, now a landing page for the app: never merge app code into it. `docs/HANDOFF.md` is still the record of what has been built.

## The roadmap

| Release | Target | What's in it |
|---|---|---|
| **1.0 iPad** | Done | The first release (tag `v1.0-build4`) |
| **1.1 iPhone and the meadow** | **Done: live on the App Store, 4 December 2026** (tag `v1.1-build8`) | iPhone, the meadow redesign, Harbour Market (money) and the Clock Tower (time), the Meadow Words expansion, weekly reminders, Bonnie's first-time help and more (see below) |
| **1.2 Game time** | Submit in the week of 14 December 2026 if it's ready; otherwise early January 2027 | Ranks (Pup to Legend), boss levels, bigger streaks, and background music on the Clubhouse and the maps |
| **1.3 Spelling and Grammar** | February 2027 | Three new Year 2 worlds (Grammar Garden, Echo Hill and Shape Castle), Beat your time, the family leaderboard, a bigger Bone Shop, and the daily visitor with a collector's book. **Built by 2 January 2027; the voice is still to record** |
| **2.0 Year 3** | Spring 2027 (about April) | The first Year 3 maths and English worlds |

**Re-planned 4 December 2026.** Money and Time were planned for 1.2 but shipped in 1.1, so 1.2 is now the "more game-like" ideas from 18 November, with ranks first, plus music. Apple's review is slow over Christmas, so if 1.2 isn't ready to submit by about 18 December, aim for the first week of January rather than rushing it. 1.3 moves from late January to February to make room.

## 1.1 iPhone and the meadow: done (4 December 2026)

Live on the App Store on 4 December 2026, as build 8 of version 1.1. The exact code is tagged `v1.1-build8` (commit `cdb12db`). The full working notes for 1.1 (the phone checks, step by step, and every decision) are in this file as it was at that tag.

**What shipped:**
- **iPhone**, held upright, with the slim top bar, fixed number keys at the bottom on phones, and every level checked at iPhone SE, iPhone 17 and Pro Max size (`tools/phone-check.mjs`, `tools/level-check.mjs`, `tools/touch-check.mjs`).
- **The meadow redesign** (`docs/HANDOFF_REDESIGN.md`): the Clubhouse meadow, an illustrated route for Meadow Maths and for Meadow Words, stepping-stone level maps, the Bone Shop as Bonnie's dressing room, the explorer's journal with stamps, the new Bonnie's Walk, and one Grown-ups area (`grown-ups.html`).
- **Two new maths worlds:** Harbour Market (money, 7 stalls) and the Clock Tower (time, 7 levels). This was the old 1.2.
- **The Meadow Words expansion:** Phonics Forest, Sentence Meadow and Bonnie's Story Nook grew to 33 Words levels (85 levels in all), with 997 new recorded lines.
- **Bonnie's Treasure Chest:** surprise digs on the Walk find six treasures, kept in the journal.
- **Weekly reminders** (on the device only, on by default, changed in the grown-ups area), **Bonnie's first-time help**, **first impressions** (launch screen, no blank flash, dark and tinted icons, clearer prize editing), **Send feedback and Rate the app**, the **VoiceOver fixes**, and **a shop for every child** (Bonnie's Gear, new helmets and themes, less pink).

**Still to check, now 1.1 is live:**
- Try **Rate the app** in the grown-ups area now the App Store page exists.
- See a real **weekly reminder** arrive after 5 days without play.
- **Back up progress:** save through the share sheet, then restore from the file.
- Ask the families you know to play and leave a rating; their first week is the real family test.
- A quick 1.1.1 for a bug that can't wait is built from the `v1.1-build8` tag, not from whatever 1.2 work is on `app-store` by then.

**What slipped:** 1.1 was planned for late November and went live on 4 December. The redesign joined 1.1 on 22 November and added about a week and a half, as planned.

## 1.2 Game time (December 2026 or early January 2027)

For the children who love video games, without pushing anyone out. Nothing in 1.2 can be failed, nothing goes down, and nothing is bought. Build in this order; each is one or two sittings.

### 1. Ranks (first)

- **A rank that goes up with bones earned:** Pup, Explorer, Ranger, Legend, with steps between (for example Pup 1 to 3, Explorer 1 to 3 and so on), shown by the player's name on the Clubhouse, the maps and the journal. Gaming children care more about "I'm a Ranger 2" than about stars.
- **Counted from every bone ever earned, not the balance,** so spending bones in the shop never lowers a rank. A player who updates should get their rank straight away from what they've already earned (the balance plus bones spent in the shop and on prizes); check the save holds enough to work that out, and if it doesn't, start the count from the balance. Check the thresholds against real saves first, so that most children start as a Pup or Explorer, Legend takes months of steady play, and nobody jumps straight to the top.
- **Never goes down,** and it isn't touched by resetting stars.
- **When it changes:** a fanfare, a short card with Bonnie, and a recorded line ("You're an Explorer now!"), shown at the end of a level or walk, never in the middle of a question. Reduce Motion keeps the card still.
- VoiceOver reads the rank with the name. A rank badge drawn in the meadow style (no emoji), and a stamp in the journal for each new rank.
- A test page (`tests/ranks-test.html`): thresholds, old saves, spending, never going down, several players.

### 2. Boss levels

- **The last level of each world becomes a showdown.** Captain Croak, already the cheeky host of Captain's Cove, pops up as the meadow's rival to be beaten. Same questions as the level now, bigger moment.
- **A boss bar** that drops with each right answer. A wrong answer never fills it back up, so a boss can't be lost, only beaten more slowly. Bonnie's help works as usual.
- **Beating him:** Captain Croak admits defeat with a recorded line, a stamp in the journal, and extra bones (decide how many with the bones rules in the README, so it doesn't swamp a normal level).
- The level map marks the last stone as the boss stone. Locked boss levels in the free taster stay locked as now.
- Built once in the engine so every world, Maths and Words, gets it without changing each world's questions.

### 3. Bigger streaks

- **Already in the game:** the 🔥 counter in the top bar and the "3 in a row!", "5 in a row! Super streak!" and "10 in a row! Unstoppable!" banners.
- **New in 1.2:** a bigger burst of bones on 5 and 10 in a row, punchier streak sounds, and the 🔥 grows a little with the streak. Still calm near questions: the burst is short and Reduce Motion stills it.
- **Bigger streaks built 6 December 2026** (`RULES.streakBones` and `correct()` in `js/meadow-core.js`, checked by `tests/streaks-test.html`). Right answers in a row without Bonnie's help pay 2 extra bones at 5 in a row and 3 at 10, 15, 20 and so on, in normal plays and walks only (extra practice pays none, so an easy level can't be farmed). A perfect 10-question level pays 5 streak bones, less than its 10 answer bones, and well under Captain Croak's 10 for a first win. They show as "streak bonus" on the level-complete card and count towards ranks. The 3, 5 and 10-in-a-row sounds now step up (a thump, a longer run, then a sparkle and a big chord), and the top bar's 🔥 grows at 3, 5 and 10 and flickers from 10 (it stays still with Reduce Motion, and the chip never changes size). No new Bonnie lines. The older bones, boss, confidence and walk test pages switch streak bones off so they still check the 1.1 rules on their own.

### 4. Background music on the Clubhouse and the maps (added 4 December 2026)

Anthony's request: music on the Clubhouse and the scrollable map screens, **never on game screens**. He will make the tracks with ElevenLabs; the musical direction (mood, instruments, tempo, one track or several) is being written separately.

- **Where it plays:** the Clubhouse meadow, the Meadow Maths route, the Meadow Words route, and the stepping-stone level maps (decided by Anthony, 4 December 2026).
- **Where it's quiet:** every screen where a child is answering questions (every level and Bonnie's Walk), and the grown-ups area. **One exception (Anthony, 2 January 2027, for 1.3): Captain Croak's showdowns have their own track.** They stay on `.playback` so the voices are always heard, which means the showdown music ignores the silent switch; the Music switch turns it off. The Bone Shop and journal stay quiet too, unless Anthony wants them in.
- **Bonnie comes first:** the music dips well under her voice whenever she speaks and comes back after, and stays soft enough that sound effects still stand out.
- **Moving between screens:** the Clubhouse and each game are separate pages, so the music restarts on a page change. Give each place its own track (Clubhouse, Maths route, Words route) with a one-second fade in and out, so a change of page feels like a change of place rather than a cut. Between a route and its level maps (the same page) the track carries on. It fades out as a level starts and comes back on the way out.
- **Grown-ups setting:** a "Music" switch in Sound and voice, on by default, and the Clubhouse's own sound button turns it off too. Remembered per player, like the other sound settings.
- **The silent switch (decided 4 December 2026): music follows it,** as is usual on iOS for background music, while Bonnie keeps talking in levels because she's needed to play. Today the app sets `AVAudioSession` to `.playback` (`ios/App/App/AppDelegate.swift`), which ignores the switch. iOS gives an app one sound setting at a time, not one per sound, and an app can't read the switch directly, so: on the music screens (Clubhouse and maps) switch the session to `.ambient`, which follows the silent switch and lets a parent's own music keep playing; on question screens switch back to `.playback`, so Bonnie is always heard where it matters. This needs a small native piece (a few lines of Swift and a Capacitor call from each page). The catch: with the switch on, Bonnie's lines on the Clubhouse and maps are silent too. Those are welcomes and suggestions, not needed to play, so that's fine. Check on a real iPhone with the switch both ways.
- **Pauses** when the app goes to the background or the screen locks, and never starts until the first tap (iOS doesn't allow sound before one anyway).
- **Files:** seamless loops of about 60 to 90 seconds, compressed (AAC `.m4a`, about 1 to 2 MB each), in the app bundle so they work offline. Not on the website, which is only a landing page now.
- **Credits:** music made with ElevenLabs comes out of the same monthly credits as Bonnie's voice. Check what's left before generating, and leave room for the rank and boss lines.
- A test page with a pretend audio player: where it plays and stops, the dip under Bonnie, the switch, the fades.

### If there's time (otherwise 1.3)

- **Beat your time.** An optional timed run on times tables and number bonds, with a personal best to beat. Off unless chosen, so it never stresses a child who doesn't want it, and nothing can be failed.
- **Family leaderboard.** The players on this device (up to 4), ranked by bones this week. On the device only, so the Kids category rules and "Data Not Collected" stay true.

### Release steps for 1.2

- New Bonnie lines (ranks, bosses): `npm run voice:check` first, then record, with name-free versions as always.
- Every new screen fits a phone without scrolling, checked with `node tools/phone-check.mjs` and at iPad size.
- In Xcode: `MARKETING_VERSION` to 1.2 and the build number up by one.
- TestFlight on a real iPhone and iPad, with sound on and the silent switch on, ideally with Anthony's son.
- New What's New text, and screenshots if ranks or bosses should be in them. The App Privacy answers stay Data Not Collected (music is in the app; nothing is sent).
- Tag the submitted code (`v1.2-build…`) and mark 1.2 done here.
- **Don't hold 1.2 for the extras.** Once ranks and music are in and checked, it can go; boss levels or streaks that aren't finished move to 1.3.

### 1.3 Spelling and Grammar (February 2027)

Out well before SATs season in May, which the listing's keywords already aim at. Three worlds is more than a month's voice credits (see the voice budget below), so record across January and February. Anything from 1.2 that didn't make it (Beat your time, the family leaderboard) joins here.

**Re-planned 30 December 2026 (Anthony's choice).** Suffixes, contractions, joining words and sentence types already shipped in 1.1, inside Phonics Forest and Sentence Meadow, so the two new worlds fill the gaps and repeat nothing. Six levels each, on the Words map:

- **Grammar Garden (built 30 December 2026, voice still to record):** nouns, verbs, adjectives and noun phrases, adverbs, past and present tense, *is/are/was/were* with *-ing*.
- **Echo Hill (built 30 December 2026, voice still to record):** homophones (two levels), plurals with -s, -es and -ies, compound words and *un-*, and the *treasure* sound with the exception words not taught yet.

**Everything goes in 1.3 (Anthony, 30 December 2026).** So these are in too, all built that day:

- **Shape Castle** (`worlds/y2-maths-shapes.js`), on the Maths map between the orchard and the market: flat shapes, sides and corners, mirror lines, solid shapes, faces and edges, and castle riddles. `tests/shapes-test.html` works every answer out again from the drawings. A square is never a wrong answer for "rectangle", nor a cube for "cuboid".
- **Beat your time** (`js/meadow-race.js`): 10 quick facts from a button on the Array Orchard and Number Bonds Burrow maps. The clock counts up, nothing can be lost, and the only thing to beat is their own best. 3 bones for the first finish of each run each day, 2 more for a new best. A grown-up can hide it for a player. With the free game, the first run of each is open. `tests/race-test.html`.
- **Family leaderboard**: in the Clubhouse menu under the player's name, once two players have names. Bones earned since Monday (`s.boneDays`), on this device only. It counts from the first day of 1.3, so the first week can start low.
- **Bone Shop**: a Toys tab (7 toys that sit beside Bonnie), 9 new things to wear, 3 coats and 3 themes.
- **The daily visitor and the collector's book** (added 2 January 2027, `js/meadow-visitors.js` and the drawings in `js/visitor-art.js`): a reason to come back tomorrow. Someone is hiding in the bush on the Clubhouse meadow, only their shadow showing. Finishing any level or a walk brings them out: their card for the book, a piece of a treasure map (five open it: 15 bones), then tomorrow's shadow and a clue. 20 visitors, every fifth one rare; then they come again with golden cards. A visitor waits until they have been met, so a missed day loses nothing. In the free game too, because the walk is free. **Daily reminder:** off until a grown-up turns it on and picks a time; 7 days at most without playing, and the weekly one waits until after those. `tests/visitors-test.html`.
  - **To add a creature** (a child's own drawing, say): one entry in `LIST` in `js/visitor-art.js`. Anyone not met yet comes next, wherever the player has got to.
- **Bonnie's Big Quiz** (added 2 January 2027, `js/meadow-quiz.js`), from a sign on the Maths map and the Words map: ten mixed questions, no clock, no hints. Nothing says right or wrong until the end, "Not sure" leaves one for later, then they look at the missed ones together with all of Bonnie's help. Only levels they have finished are asked (the first level of each world too, until three are finished); Captain's Cove is left out. 1 bone for each one known and 5 for finishing; after two a day in one game, 3. It doesn't change stars. Grown-ups, Maths or Words: the last score by topic, past quizzes, and which level to play next. Always call it a quiz, never a test. In the free game too. `tests/quiz-test.html`.
- **Voice for the quiz:** 29 more clips, about 660 characters, recorded after the rest.
- **Voice:** 972 new clips, about 31,300 characters, for everything in 1.3 (`npm run voice:check`). That fits one month's 40,000 credits. Until then the new lines use the device's voice.
- Use the story characters (`CHARACTERS`) in every sentence, never the player's name.
- Change the promotional text for SATs season (no review needed).

### 2.0 Year 3 (spring 2027, about April)

Ready well before the summer holidays and September, when families look for something new.

- The engine already handles more than one school year (the "School years" setting in the grown-ups area appears when a second year has worlds), so this is content work, not a rebuild.
- **First maths worlds:** place value to 1,000, column addition and subtraction, the 3, 4 and 8 times tables, fractions.
- **First English worlds:** Year 3 and 4 spelling words, prefixes, speech marks.
- Decide the pricing first (see the decisions below).

## Behind the scenes (by the end of January 2027)

- **Cloud builds.** Xcode 27 runs only on Apple silicon, and Apple is expected to require it from around spring 2027. Set up GitHub Actions or Codemagic and send one test build through it before it is needed.
- (Settled 4 December 2026) **One codebase.** No merge needed now: the games left the website, `main` is just the landing page, and `app-store` is the only home of the game.
- **Voice budget.** ElevenLabs gives 40,000 credits a month, and from 1.2 the music comes out of the same credits. Plan on one or two new worlds a month, and run `npm run voice:check` before recording. At the faster pace this is the real limit, not time: if a month needs more, move up an ElevenLabs plan for that month rather than slowing down.

## Later, not yet given a release

From the check against Apple's Human Interface Guidelines. None of these blocks anything.

- **Keyboard and trackpad.** Some families use an iPad with a keyboard case. Typing a number and pressing Return partly works in maths already; hover highlights, and the same in Words, would finish it.
- **Larger Text.** Text that follows the iPad's setting. It touches every layout, so it is a version of its own, and it is what the Larger Text accessibility label needs.
- **Other sound.** Opening the app stops a parent's music or podcast. That was a choice, so Bonnie is never muted. Leave it unless a parent complains. (Background music arrives in 1.2: see the silent switch note there.)
- **Dark mode.** The shop themes already give variety. Not worth the time yet.
- **Build Bonnie's den (added 18 November 2026).** Spend bones on pieces to build and decorate a den, fort or treehouse: walls, a lookout tower, a flag, a zip line. Building something of their own is what Minecraft fans love, and it gives bones a use that never runs out. Our own drawings, never blocks or anything that looks like Minecraft. Big enough to be a release of its own (perhaps between 1.3 and 2.0).
- **More cards for the collector's book.** The book itself is in 1.3 (the daily visitor). Captain Croak, the walk's animals and the story characters could have cards too.

## Decisions for Anthony

1. **The website gives away the full game.** holmeshouse.co.uk has all 58 levels unlocked, and it is the marketing address in the listing. Choices: lock it to the same taster as the app, move the family's copy to a private address, or leave it as it is.
   - **Decided (13 November 2026)** and **done:** holmeshouse.co.uk is now a landing page for the app, on `main`. The games are no longer on the website.
2. **Year 3 pricing.** Either part of the same £3.99 unlock (generous, and good for reviews) or a second purchase. Decide by February 2027, before the Year 3 work starts.
3. (Decided 15 November 2026) iPhone is the first update, 1.1, before the new worlds. (Decided 16 November 2026) The old 1.0.1 is folded into it. Done: 1.1 is live.
4. (Decided 4 December 2026) **Music and the silent switch:** music follows the silent switch; Bonnie still talks in levels with it on.
5. (Decided 4 December 2026) **Music on the level maps:** yes, it carries on over the stepping-stone maps and stops on question screens.

## Keeping this plan honest

- After each release, mark it done here with the date and write down what slipped.
- If a release is more than a month late, drop something from it. Don't push every later date back.
