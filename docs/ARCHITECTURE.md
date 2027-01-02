# How the app is built, and how to build a game

One React app. Every address loads the same page; a game is loaded only when it
is opened. Nothing is sent anywhere: progress is saved in the browser.

| Folder | What it has |
| --- | --- |
| `src/app/` | The frame around every page, addresses, errors, loading |
| `src/base/` | Basen: the harbour with a place for every game |
| `src/shift/` | Et skift: the jobs, which places are open and why, the weather, the pay. See below |
| `src/workshop/` | Verkstedet: prices, paying, mounting, the launch and new paint |
| `src/driving/` | Out with a finished vehicle: movement, the fjord, fuel, places to find |
| `src/vehicles/` | One folder per vehicle, and the contract in `contract.ts` |
| `src/grown-ups/` | For voksne: what was done, how it goes, what to talk about, topics, saving to a file |
| `src/games/` | One folder per game, and the contract in `contract.ts` |
| `src/language/` | The two languages, and the hooks that give the words |
| `src/maths/` | Skills, problems, the memory of what sticks. Pure functions |
| `src/teach/` | The pictures that help, for every kind of problem |
| `src/progress/` | The saved progress: kroner, vehicles, memory, levels |
| `src/ui/` | Buttons, keypad, number line, sound, reading aloud |
| `src/three/` | The 3D scene: canvas, light, materials, camera, signs, and the harbour with its pieces |
| `src/dev/` | `/dev/` and the example game. Never part of the site |

Import from a folder's `index.ts`, not from the files behind it. For the
contract, import from `src/games/contract.ts`.

## How to add a game

A game brings everything itself, so that several can be built at the same time. `src/dev/example/` is a small complete
game to copy, but for `place.ts` and `simulate.ts`. The folder name is the address: `src/games/sonar/` is at `/games/sonar/`.

| File in `src/games/<slug>/` | What it is |
| --- | --- |
| `game.ts` | What the game is called and which skills it uses. It is found by itself, and **its skills are part of the app from then on** |
| `rules.ts` | Every rule and the making of levels, as pure functions |
| `words.ts` | Everything it says, in both languages |
| `Play.tsx` | The screen: its state and the controls. Its default export gets `GameProps` |
| `Scene.tsx` | What is seen, drawn from props |
| `place.ts` | What stands in the harbour. See below |
| `simulate.ts` | How it is played, for the simulated players. See "Simulated players" |
| `rules.test.ts`, `Play.test.tsx` | Tests. The second plays it through in both languages, and checks that it does nothing more when `nextTask` gives `false`. `openGame` in `src/test/host.tsx` gives it all its props |

And `e2e/<slug>.spec.ts`. Do not name the component `Game.tsx`: Windows cannot tell it from `game.ts`.

```ts
export default defineGame({
  title: { nb: 'Katapulten', en: 'Catapult' },
  goal: { nb: 'Treff containerne.', en: 'Hit the containers.' },
  order: 10,
  skills: ['table2', 'table5', 'table10'],
  levels: 12,
  load: () => import('./Play'),
});
```

Write the rules with their tests before anything is drawn, then the screen, then the scene. Then play it at 375 × 812,
1024 × 768 and 1280 × 800, by touch and keyboard.

**Nothing else has to be edited.** Skills, topics and their words, pay and a place at the base are ready for the games that are
planned. What else you may change is the facts of your own skills, in `src/maths/topics/<topic>.ts`. Each topic has a file of its own.

**These tests find the game by themselves:**

| Test | What it asks of the game |
| --- | --- |
| `src/test/players.test.ts` | One who only clicks earns at most a third of what a thinker does, opens nothing and weakens nothing. A blind first try is right at most 1 time in 6, at every level. The whole ladder still moves |
| `src/games/pay.test.ts` | A minute pays about the same as in the other games |
| `src/games/growth.test.ts` | Every skill is learned in the end, and one who knows everything gets few sums to 20 |
| `src/workshop/economy.test.ts`, `src/driving/rules.test.ts` | Parts and fuel are still as much work as before |
| `src/language/everything.test.ts`, `e2e/language.spec.ts` | Both languages, and no Norwegian word on an English page |
| `e2e/layout.spec.ts` | The question and every control are seen on small screens |

If the game asks something before it begins, say what to press in `e2e/games.ts`.

### Its place at the base

The base shows every game twice: as a link, and as a place in the harbour with a sign. `src/base/places.tsx` says where
each place is and how much room it has. There is one for every game that is planned, and nothing is seen there until the game
exists. The numbers are in `src/base/spots.ts`, with `closedBy`: the weather that closes the place first. What stands there is the game's own:

```ts
import { definePlace, steel } from '../../base/place';

export default definePlace({ make: () => new Solid().add(box(2, 1, 2), steel).build() });
```

`make` gives one piece, measured from the spot. `sign` and `press` move the sign and the box that can be pressed. A game without
a spot or without a `place.ts` gets a site office. `place.ts` is loaded with the base, so import only `src/base/place.ts` and
`src/three` in it. All places can be seen at `/dev/`.

## A shift: `src/shift`

A game knows nothing about shifts, and a new one is part of them by itself. Its strand is that of its first skill. Two games that are
nearly the same exercise get the same `alike` in `game.ts`, and then only one of them is offered in a shift.

- `rules.ts` is pure: `startShift`, `countTask`, `endJob`, `refresh`, and the whole state, `Shifts`, which is kept in the saved
  progress. The seed is the date and the number of the shift, so nothing changes when the page is loaded again.
