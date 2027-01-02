# Handoff: looking, playing and polishing

Branch `claude/learning-review-looks`. Remove this file in the last commit before the pull request is opened.

## Looked at, upright phone (375 × 812), asking, miss with help, game shows it, right answer
All eleven games except Slanger og stiger, one to eight sorts of task each, Norwegian. Good: nothing cut off after the fixes below.
The base: new and old save, all four sizes, every weather.

## Found and fixed
- Base: a sign of an open place was cut off when the two places were far apart; signs of Ekkoloddet and Signalmasten hidden by the clock.
- Base: 17 boxes that are only there to be pressed were drawn. Now they are not (about 135 draw calls before, measure it again).
- Fog: pale patches, and mountains, sea and sky in different colours.
- Fergeklokka: left edge of the clock cut off on a phone; units in small letters.
- Brua: the sign with the length cut off after a miss. Platene: the grid in "make" ran out of the picture.
- Ekkoloddet: clearer question for the buoys. A number and its unit never on two lines (`TaskPanel`).
- Katapulten: the slider told a screen reader the hidden number.
- Trial build: the test buttons lay over the name of a game; the example game stood beside real jobs (now `dist-demo/index.html#/games/example/`).
- `e2e/3d.spec.ts` finds the boat with the camera. CI ran everything twice for each push to a pull request.

## Found, not fixed
- The overview for adults says "… og 33 til": long (`src/grown-ups/overviewWords.ts`, `more`).
- Slanger og stiger: the lamps are full before the match is over. The match goes on and then the job is done. Look at whether that is clear.
- Katapulten has 105–112 draw calls.

## Still to look at, in this order
1. Phone on its side (812 × 375) with the help up: all games. Known: the panel is squeezed; the recorder in Ekkoloddet is out of view
   while choosing; squares in the largest holes of Platene are 36 px.
2. Slanger og stiger: one match alone, one for two. Fergeklokka at 375 × 667 with the help.
3. The first shift from nothing to the end, then workshop, buying, trip and back. The same with `src/test/saves/well-used.json`.
4. Closed places. The overview for adults with weeks in it, all sizes and printed.
5. Tablet and computer; English; keyboard only; reduced motion; without 3D.
6. Signalmasten: all 14 sorts of `repeat` in 3D.
7. Docs: `tall` in `src/base/spots.ts`, the camera of the base (`src/base/view.ts`), `haze.solid`, draw calls, `#/games/example/`.
8. Merge `origin/main`, open the pull request with what was found, fixed and left, wait for the checks. Never merge it.
