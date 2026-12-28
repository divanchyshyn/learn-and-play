# How the app is built, and how to build a game

One React app. Every address loads the same page; a game is loaded only when it
is opened. Nothing is sent anywhere: progress is saved in the browser.

| Folder | What it has |
| --- | --- |
| `src/app/` | The frame around every page, addresses, errors, loading |
| `src/games/` | One folder per game, and the contract in `contract.ts` |
| `src/maths/` | Skills, problems, the memory of what sticks, hints. Pure functions |
| `src/progress/` | The saved progress: kroner, vehicles, memory, levels |
| `src/ui/` | Buttons, keypad, number line, blocks, sound, reading aloud |
| `src/three/` | The 3D scene: canvas, light, materials, camera, signs |
| `src/dev/` | `/dev/` and the example game. Never part of the site |

Import from a folder's `index.ts`, not from the files behind it. For the
contract, import from `src/games/contract.ts`.

## A new game in five steps

`src/dev/example/` is a small complete game. Copy it to `src/games/<slug>/` and
change it. The folder name is the address: `/games/<slug>/`.

| File | What it is |
| --- | --- |
| `game.ts` | What the game is called and which skills it uses |
| `rules.ts` | Every rule and the making of levels, as pure functions |
| `Play.tsx` | The screen: its state, the controls, the words |
| `Scene.tsx` | What is seen, drawn from props |
| `rules.test.ts`, `Play.test.tsx` | Tests |

Do not name the component `Game.tsx`: Windows cannot tell it from `game.ts`.

1. **Describe it** in `game.ts`. Nothing else has to be edited: the game appears
   at the base by itself.

   ```ts
   export default defineGame({
     title: 'Katapulten',
     goal: 'Treff containeren.',
     order: 10,
     skills: ['table2', 'table5', 'table10'],
     levels: 12,
     load: () => import('./Play'),
   });
   ```

2. **Write the rules** in `rules.ts`, with tests, before anything is drawn.
3. **Write the screen** in `Play.tsx`. Its default export is a component that
   gets `GameProps`.
4. **Draw the scene** in `Scene.tsx`.
5. **Play it** at 375 × 812, 1024 × 768 and 1280 × 800, by touch and keyboard.

## What a game gets: `GameProps`

A game never touches the saved progress itself. It gets these props:

| Prop | What it does |
| --- | --- |
| `level` | The level to play, from 1. It is saved |
| `chooseProblems(count, skills?)` | Problems that suit the player now, for the game's skills or some of them |
| `solveTask(solved)` | Call it once when a task is solved. It pays, and the memory learns |
| `finishLevel()` | Opens the next level. `level` changes at once |
| `newSeed()` | A new seed for `createRng`, for levels you make yourself |
| `leave()` | Goes back to the base. The frame has a button for it too |

`?seed=anything` in the address gives the same numbers on every visit, as long
as the saved progress is the same.

## Maths

A **problem** is one equation, `a (operation) b = c`, with one number missing:

```ts
{ operation: 'times', a: 7, b: 8, c: 56, missing: 'c', answer: 56, tolerance: 0, unit: null, skill: 'table8', fact: '7x8' }
```

There are two ways to get one:

- **`chooseProblems`** (a prop) when any problem fits the game. It mixes
  difficult, new and easy facts, only from skills that are open. If none of the
  skills you ask for is open, it uses the first of them in the learning order, so
  a game can always be played.
- **`problemOf('plus', 47, 8)`** when the game has chosen the numbers, such as one
  step on a grid. It finds the right skill and fact. A fourth argument says which
  number is missing: `'a'`, `'b'` or `'c'`. Plus and minus work from 0 to 1000,
  times and division inside the tables. Anything else throws, so test your level
  generator over many seeds.

`makeProblem(skill, rng)` gives any problem for one skill. It is handy in tests.

Working with a problem:

| Function | What it gives |
| --- | --- |
| `isRight(problem, given)` | Whether an answer counts. When estimating, close is right |
| `miss(problem, given)` | How far off it is. −8 is 8 too little: show that in the scene |
| `problemText(problem)` | `7 × 8 = ?` |
| `problemSpeech(problem)` | `Hva er sju ganger åtte?`, for `ReadAloud` |
| `norwegianNumber(48)` | `førtiåtte` |

Division is written with a colon, `56 : 7`, as in Norwegian schools.

**Chance.** `createRng(seed)` gives `next`, `int(min, max)`, `pick`, `shuffle` and
`chance`. `Math.random` is not allowed; the linter stops it. Pass the generator or
the seed into your rules, never make a seed inside them.

**Skills** are listed in `src/maths/skills.ts`, with what opens each of them. The
start is plus and minus within 20. A skill sticks only when some of its easy, some
of its middle and some of its hard facts stick, so list facts from easy to hard. The
memory counts solved problems, never time.

## Paying

```ts
solveTask([{ problem, firstTry }]);
```

- Call it when the task is solved, with **every** problem that was in it. A path
  over five tiles is five problems.