- `shift.ts` joins it to the progress. `GameHost` counts a task in `solveTask` and takes over in `nextTask`. Only the base ends a
  job (`comeHome`), so a player who leaves with the arrow after the last task loses nothing.
- `outside: true` in `registry.ts` is for the games in `src/dev`, which are always open.
- The browser tests begin with shifts turned off (`e2e/free.ts`), so that a test can open its game. `e2e/shift.spec.ts` has them on.

## What a game gets: `GameProps`

A game never touches the saved progress itself. It gets these props:

| Prop | What it does |
| --- | --- |
| `level` | The level to play, from 1. It is saved |
| `chooseProblems(count, skills?)` | Problems that suit the player now, for the game's skills that have equations or some of them |
| `choosePractice(count, skills?)` | The same for any skill, as `{ skill, fact }`. The game makes the task from the `fact` |
| `solveTask(solved)` | Call it once when a task has ended, with how it went. It pays, and the memory learns |
| `finishLevel()` | Opens the next level. `level` changes at once |
| `nextTask()` | Call it when the player presses on to the next task, after `finishLevel` if that was the last one of a level. `false` means that the app takes over: then do nothing more. That happens when a job in a shift is done |
| `newSeed()` | A new seed for `createRng`, for levels you make yourself |
| `leave()` | Goes back to the base. The frame has a button for it too |

`?seed=anything` in the address gives the same numbers on every visit, as long
as the saved progress is the same.

## Two languages

`Language` is `'nb'` or `'en'`. A name in a definition, such as the title of a
game, a part or a skill, is a `Text`: `{ nb: 'Brua', en: 'Bridge' }`. All
other words are in a `words.ts` next to the code that shows them:

```ts
const nb = {
  task: (gap: number): string => `${gap} m i alt.`,
  next: 'Neste',
};
const en: typeof nb = {
  task: (gap) => `${gap} m in all.`,
  next: 'Next',
};
export const WORDS = { nb, en };
```

`typeof nb` makes a missing translation an error in `npm run typecheck`. In a
component, `const t = useWords(WORDS)` gives the words for now, and
`useLanguage()` the language itself, both from `src/language/useLanguage.ts`.

- Write whole sentences in each language. Do not put a sentence together from
  translated pieces: the order and the grammar differ.
- `spoken` turns signs and units into words for the voice, in each language.
- Pure functions get the language or the words as an argument. `src/language`
  itself has no React and no browser in it, so that rules can use it.
- The choice is `language` in the progress, null until somebody chooses. A file
  from another device does not change it.
- Tests run on a Norwegian device. The `Play.test.tsx` of every game plays it in
  English too, and `e2e/language.spec.ts` looks for Norwegian words on every page.

## Maths

What is practised is a `Practice`, `{ skill, fact }`: a skill, and one thing in it that is remembered by itself. A **problem**
is a `Practice` with one equation, `a (operation) b = c`, with one number missing:

```ts
{ operation: 'times', a: 7, b: 8, c: 56, missing: 'c', answer: 56, tolerance: 0, unit: null, skill: 'table8', fact: '7x8' }
```

There are two ways to get a problem:

- **`chooseProblems`** (a prop) when any problem fits the game. It chooses the
  skill first, among those that are open: mostly what does not stick yet, and of
  what sticks mostly the newest. Then it mixes difficult, new and easy facts in it.
  If none of the skills you ask for is open, it uses the first of them in the
  learning order, so a game can always be played. **`choosePractice`** chooses in the same way
  for skills without equations, such as directions on a map.
- **`problemOf('plus', 47, 8)`** when the game has chosen the numbers, such as one
  step on a grid. It finds the right skill and fact. A fourth argument says which
  number is missing: `'a'`, `'b'` or `'c'`. Plus and minus work from 0 to 1000,
  and times and division inside the tables. Doubles and halves work up to 100:
  `problemOf('double', 8, 2)` and `problemOf('halve', 16, 2)`. Anything else
  throws, so test your level generator over many seeds.

A game that adds problems of its own around the chosen one, such as the other tiles
of a yard, asks `isOpen(chooseProblems, 'minus100')` in `src/games/open.ts`, so that
those are at the player's level too. `src/games/growth.test.ts` checks that every
skill is practised somewhere, how soon each opens, and that one who knows everything
gets at most 15 % to 20 in every game. Run it when you add a game or a skill.

`makeProblem(skill, rng)` gives any problem for one skill. It is handy in tests.

Working with a problem:

| Function | What it gives |
| --- | --- |
| `isRight(problem, given)` | Whether an answer counts. When estimating, close is right |
| `miss(problem, given)` | How far off it is. −8 is 8 too little: show that in the scene |
| `problemText(problem)` | `7 × 8 = ?` |
| `problemSpeech(problem, language)` | `Hva er sju ganger åtte?` or `What is seven times eight?`, for `ReadAloud` |
| `norwegianNumber(48)`, `englishNumber(48)` | `førtiåtte`, `forty-eight` |

Division is written with a colon, `56 : 7`, as in Norwegian schools, in both languages.

**Chance.** `createRng(seed)` gives `next`, `int(min, max)`, `pick`, `shuffle` and
`chance`. `Math.random` is not allowed; the linter stops it. Pass the generator or
the seed into your rules, never make a seed inside them.

**Skills.** `src/maths/skills.ts` has those with equations, and `src/maths/topics/` the others, in one file for each topic. The
start is what has nothing in its `after`. A skill sticks only when some of its easy, some
of its middle and some of its hard facts stick, so list facts from easy to hard. Hard
facts count for the easier ones too, but not when as many of them are wrong. The
memory counts solved problems, never time. A skill that no installed game lists (`src/games/installed.ts`) is not
chosen, not shown to adults, and holds nothing back.

