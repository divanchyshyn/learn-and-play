# Piece 2: two tries and the help pictures (`claude/learning-tries`)

You may touch `src/games/` (not the games' own folders), `src/teach/` (new), `src/dev/`, `src/ui/` where a shared part needs a new form, and the documents. Nine builders use
what you make straight after you, so the seams must be small, hard to use wrongly, and written down in `docs/ARCHITECTURE.md`.

**`useTries` (`src/games/tries.ts`).** One hook that holds a task's course: how many tries it has (2, or what the game says), since when the question has stood there,
whether an answer was `clicked` (wrong, and quicker than the time the game says that it takes to read; counted from when the question or the help could be seen and the controls worked,
and only while the page is visible), which phase the task is in (`asking`, `helping`, `showing`, `done`), and how it ended. A pure core with tests, and a thin hook on top. Think through:
- Which ends count as what: right at the first try `alone`; right at a later try `helped`; never right: `clicked` if every miss was a click, or else `shown`.
  After a first miss that was a click, a considered right answer at the second try is `helped`.
- The game must tell the host exactly once, also when the player leaves in the middle, presses twice quickly, or the screen is closed while the last miss is being shown.
- While the game shows how it is done, nothing can be pressed but "go on" (which may cut it short after about two seconds), and the phase ends by itself
  or by the player, whichever is calmer: choose one, and say why in a comment.
- Keyboard focus and the screen reader: after a miss the help is announced and focus stays where the next try is made.
- Reduced motion: the steps come without movement, with the same time to read them.

**`src/teach/`.** A picture for every kind of `Problem` in `src/maths` (look at every skill and every place where the missing number can be), in two forms:
`help` leaves the last step to the player, and `show` does it all step by step in about 5 seconds and says the steps aloud if the player asks for the voice. Calm, clear, real: drawn
like good print on paper or engraved in metal, as the other controls in `src/ui/`, never like toys. Flat SVG or HTML, no 3D.
- Plus and minus to 20: two ten-frames. 8 + 7 fills the ten first and then the rest. 15 − 7 goes back to 10 first.
- To 100: jumps on a number line: whole tens first, then the ones. Missing numbers: the jump from the one to the other. Minus also as the distance between two numbers near each other (52 − 48).
- To 1000: the same, with hundreds.
- Tables: rows and columns split where it is easy: 7 × 8 = 5 × 8 + 2 × 8. 9 × as 10 × less one row. Doubling as two equal halves. Division: the same field of rows, with one side to be found.
- Several numbers to one sum (the games with crates, beams and fish): a bar of the whole length with the parts in it, and what is missing empty.
- The help never writes the answer, and a test goes through **every fact of every skill** and proves it: the answer is not found in the text, the labels or what a screen reader gets
  from `help`, except where the same number is part of the question. `show` ends with the whole equation.
- The pictures must fit beside the scene at 375 × 812 without hiding what the player needs for the second try: give them a fixed, small height, and measure it.

Use `NumberLine`, `PlaceBlocks` and `GroupRows` if they fit, or replace them if they do not, and remove what nobody uses afterwards.

**The example game** (`src/dev/example/`) uses both and is what the next builders copy. `/dev/` shows every picture in both forms, in both languages.

Also: one shared, short line each for "what the scene shows" that the games can use after a miss, in both languages, without numbers, and a shared small panel
that holds the help picture, the voice and the button to go on, so that all games look and behave the same. Update rule 3 and 4 in `AGENTS.md` ("Then try again, free") to what is true now.