- `firstTry` is false if there was a mistake or a hint on that problem. It only
  decides what is practised next. The pay is the same.
- The pay per problem is in `src/progress/pay.ts`. A game has no prices of its own.
- Never take anything away, and never count time.
- It returns `{ kroner, opened }`. The frame already shows the kroner; play
  `coins` if you like.

## Shared parts: `src/ui`

See them all at `/dev/`.

| Part | For |
| --- | --- |
| `PlayArea` | Scene and controls: below each other on a phone, side by side on wider screens |
| `Button`, `IconButton` | `look="primary"` is the one next step. `buttonClass()` makes a link look the same |
| `Keypad` | A number from the player, by touch or keyboard. You keep `value` (a number or null). Show one at a time |
| `NumberLine` | With `onChange` the marker can be moved. `marks` and `labels` make a ruler with few marks |
| `PlaceBlocks`, `GroupRows` | Hundreds, tens and ones; equal rows for tables |
| `MathsHint` | The right one of the three above for a problem, without the answer |
| `Kroner` | An amount with a coin |
| `ReadAloud` | Put one next to every line of text |
| `Dialog` | Render it to open it |
| `play(name)` | `click`, `clank`, `solved`, `missed`, `coins`. Build your own with `tone` and `noise` |
| `useReducedMotion()` | True when things should cut instead of move |

Colours, sizes and the font are variables in `src/ui/tokens.css`. Use them in a
CSS Module; do not write a colour in a game. Everything that can be pressed is at
least `var(--touch)`, 48 px. Never use a text field for a number: a phone would
cover the game with its own keyboard.

## 3D: `src/three`

```tsx
<Stage label="En kran løfter en container" still fallback={<p>28 m</p>}>
  <FitCamera size={[10, 4, 3]} center={[0, 2, 0]} around={25} above={15} />
  <mesh castShadow receiveShadow>
    <boxGeometry args={[2, 1, 1]} />
    <Paint colour={paint.hullRed} />
  </mesh>
  <Sign text="28 m" height={0.6} position={[0, 3, 0]} />
</Stage>
```

- One unit is one metre, and y is up.
- `Stage` is the only canvas: it has sky, sun, shadows and tone mapping, lowers
  the sharpness when frames are slow, and frees everything when it is left. Do not
  make a `Canvas` of your own.
- `still` draws only when something changes. Use it when nothing moves by itself,
  to save the battery. In a `useFrame` animation inside a still scene, call
  `invalidate()` for each next frame.
- `label` says what is seen, for those who cannot see it. `fallback` is shown
  without WebGL. Keep the controls outside the scene, so that the game can be
  played without it. The tests in jsdom run that way too.
- `FitCamera` keeps a box of that size in the picture on every screen. Change its
  props to move the camera. `orbit` lets the player turn it.
- Materials: `Steel`, `Paint`, `Concrete`, `Rubber`. Colours: `paint`. Light is
  in `src/three/look.ts`.
- Text in the scene is a `Sign`. Do not use `Text`, `Environment` or loaders from
  `drei`: they download files. The linter stops the ones we know.
- Import `src/three` only from code that is loaded late: a game, or something
  behind `lazy(() => import(…))`. The first load must stay below 200 KB, and a
  browser test checks it.
- Name files with 3D code `…Scene.tsx`. Changing a camera or light in place is
  allowed only there and in `src/three`.
- For physics, `@react-three/rapier` is installed. Import it in your scene.

## Progress: `src/progress`

Games use only the props above. The base, the Workshop and the page for adults
use:

| | |
| --- | --- |
| `useProgress((p) => p.kroner)` | Reads, and follows changes. See `Progress` in `saved.ts` |
| `progress.buyPart({ vehicle, part, price })` | Pays and mounts. False when there is too little, or it is mounted already |
| `progress.launchVehicle(vehicle)` | Marks a vehicle as finished |
| `progress.switchSkills(skills, on)` | True, false, or null to let the unlock order decide |
| `progress.exportFile()`, `progress.importFile(text)` | For another device. A bad file changes nothing |

A new field with a default can be added to `Progress`, `newProgress` and `clean`
in `saved.ts`. If old saves no longer fit, raise `VERSION` and add a migration.
Progress that cannot be read is copied to `learnAndPlay:damaged`, never thrown away.
A save from a newer version of the app is left untouched, and the old version then
plays without saving.

## Tests a game needs

- `rules.test.ts`: your level generator over 1,000 seeds per level. Every level can
  be solved and stays in its number range. A mistake gives the right result.
- `Play.test.tsx`: one happy path with a mistake first. Give the props as plain
  functions, as the example does.
- `e2e/<slug>.spec.ts`: one path at the three screen sizes. Use `watch` and
  `expectGoodLayout` from `e2e/checks.ts`: no errors, no requests to other sites,
  nothing outside the screen, nothing too small to press. These tests run without
  3D, because drawing it without a graphics chip is slow.

Files that end in `.test.ts` run without a browser, and `.test.tsx` with a
pretended one.