**What opens.** A skill opens when all in its `after` have passed (`isPassed`). That is when it sticks, or when it has points enough: one for each
task right alone, one less for a miss. `NEEDED_POINTS` says how many by the share of the latest 40 tasks that were right alone
(`lately`), from 2 to 5, and nothing opens below 45 %. `points` and `passed` are in `recent` in the save. A skill that has passed stays so.
When a task with several problems is missed, only the fact that sticks least is weakened and comes back.

**Strands and stages.** Every skill has a `strand` (`number`, `space`, `pattern`) and a `stage` from 1 to 4. `stagesOf` gives the
stage of a strand: the first where fewer than two in five of its skills have passed. A stage never falls back. An open skill can rest (`resting`), and is then not chosen:

- `early`: its stage is more than one above where another strand is. A strand that an adult turned off, or that has no games,
  holds nobody back.
- `tired`: fewer than 6 of the last 10 answers were right alone. It lasts for 30 tasks, and what is in its `after` is
  practised more meanwhile.

What an adult has turned on never rests. When everything a game can ask rests, it gets the easiest of it.

**What comes back.** What was not done alone comes back 3 to 6 tasks later, in whichever game can ask it. The ten times table,
division by 10 and 10 + n are not asked for any more when they stick.

## Two tries

Why is in `docs/LEARNING.md`. `src/dev/example/Play.tsx` is the whole of it in one file: copy that.

```tsx
const tries = useTries({ reading: 3, tell: (how) => solveTask([{ problem, how }]) });

// The player answers. The scene needs 0.8 s to show what it does.
tries.answer(isRight(problem, given), calm ? 0 : 0.8);

// The player goes on.
const next = () => tries.goOn(() => {
  const last = at + 1 === tasks.length;
  if (last) finishLevel();
  if (!nextTask()) return false;
  if (last) setTasks(deal());
  setAt(last ? 0 : at + 1);
  return true;
});

<TaskPanel tries={tries} question={…} missed={misses.short} solved={…} lesson={lessonOf(problem, language)} onNext={next}>
  <Keypad disabled={!tries.open} … />
</TaskPanel>
```

**`useTries`** (`src/games/tries.ts`) holds the course of one task after another. A game keeps no `missed` of its own.

| | |
| --- | --- |
| `reading` | Seconds it takes to read the task and answer. A **wrong** answer that is quicker is a click. Set it to what the quickest thoughtful player needs, not to what most need |
| `tries` | 2 unless the game says something else |
| `ready` | False while the question cannot be seen or answered yet. Time does not count then, nor while the page is hidden |
| `tell(how)` | Called exactly once for each task that got an answer, when its end is **seen**. Also when the player leaves after a miss, or while the scene still shows the last answer. Call `solveTask` only here |
| `phase` | `asking`, `helping` (a miss has been shown), `showing` (the game does it), `done` |
| `open` | The only thing that opens the controls |
| `answer(right, seconds)` | `seconds` is how long the scene takes to show it. Until then `busy` is true and nothing else changes. It plays the sounds `solved` and `missed` |
| `goOn(move)` | Runs `move` once, when the task is over. `move` sets up the next task and gives true. False means that the host took over |

- In `showing` the scene does the task right, step by step, in about `SHOW_SECONDS`. Without motion it is there at once.
  The player ends it, after 2 seconds at the earliest. It never ends by itself.
- A phase never changes before the scene has shown the answer, so the words never tell it first.

**`TaskPanel`** (`src/games/TaskPanel.tsx`) is everything beside the scene but the controls of the game: the question, what a
miss shows, the picture, the voice, and the button to go on. It keeps the focus where the next try is made, and tells a
screen reader about the miss and the help. `missed` is one of `MISSES` (`src/games/misses.ts`). Do not write lines of your own with
how far off it was.

**`useSteps(running, count, seconds)`** (`src/games/useSteps.ts`) counts the steps while the scene shows how it is done.

**`offer`** (`src/games/offer.ts`) makes what a player chooses among when several numbers make a sum: the right ones among
likely mistakes, never a 10, and so that neither luck nor the last digit finds them. It gives null when the numbers allow no such
choice. `nearestWay` and `staysOf` say which of the chosen ones were right and stay for the second try.

**`lesson`** is the picture, from `src/teach`:

| | |
| --- | --- |
| `lessonOf(problem, language)` | For any `Problem`, wherever its missing number is |
| `partsLesson(whole, known, rest, language)` | Several parts in one length. `known` are there already, `rest` is one way to fill what is left. If nothing is there, the help gives the first part |
| `balanceLesson(known, x, y, language)` | `known + ? = x + y` |
| `lineLesson(number, max, language)` | Where a number is on a line that shows only its two ends |
| `{ help: { picture, says }, show: { picture, says } }` | For what is not an equation. Draw on a `Plate`, which has room for `WIDE` × `HIGH`. `help` leaves the last step, and your test proves that neither its marks nor `says` hold the answer. Where the scene is a picture already, draw the marks there and let `picture` be its one line of words, as in `src/games/sonar/`, or null where nothing may take room from the scene, as in `src/games/plates/` |

Each picture is data (`src/teach/lesson.ts`), and `teach.test.ts` goes through every fact of every skill and proves that
the help does not hold the answer. A number that happens to be the answer is left out of the help. The plate is always 136 px
high (100 px on a phone on its side, beside the words), so a game must leave room for it above its controls at 375 × 812. See all
of them at `/dev/`.

## How a task ended, and pay

```ts
solveTask([{ problem, how: 'alone' }]);
```

