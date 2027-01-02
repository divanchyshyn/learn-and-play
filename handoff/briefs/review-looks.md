# Piece 14a: look at everything and play it (`claude/learning-review-looks`)

**Start from commit `faeef9c1018f852240af70b8db6aefefc5ca6c7c`** (it is in the same repository on this machine): `git checkout -B claude/learning-review-looks faeef9c1018f852240af70b8db6aefefc5ca6c7c`, then `npm ci`. It is `main` with
the last branches put together, which are being merged while you begin. Merge `origin/main` into yours before you open the pull request, and again if it has moved.

The site has eleven games, a shift that leads through three of them, a base with weather, a workshop, trips with vehicles and an overview for adults. Ten builders made it side by side. You are the first who sees all of it as one thing.
You find what is not good, and **fix it yourself**, smallest good change first. In `common.md` the line about touching only your own files does not hold for you. What is not yours: how fast things open, pay, prices, fuel, `simulate.ts`, `src/maths/`,
`src/progress/`, `src/test/` and the five shared tests (another builder changes them now), and the rules of the games unless a task is wrong. Somebody else reads the code for faults at the same time: you look and play.

## Look and play
Real 3D, in 375 × 812 (touch, `deviceScaleFactor` as a phone), 812 × 375, 1024 × 768 and 1280 × 800, in Norwegian, and every page once in English:
1. **The first minutes of a new player**: open the site, the base, take the first job, play three jobs to the end of the shift, see what comes after, choose freely, go to the workshop, buy, take a trip, come back. Then the same with an old save (take
   the one in `src/progress/store.test.ts`). Is it always clear within two seconds what to press? Is anything said twice, or in words that are hard to read aloud?
2. **Every game**: the start of a task, one miss with the help, the second miss while the game shows it, and a right answer, for **every skill and kind of task** it has (edit the save so that they come, or open the rules with a seed). In a shift and in free play.
   Is the question clear? Does the help help, without giving the last step? Does the picture say the same as the words? Is the right answer really the only kind that is accepted?
3. **The same in all games**: where the question stands, the buttons, the words for a miss, the sounds, the colours of right and wrong, how the help looks, how it goes on. A player who knows one game should know them all.
4. Closed places and their weather, each of them. The overview for adults with a few weeks in it, in all sizes, also printed if it can be.
5. By keyboard only, once through a shift, and the names that a screen reader gets in each game. Reduced motion. Without 3D (`--disable-3d-apis`).

Judge the pictures hard: realistic materials, light and proportions, nothing childish; nothing overlapping, cut off, tiny or hidden by a thumb; nothing empty. Touch targets at least 44 px.

## Known already
- The base on a phone: when the two open places are far apart (Hvelvet and Signalmasten), a sign is cut off at the left edge in the first view. The camera should hold both open places.
- The base on a phone has 135 draw calls with all vehicles afloat, and the guide is about 90. Katapulten has 105 to 112. Fix it where it costs nothing in looks (things that stand still and share a material in one mesh), and measure.
- `<TaskPanel>` on a phone on its side is squeezed while the help shows. There the recorder in Ekkoloddet is out of view while choosing.
- Fergeklokka on a small phone with the help: the clock is small and its minute numbers hard to read.
- Platene: the last change of the framing of `mirror` and `make` was not looked at. Squares in the largest holes are 36 px on a phone on its side.
- Signalmasten: the 14 sorts of `repeat` were not looked at in 3D.
- Slanger og stiger: the lamps of a shift are full before the match ends, because a match is 5 to 7 turns and a job 4 tasks. Look at what that is like. Play a match for two players by hand too.
- The slider of the number line tells a screen reader its number, which is the answer in some tasks.
- In the trial build (`npm run build:demo`) the header is squeezed by its test buttons at 375 px: `+50` lies over the name of the game in a shift. And the example game "Røret" stands beside the real jobs there. It should not be in the way of trying the real thing.
- `e2e/3d.spec.ts` presses the boat at a fixed height in the picture, which breaks when something above it grows.
- The overview says "Kommer … og 33 til": long.
- Pushes and pull requests both run all checks in CI, so each runs twice. Make it once, and keep the job names and what the rules on `main` need.

Write a short list in the pull request of what you found, what you fixed, and what is left and why. Take pictures before and after in the scratch folder.
