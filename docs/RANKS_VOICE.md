# Bonnie's rank lines (1.2)

Bonnie's new lines for ranks, in her usual voice (`4CrZuIW9am7gYAxgo2Af`, model `eleven_v4`, stability 0.5, similarity 0.75, the same settings as all her other clips). All 60 pieces were recorded on 4 December 2026 and are in `audio/clips/` (listed in `audio/manifest.json`), so `npm run voice:check` shows nothing new to make for ranks.

## The easy way

The voice tool records exactly what's missing, cuts the lines the way the game plays them, and makes the name-free versions too:

    npm run voice:check                                  (should say: new clips needed: 60, about 1,224 characters)
    npm run voice -- --voice 4CrZuIW9am7gYAxgo2Af

That's about 1,224 ElevenLabs credits, about 3% of a month's 40,000. Afterwards `npm run voice:check` should say 0 new clips. Then commit the new files in `audio/clips/` and `audio/manifest.json` in GitHub Desktop.

## What she says

**A new rank** (on the card at the end of a level or walk; `{N}` is the child's name):

| Rank | Line |
|---|---|
| Pup 2 | Woof! You're Pup two now, {N}! |
| Pup 3 | Woof woof! You're Pup three now, {N}! |
| Explorer 1 | Hooray, {N}! You're an Explorer now! |
| Explorer 2 | Brilliant, {N}! You're Explorer two now! |
| Explorer 3 | Super, {N}! You're Explorer three now! |
| Ranger 1 | Wow, {N}! You're a Ranger now! |
| Ranger 2 | Amazing, {N}! You're Ranger two now! |
| Ranger 3 | Fantastic, {N}! You're Ranger three now! |
| Legend 1 | WOW, {N}! You're a Legend now! My tail can't stop wagging! |
| Legend 2 | Legendary, {N}! You're Legend two now! |
| Legend 3 | The very top, {N}! You're Legend three! A true meadow Legend! |

**How far to the next rank** (tapping the badge on a map, and the journal's Ranks page). The number is joined from her number clips, which are already recorded: "You're Ranger two! 120 more bones to Ranger three." At the top: "You're Legend three, the very top rank! A true meadow Legend!"

## Every new clip (60 pieces, as the tool lists them)

- You're Pup two now,
- Woof woof!
- You're Pup three now,
- You're an Explorer now!
- You're Explorer two now!
- Super,
- You're Explorer three now!
- Wow,
- You're a Ranger now!
- Amazing,
- You're Ranger two now!
- Fantastic,
- You're Ranger three now!
- You're a Legend now!
- My tail can't stop wagging!
- Legendary,
- You're Legend two now!
- The very top,
- You're Legend three!
- A true meadow Legend!
- You're Legend three, the very top rank!
- You're Pup two now!
- You're Pup three now!
- Super!
- Fantastic!
- Legendary!
- The very top!
- You're Pup one!
- more bones to Pup two.
- more bone to Pup two.
- You're Pup two!
- more bones to Pup three.
- more bone to Pup three.
- You're Pup three!
- more bones to Explorer one.
- more bone to Explorer one.
- You're Explorer one!
- more bones to Explorer two.
- more bone to Explorer two.
- You're Explorer two!
- more bones to Explorer three.
- more bone to Explorer three.
- You're Explorer three!
- more bones to Ranger one.
- more bone to Ranger one.
- You're Ranger one!
- more bones to Ranger two.
- more bone to Ranger two.
- You're Ranger two!
- more bones to Ranger three.
- more bone to Ranger three.
- You're Ranger three!
- more bones to Legend one.
- more bone to Legend one.
- You're Legend one!
- more bones to Legend two.
- more bone to Legend two.
- You're Legend two!
- more bones to Legend three.
- more bone to Legend three.