| `how` | When | Strength of the fact | Pay |
| --- | --- | --- | --- |
| `alone` | Right at the first try | Up, if it was due | All |
| `helped` | Right at the second try | One down at most, and a new or weak one to 1 | Half |
| `shown` | The game did it | Two down | Nothing |
| `clicked` | Wrong, and quicker than it can be read | The same | Nothing |

- Call it once when the task has ended, with **every** problem that was in it. A path over five tiles is five problems.
- The pay is in `src/progress/pay.ts`, by topic or by stage. A game has no prices of its own. The memory
  learns from every problem, but a task pays for at most three, the dearest, and is rounded up to whole kroner once.
  A game with very small tasks says `paid: 1` or `2` in `game.ts`, and one whose tasks
  take much longer or shorter than in the other games says `worth`, how many times as much they pay. `pay.test.ts` compares a minute of all games.
- Among many clicks a right answer is luck. `rushed` in the memory counts clicks up and other tasks down, and above 5 no answer
  changes anything, and a right one pays `RUSHED_SHARE`.
- Never take anything away, and never pay for time.
- It returns `{ kroner, opened }`. The frame already shows the kroner; play
  `coins` if you like.

**The days.** `src/progress/days.ts` keeps the seconds with the page in sight and how the tasks of each topic ended, for the last
60 days with the app. It is for adults: show nothing of it to the player. The page for adults reads it through the pure functions of `src/grown-ups/overview.ts`; it does not tell which game a task was in.

**A new field in the save** needs a default in `newProgress` and a line in `clean`, and no new `VERSION`.
`src/test/saves/well-used.json` is a save from before strands, and a test opens it. Never change it: add another one.

## Simulated players

`src/test/players.ts` plays every game in real shifts from an empty memory or a save, as on a device: `SURE` (95 % right alone), `THINKER` (85 %),
`LEARNER` (80 %), `STRUGGLER` (55 %), `HALF`, `GUESSER` (25 %) and `CLICKER`, who never thinks. A game says how it is played in `simulate.ts`:

```ts
export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice], // What the game hands to `solveTask`.
    seconds: TAKES.look + sumTakes(task.problem) + TAKES.place, // What a person does who thinks.
    offered: [],               // The numbers to choose among, if there are any.
    blind: blindly(1, 24),     // The chance that the first and the second blind try is right.
  })),
});
```

Work `blind` out from the rules of the game: what there is to press, and how much of it is right.
`TAKES` in `src/test/simulation.ts` is the yardstick for seconds, the same for every game. Change it only when it is wrong for a
person, never to come within a limit. Every task needs at least one problem.

## Shared parts: `src/ui`

See them all at `/dev/`.

| Part | For |
| --- | --- |
| `PlayArea` | Scene and controls: below each other on a phone, side by side on wider screens. `foot` is the small print, left out on a phone on its side |
| `Button`, `IconButton` | `look="primary"` is the one next step. `buttonClass()` makes a link look the same |
| `Keypad` | A number from the player, by touch or keyboard, in two low rows. You keep `value` (a number or null). Show one at a time |
| `NumberLine` | With `onChange` the marker can be moved. `marks` and `labels` make a ruler with few marks |
| `Kroner` | An amount with a coin |
| `ReadAloud` | Put one next to every line of text. It hides when the device has voices but none for the language |
| `Dialog` | Render it to open it |
| `play(name)` | `click`, `clank`, `solved`, `missed`, `coins`. Build your own with `tone` and `noise`. `diesel()` is an engine that runs until it is stopped |
| `useReducedMotion()` | True when things should cut instead of move |

The controls are a console on the quay at dusk: a panel of dark painted steel, raised
keys, amber displays, and the yellow of the crane for the one next step. A key with
`aria-pressed` stays down and is lit. Colours, sizes and the font are variables in
`src/ui/tokens.css`, also the whole look of a key (`--key`, `--key-high`) and of a
display (`--display`, `--on-display`, `--display-edge`). Use them in a CSS Module; do
not write a colour in a game. Everything that can be pressed is at least
`var(--touch)`, 48 px. Never use a text field for a number: a phone would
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
  the sharpness when frames are slow, draws at most 60 pictures a second on a
  screen of 120, and frees everything when it is left. If the browser takes the
  picture away and gives it back, the scene is made again from the start. Do not
  make a `Canvas` of your own. The picture fades in when the whole scene has
  loaded, and `onReady` tells when that is.
- `still` draws only when something changes. Use it when nothing moves by itself,
  to save the battery. In a `useFrame` animation inside a still scene, call
  `invalidate()` for each next frame.
- `label` says what is seen, for those who cannot see it. `fallback` is shown
  without WebGL. Keep the controls outside the scene, so that the game can be
  played without it. The tests in jsdom run that way too.
- `FitCamera` keeps a box of that size in the picture on every screen. Change its
  props to move the camera. `orbit` lets the player turn it.
- Where many things in the scene are pressed, lay buttons over it. `src/games/plates/` works out its picture as plain data, and
  makes the scene, the buttons and the drawing without 3D from it, through the same camera. So they work with every kind of input.
- Materials: `Steel`, `Paint`, `Concrete`, `Rubber`. Colours: `paint`. The light is
  low evening sun, in `src/three/look.ts`. Every scene has it, so do not add a sun.
- `weather` on `Stage` is one of `AIRS` in `look.ts`. When it changes, the light goes there in two or three seconds. The base uses it;
  without it the evening is clear. `air.ts` has the weather as it is now, as uniforms that all materials share: use those for haze, sky
  and sun in a shader of your own, never a copy of `look`. Lamps with `mains` go out in a power cut.
