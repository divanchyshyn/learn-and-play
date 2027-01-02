# Piece 13: the balance (`claude/learning-balance`)

**Start from commit `faeef9c1018f852240af70b8db6aefefc5ca6c7c`** (it is in the same repository on this machine), not from `origin/main`: `git checkout -B claude/learning-balance faeef9c1018f852240af70b8db6aefefc5ca6c7c`, then `npm ci`.
It is `main` with the last branches put together, which are being merged while you begin. Merge `origin/main` into yours before you open the pull request, and again if it has moved.

All eleven games are in it. You make what was promised true, with the numbers of the simulated players, and take the temporary room away. In `common.md` the line about
the five shared tests does **not** hold for you: they are yours now. Files: `src/test/`, `src/progress/` (pay and what a try does to the memory), `src/maths/` (how fast things open; not the facts of
the topics, unless there is no other way), `src/workshop/rules.ts` (prices), `src/driving/rules.ts` (fuel), `src/shift/` (rules), `simulate.ts` and the `paid` of each game, and the sentences about them in `docs/`.
The rules and the looks of the games are not yours.

Read "Piece 13" in `docs/PLAN.md`: every point there is a task. In this order:

1. **Be honest first.** `seconds` in each `simulate.ts` is what a thoughtful player needs, looking, thinking, pressing and the picture that follows. Several were lowered until a limit was met:
   Roveren (10 + 6 a step, but several ways of four steps are worked out: nearer 45 to 70), Hvelvet (25 and 45), Stabelen (1.5 a container). Go through all eleven with the same yardstick, written once as a few
   named numbers in `src/test/simulation.ts` (reading the question, one sum within 20, one with two digits, one placed thing, one press, the picture that follows), so that they can be compared. `blind` must be true too: after a miss in Ekkoloddet with one
   leg, one who follows the lit squares is right up to 1 time in 4.
2. **Simulate what is played:** `turns` in `src/test/players.ts` picks the games of real shifts, with the rules in `src/shift/` and its weather. Keep a stand-in only for what no game has.
3. **Pay.** In kroner a minute no game pays a thoughtful player more than twice what another does, when new, learning and practised, and the one who only clicks gets at most a third a minute of the one who thinks, in every game and not only on
   average. Pay that depends only on the kind of problem cannot do this alone: let a game say what its task is worth when it takes longer (one number in its `game.ts`, as `paid` is now), rather than bending the seconds.
   Full alone, half with help, nothing when shown or clicked: that stays.
4. **Prices and fuel** follow: `docs/PRODUCT.md` says how much work a vehicle and a trip are. Half pay after a miss has made it longer: today the rocket takes about 130 problems and 29 minutes. Someone who practises 15 minutes a day finishes the first vehicle
   within the first three or four days, and there is something to buy at least every second shift. Everything that is earned or bought in a save stays as it is.
5. **How fast things open.** One who is right half of the time reaches the second stage with numbers within about 400 tasks (now hardly in 1,000); one who struggles (55 % alone, 50 % with help) gets further in at least two strands within 1,000 tasks, nearly all of them
   (now 27 % do not); one who thinks has always something new within 80 tasks; one who guesses (25 %) and one who only clicks open nothing. These pull against each other. If all of them cannot be met, say with numbers which one gives, and choose the one that
   helps the learner.
   **An idea that may solve most of it:** today a topic sticks when enough *sorts* in each third of it are firm, so more sorts make it safer against guessing and slower for everybody. The latest ten answers of each skill are kept already (`recent`).
   Somebody who got 8 of the latest 10 right alone, over at least five sorts and at least one of the hardest third, knows it: one who guesses at 25 % gets there 1 time in 2,000, and one who knows it after ten tasks. Use it *beside* the rule of today, whichever comes first, and think about what makes a topic
   stop sticking, so that stages do not flicker. More variety is good: do not take any sorts away.
   **This is the most important thing in the piece.** With all eleven games in, one who knows everything (95 % at the first try) meets the first tables after 420 to 570 tasks (150 was promised), dividing after 680 (250), numbers to 1,000 after 680 (450), and one who practises (80 %)
   meets the table of 2 after 620 (300). A shift has 12 tasks, so that is two months of things that are known already: a player who is sure must come quickly to what is new. `src/games/growth.test.ts` has these numbers written in for now, and they go back to what
   they were. Look also at how many tasks a topic that is known already takes from the others, and whether a topic may open when a *part* of what comes before it sticks, or while the one before is still practised.
   Counting in 2s, 5s and 10s comes before the tables on purpose.
   **Slanger og stiger** has two sums in a turn (33 seconds) and is paid as one task, `paid: 1`. The owner of the project decided that two sums never pay double there, so do not set `paid: 2`. It now pays 9 kr a minute
   for one who learns, and the others 23 to 34. Even it out in another way: a game should not be a bad choice because its tasks are larger.
6. **Clicking harms nothing.** One who clicks through 300 tasks weakens at most one fact on average (now 1.4, at most 4). Most of it comes from a lucky second try that counts for all problems of a task, in Roveren above all.
   Judge with enough players that luck of a seed does not decide: 5 seeds are too few.
7. **Shifts:** from the very first one and over 30 shifts, numbers in every shift, all three strands within any two shifts, no game above a quarter of the tasks, and Katapulten, Brua and Tallfiske together at most a third, also for a player who always picks the same one of the two offered.
   Each is a test.
8. Take `ROOM` and `src/test/room.ts` away. No limit is looser than in the commit before `ROOM` came (the first one in `git log --oneline -- src/test/room.ts`, and then its parent), unless you say which, why and by how much, in the pull request.
9. The tests together must not take longer than now. Each run of players is slow, so share runs between tests, and measure. If one test file takes more than 30 seconds, split it so that they run side by side.

Also measure what an old save meets: the save in `src/progress/store.test.ts` opens with everything kept, and its first ten shifts are made of things that suit it, not only of the very first stage. If known tables rest until the other strands catch up, numbers that suit must still come in every shift.

Report with a small table: before and after, for each of the five kinds of player, kroner a minute for each game, tasks to each stage, and how long each vehicle takes.

Two things that depend on you: `src/grown-ups/overview.ts` has its own copy of `RUSHING` and `AHEAD` from `src/maths/memory.ts` (a test ties them together). And `docs/LEARNING.md` says how fast things open and why: keep it true.

One more thing to look into: `src/test/players.ts` has met a task without any problems with seed 226. Find out which game gives one, and whether that game has a fault.

Keep each run short: simulations side by side, as separate vitest files or worker threads, about a minute at most, rather than one long run after another. Commit and push to your branch as soon as a part stands, so that nothing exists only on this machine.