- A scene whose light tells something, as the time on the clock in `src/games/clock/`, writes it into `air` from its `…Scene.tsx`
  and puts the evening back with `setAir` when it is left. The sky, the sun, the fog and the sea follow. The light that comes
  from the sky is only made stronger or weaker.
- Text in the scene is a `Sign`. `background={null}` paints it straight on a board that
  is part of a model, and `glow` makes it a lit display. Do not add loaders, or helpers
  that download fonts, light or models.
- Import `src/three` only from code that is loaded late: a game, or something
  behind `lazy(() => import(…))`. The first load must stay below 200 KB, and a
  browser test checks it.
- In a shader, call `fwidth` at the top of `main` only. After a `return` or inside an `if` it is undefined: it looks right on a computer, and draws stray lines on phones.
- Name files with 3D code `…Scene.tsx`. Changing a camera or light in place is
  allowed only there and in `src/three`.

### The harbour, to build a game in

| Part | What it is |
| --- | --- |
| `Harbour` | All of it: sea, mountains with those who live there, quays, slip, shed. Its measures are in `harbour/places.ts`. `near` adds the detail that is only seen close by |
| `Water`, `Hills` | Sea that mirrors what is above it, at y = 0, and the mountains around it with the town, the villages, the road and the ski resort |
| `Quay` | A block of quay: `<Quay x={[-10, 10]} z={[-4, 4]} />`. Its top is 2 m above the sea |
| `CastConcrete` | The concrete of the ground, as a material for your own mesh |
| `Crane` | `<Crane at={[0, 2, 0]} hook={[8, 6, 0]} onArrive={…}>load</Crane>`. Change `hook` and it moves there. It reaches 6 to 20 m. `near` adds wheels, bolts, lamps and the inside of the cab |
| `container(colour)`, `shed()`, `lampMast()`, `mooring()`, `quayTyre()`, `quayLadder(depth)` | Shapes for `Model` |
| `fishingBoat()`, `hullAt(u, y)` | The small boat, and where its planks are. Measure from them, so that nothing sticks out |
| `Glow`, `Floodlight` | Lamps that shine, and one that lights things. At most two floodlights |
| `Shade` | Soft darkness under something large |
| `StillShadows` | Draws shadows only when `version` changes or while `moving`. Use it when most things stand still |
| `ownShadow` | The `ref` of a mesh that moves and has a lit material of its own. Shadows are not drawn in every picture, and without it they flicker on what moves. `Model` has it already |

A small scene is:

```tsx
const redContainer = () => container('#7c3426');

<Stage label="En container på kaia">
  <FitCamera size={[12, 6, 8]} center={[0, 3, 0]} />
  <Water />
  <Hills />
  <Quay x={[-10, 10]} z={[-4, 4]} />
  <Model make={redContainer} position={[0, 2, 0]} />
</Stage>
```

### The shore: `src/three/shore`

`Hills` draws `Shoreline`, so every scene with mountains has the same town, fishing village, farms, forest, road, bridge
and ski resort. `sites.ts` says where every building stands, `houses.ts` what it looks like, and `street.ts`,
`road.ts`, `slope.ts` and `fields.ts` what is on the ground. Windows are one mesh that shines by itself, lamps one
`Glow`, and what moves (`Traffic`, `Resort`, `Smoke`) is instanced or moved in the shader. Nothing here casts shadows.

- Places are an angle and metres in from the shore: `inland(angle, metres)`. `drawnAt` is the height of the ground
  as it is drawn, for what lies on it.
- Boats turn 45 m from the shore, so they never touch any of it. What flies goes over it: `builtAt` says how high.
- Only under the bridge boats get further, into a bay behind it. `inFairway` in `three/harbour/places.ts` is where they
  can go there, and `land.ts` cuts the bay into the land around it.
- The lake in the mountains is `LAKE` in `three/harbour/places.ts`: `fromDam` and `byDam` turn places into metres from its dam, and
  `inLake` says how far from its shore something is. `land.ts` shapes the land around it, with banks so gentle (`BANK`) that the
  seaplane gets down and up again whichever way it turns. `dam.ts` and `Lake.tsx` draw the dam, the water and the mist.
  The lake mirrors a painted sky only, because a second true mirror would draw everything once more. `byWater` keeps houses and trees away.
- `shore.test.ts` checks that nothing overlaps, floats or stands on the road.

### The island: `src/three/island`

`places.ts` says where things stand on the island of the harbour, as numbers. `yard.ts` is the part around the slip, which
the base and the Workshop see too, so it is kept light and clear of the signs. `quarter.ts` is the rest: the square, the marina and the
hill, drawn on trips and in the Workshop, where the camera can be turned all the way around. There it is `<Quarter distant />`:
fewer triangles, no shadows and nothing in the mirror. The base looks the other way and leaves it out. `things.ts` has the small models, and `Movers.tsx` the forklift, people and gulls.

- Small things are a mesh of their own in the layer `UNMIRRORED`. The mirror in the sea leaves them out, and they are not drawn from far away.
- What is new here needs a place in `driving/world.ts` too, or vehicles go through it.
- `island.test.ts` has a limit for the triangles of each part.

### Near by and far away

What is looked at from a few metres has more detail than the same thing across the harbour. The Workshop and the games use
the near form, the base and the trips the light one, so the detail costs nothing where nobody sees it.

| Near by | Far away |
| --- | --- |
| `person(look, pose)` in `three/life/people.ts`, about 6,500 triangles | `standing`, under 600 |
| `cat()` and `gull()` in `three/life/resting.ts` | `cat` and `restingGull` in `island/things.ts` |
| `boxOfFish()` | `catchBoxes()` |
| `yardLife(true)`, `<Harbour near>`, `<Crane near>` | without `near` |
| `wagonFittings(wagon)` on the cradle in the Workshop | not drawn |
| `<Quarter />` on trips | `<Quarter distant />` in the Workshop |

- A `look` says what somebody wears, and a `pose` where the hands are. Use one from `people.ts` (`SIGNAL`, `TALK`, `LISTEN`,
  `LIFT`, `DRIVE`) or write your own. People are still: they look along +z and stand on y = 0.
- `limb` in `three/life/limb.ts` makes a soft shape through a row of cross-sections, for arms, folds in cloth and animals.
- Detail of a few centimetres goes in `UNMIRRORED` and casts no shadow, or it is drawn up to three times.
- `three/life/people.test.ts` and `games/models.test.ts` have a limit for the triangles of each.

### Building your own models

`Solid` puts many shapes together into one draw call, each with its own finish:

```ts
export const barrel = () => new Solid()
  .add(rod([0, 0, 0], [0, 0.9, 0], 0.29, 18), finish.painted('#27506a', 0.8))
  .add(rod([0, 0.44, 0], [0, 0.46, 0], 0.31, 18), finish.steel)
  .build();
```

Draw it with `<Model make={barrel} />`. The shapes are in `src/three/shapes.ts`:
boxes, beams, rods, pipes, lathe work, plates, girders. Finishes are `painted(colour,
wear)`, `steel`, `darkSteel`, `bronze`, `rubber`, `glass`, `timber` and `rope`. Put
things that stand still together with `mergeGeometries` and `placed`, and keep
apart only what moves. A pane or a sign on a wall must stand at least 10 cm out from it if it is seen from across the fjord,
or it flickers, and it must be put on after `simplify`, as in `distantBoat`. A game can add to the material of `Surface` with `extra`, as the
light through the waves in `src/games/fishing/sea.ts`. For many equal things that move, use an instanced mesh.

What is the same in nearly every scene and takes long to build, such as the mountains and the town, is made
`once` (`src/three/once.ts`) and kept, so that changing page is quick. What a component makes for itself with `useMemo`
it must also `dispose`.

A scene that shows vehicles puts everything inside `WithVehicles`. Without it, React builds the whole scene again
for every vehicle that is still loading, which was seven times on the first visit. The demo is one file and does not show this.

A phone should manage 30 frames a second: stay below about 90 draw calls and
350,000 triangles, and create nothing inside `useFrame`. What speed asks of the code is in `AGENTS.md`. Counted at the WebGL calls,
with the shadows and the mirror in the sea, one picture has at most this after the first few:

| Page | 375 × 812 | 1280 × 800 |
| --- | --- | --- |
| A trip with the tugboat, off the town | 342,000 triangles | 354,000 triangles |
| The Workshop with a tugboat that lacks one part | 350,000 triangles | 371,000 triangles |
| Brua, the heaviest of the other games | 209,000 triangles | 214,000 triangles |
| The base with all the vehicles | 415,000 triangles | not counted |
| Under water, at the gate of the fortress | 310,000 triangles | not counted |

The mirror in the sea is drawn in **every** picture, also on a slow phone. An old mirror lies still on the water and then jumps,
which is seen best on what is far away. So save on what is in it, never on how often. The layers in `src/three/layers.ts` do that:

- `UNMIRRORED`: in the picture, not in the mirror. Small things, foam, and what has a stand-in. A press does not find it.
- `STAND_IN`: only in the mirror, a simpler shape of something large. `<Model mirrored={0.16} />` makes one by itself.
- `DETAIL`: in the mirror only until the device gets slow.

A shadow is coarse too. `<Model shadowed={0.09} />` casts the shadow of a simpler shape (`lightShadow.ts`), as the vehicle and
the people in the Workshop do.

The trip, the Workshop and the games were counted again after this. The two other rows are older.

The sea and the sky cost most for each point, so they are drawn after everything else that is solid, and only where nothing
covers them: `SEA_LATE` and `SKY_LAST` in `layers.ts`. What is solid and has no depth of its own, such as the water around
a diver, needs a later order than the sky.

`simplify` and `withLightShadow` keep the index, so triangles share their corners. Do not use `toNonIndexed` on a large model:
it takes about twice the memory. `mergeGeometries` needs an index on all of its pieces or on none.

What goes around the whole fjord is cut with `sectors`, so that only the parts in the picture are drawn. The shadows are drawn in
every second picture on a trip. A slower phone gets a less sharp picture (`frameRate.ts`), and with it a less sharp mirror. None of this has been
measured on a real phone yet.

Changing page is the hardest moment for a device: the old scene is freed, and about 40 shaders and 45 to 85 MB of buffers,
textures and shadows are made, besides the picture itself. Most of it is two things: the shadow map (32 MB) and the paint of
the tugboat (24 MB near by, 6 MB `far` away). The demo has a button
`×30` at the base that finishes every vehicle and changes page 30 times, to try on a device.
The slowest phone it is made for is one with a Snapdragon 7s Gen 2.

## A new vehicle

A vehicle is a folder `src/vehicles/<slug>/`, found by itself as games are. The
slug is saved in the progress, so it cannot be changed later; the same goes for the
`id` of a part.

| File | What it has |
| --- | --- |
| `vehicle.ts` | `defineVehicle({ title, words, order, parts, load })`: names in both languages, what is said when it leaves, and what must be mounted before what. No 3D here: it is part of the first load |
| `model.tsx` | The default export is a `VehicleModel`: the body, the cradle, and a model for each part |

Vehicles are built one at a time, by `order`. x is forwards, y up and z to the
right, and every part is modelled where it belongs on the vehicle. `hangs` says where
its slings are fastened: one on top of every piece that does not touch the others,
which `registry.test.ts` checks. A part may also have:

- `beam`: for pieces far apart. They hang straight down from a lifting beam.
- `path`: where it is lowered from, as steps measured from its place. The
  default is straight down, from as high as the player can see. With `slides`, it leaves the hook at the last step and
  slides in by itself, as the propeller does.
- `view`: where the camera is while it is mounted.
- `lamps`: lights that shine once it is mounted.

A vehicle that says nothing more slides into the sea, and floats with `waterline`
metres below the surface. For another way, the model may have:

- `launch`: `seconds`, `pose(time, berth)` from the slip at 0 to its berth at 1, the
  `view` of the camera that follows it, and `sound`. Test the pose for jumps, as
  `drone/flight.test.ts` does. `src/vehicles/route.ts` helps with curves and speed.
- `running`: parts that move on the way, such as rotors, and how they look then.
- `level`: it is built standing straight, and its cradle takes up the slope of the
  slip, as the rocket does.
- `dock`: what it stands on at its berth. A deck above the sea has a negative
  `waterline`.

Each vehicle gets the next place in `BERTHS`, by its order.

After the launch it can be painted (`src/workshop/Painting.tsx`). `paint` in
`vehicle.ts` says which of `PAINTS` it is built in, and `painted` in the model is the
colour that is replaced everywhere, by `repaint`. `Body` is given the new colour.

A page that shows vehicles calls `preloadVehicles`, so that their models are fetched beside the scene and not after it.

There are no prices in a vehicle. The Workshop makes them from what the games can pay
for the skills that are open (`src/workshop/rules.ts`), and `economy.test.ts` builds
every vehicle in a row, to check that nobody gets stuck, that each takes about 50
to 130 problems and is no less work than the one before, that a price that is seen
stays, and that no topic an adult turns on makes a vehicle take more than 40 minutes or
a part more than 5. How much work a part is, is `EFFORT` in `rules.ts`: solved problems
for each vehicle in the order they are built. Whoever shows prices saves them with
`progress.keepOffers`, and `shelfOf` and `paintOffer` then give the saved ones. `registry.test.ts` checks the model of every vehicle.

## Taking a vehicle out: `src/driving`

The address is `/drive/<slug>/`. A vehicle can be taken out when `vehicle.ts` has
`drives` (what it runs on, the words for it, its sound, and what it can find) and its model has a `drive`:

| In `Drive` | What it is |
| --- | --- |
| `step(hull, helm, seconds, level)` | One small step of time: a new `Hull` with its place, heading and speed |
| `flies` | For what leaves the sea: `rise` is one step up or down, `least` and `most` its heights, and `alone` steers it home or down, or lets it stay, when it is empty |
| `shape` | Round fenders along it, how the water stops it, and its weight against others |
| `pose(hull, time, calm, level)` | How it lies in the sea or in the air |
| `topSpeed`, `view`, `wake` | For the camera and the foam |

`tugboat/sail.ts` is the example for what floats, and `drone/fly.ts` for what flies. Parts that move, such as rotors,
are drawn by `running.Live` in the model. `seaplane/fly.ts` is both: `flies.floats` makes it a boat when it is
down, and `flies.looks` tells it in time what it has to climb over.
`submarine/sail.ts` goes the other way: with `flies.keel` its heights are below 0, and `bed.ts` says how deep it can go.
`rocket/fly.ts` has a computer, `flies.guides`: it changes what the player asks for, so that it lands by itself. With
`flies.over` it can leave the fjord and stays that high above everything, mountains too (`landAt` in
`three/harbour/land.ts`). `flies.burns` says how many times as much as usual it uses at a height, and `flies.space` where space begins. `SPACE` in
`world.ts` is set so that it takes 24 to 26 barrels to get there, which `fly.test.ts` checks: run it when a speed or the fuel changes.

Everything that flies can go 290 m in over the land (`inland` in `world.ts`), and turns there before the land ends.
`flies.land` says how it does that. The drone `stops`: it waits until it is high enough for what is ahead, lands on the
ground, and hovers over roofs and trees. It can also fly under the bridge. The seaplane `passes`: it is lifted over
everything in time, whichever way it turns, and comes down on the fjord and on the lake in the mountains only. `waterAt` in `world.ts`
says how high the water is, and `level.water` is that height for what floats: compare heights above water with it, never with 0.

Everything that moves is a pure function, run in steps
of 1/60 s (`trip.ts`), so that it is the same on every device and can be tested without a
picture. A heading of 0 is towards the player (+z), and a quarter turn is to +x.

| File | What it has |
| --- | --- |
| `world.ts` | What is in the way, and where the places are, as seen from above |
| `ground.ts` | How high the skerries are, for what lands on them |
| `overland.ts` | What is below something that flies in over land, how high it has to be there, and the camera |
| `bed.ts` | How deep the fjord is, everywhere |
| `UnderScene.tsx`, `sunken.ts` | The fjord under water, only drawn while the camera is down there: light, bed, plants, fish, and what lies on the bed. The bed is made around the camera as it moves |
| `ruins.ts`, `fortress.ts`, `ship.ts`, `growth.ts` | The sunken fortress and the ship: what is in the way down there and how high it is, what they look like, and the coral and guns on them |
| `whale.ts` | Where the whale is, by time |
| `geese.ts`, `GeeseScene.tsx` | The geese: their way round the fjord, how they keep pace with who flies beside them, and what they look like |
| `HighScene.tsx` | High up, for all that flies: the pad on the mountain, and the clouds, which come into sight on the way up |
| `SpaceScene.tsx`, `space.ts` | The Earth, the Moon, a comet, the stars and the black sky. They are painted in one draw call on a sphere around the camera, which fades in over the fjord from 420 to 1,100 m. The fjord is then too far down to be drawn |
| `Altimeter.tsx`, `heights.ts` | The height gauge of the rocket, and the real km it shows for the metres of the game. `SPACE` is always 100 km, and `ORBIT` above it the space station at 400 km. In between the scale is squeezed little by little: a sudden change of it looks as if the rocket jumps or stands still. It reads the trip by itself, outside the 3D scene |
| `OrbitScene.tsx`, `orbit.ts`, `passes.ts` | What passes the rocket: the space station, satellites, a space telescope and a rock, each at a real height in km and with its own way, and the shooting stars. The time of each starts when the rocket comes within sight of it. The northern lights are painted in `SpaceScene.tsx` |
| `floating.ts` | Gliding, bumping into what stands still, and two hulls that push each other |
| `trip.ts` | One trip: the boat, the barge, the traffic, time, and fuel that is used |
| `traffic.ts` | The ferry and the other boats: their courses, and how they wait for what is ahead. The base shows them too |
| `afloat.ts`, `AfloatScene.tsx` | What they look like, with the salmon farm, the islet, the buoys and the porpoises |
| `sounds.ts` | What answers when something is found |
| `rules.ts` | What a litre lasts and costs. The bill is made by the Workshop |
| `Driving.tsx`, `Controls.tsx`, `Pump.tsx`, `Empty.tsx`, `Gauge.tsx`, `Found.tsx` | The page |
| `DrivingScene.tsx`, `PlacesScene.tsx`, `models.ts` | The picture |

- `driving.test.ts` steers at random for 1,000 seeds: never inside a quay, a skerry or
  the shore, and never stuck. `fly.test.ts` of a vehicle does the same in the air, and empties the
  battery to see that it always gets home. Run both when something in `world.ts` moves.
- What stands on the bed is in the way at its own depth only: the submarine goes over what is lower (`keel`) and under what
  has a `foot` (`tall`). Change the numbers in `ruins.ts`, which the models are drawn from too. `ruins.test.ts` checks that the
  two agree, and that it always gets out and up. What is between the camera and the submarine is left out of the picture (`RUIN` in `UnderScene.tsx`).
- What stands in the way of something that flies has a `top` in `world.ts`. A new building
  or rock needs one, or it cannot be flown over.
- `rules.test.ts` compares the price of fuel with what the games pay a minute.
- `ChaseCamera` follows from behind and lets the player look all the way around, `Wake` is the
  foam, and `engineOf(kind)` in `src/ui/sound.ts` is the engine. They are shared.
- A trip needs 3D, so its browser test is in `e2e/3d.spec.ts`. The demo has a button
  `+1` that finishes the next vehicle, and `window.trip` to move it.

- The page (`Driving.tsx`) is drawn again only when something on it changes. What changes all the time, such as the fuel, is read
  by the part that shows it, and what `DrivingScene` is given stays the same. Otherwise React goes through the whole scene every second.
- `world.ts` asks hundreds of things whether they are near, 60 times a second. Compare `dx` and `dz` first: `Math.hypot` is slow.

## Offline and new versions

`vite-plugin-pwa` makes the manifest and `sw.js`, which keeps a copy of every file.
Its settings are in `vite.config.ts`. `src/app/offline.ts` starts it, only on the
built site, and looks for a new version every hour. A new version waits until the
player goes to another page, which is then loaded from the start. So a page never
mixes files from two versions.

- The addresses in `public/_redirects` are read by `vite.config.ts` too, so that the
  kept copy lets them through to the server.
- `e2e/offline.spec.ts` turns the server off, and releases a new version while a
  game is open.
- `public/_headers` lets a browser keep what is in `/assets/` for a year. Every name there changes with what is in the file.
- The PNG icons are pictures of `public/icon.svg`. Change them together.

## Progress: `src/progress`

Games use only the props above. The base, the Workshop and the page for adults
use:

| | |
| --- | --- |
| `useProgress((p) => p.kroner)` | Reads, and follows changes. See `Progress` in `saved.ts` |
| `progress.buyPart({ vehicle, part, price, solved })` | Pays and mounts, and the memory learns from what was `solved` while paying. False when there is too little, or it is mounted already |
| `progress.keepOffers(vehicle, offers)` | Saves the prices of parts and paint that the player has seen, so that they stay |
| `progress.launchVehicle(vehicle)` | Marks a vehicle as finished |
| `progress.buyFuel({ vehicle, ml, price, solved })`, `progress.burnFuel(vehicle, ml)` | Fuel in whole millilitres. `fuelIn(vehicle)` is what is left; a vehicle that has none saved has the free first tank |
| `progress.find(place)` | Remembers a place found on a trip. True the first time |
| `readProgress(text)` | Looks into a file without using it |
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
- A new player starts with 20 kr (`START_KRONER`), so an amount in a test includes them.
- `e2e/<slug>.spec.ts`: one path at the three screen sizes. Use `watch` and
  `expectGoodLayout` from `e2e/checks.ts`: no errors, no requests to other sites,
  nothing outside the screen, nothing too small to press. These tests run without
  3D, because drawing it without a graphics chip is slow.

`e2e/whole-app.spec.ts` plays as a new player through the whole app: every page,
earning, building, and finding it all again.

Files that end in `.test.ts` run without a browser, and `.test.tsx` with a
pretended one.
