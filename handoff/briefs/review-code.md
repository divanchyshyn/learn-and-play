# Piece 14b: read the code for faults (`claude/learning-review-code`)

**Start from commit `faeef9c1018f852240af70b8db6aefefc5ca6c7c`** (it is in the same repository on this machine): `git checkout -B claude/learning-review-code faeef9c1018f852240af70b8db6aefefc5ca6c7c`, then `npm ci`. It is `main` with
the last branches put together, which are being merged while you begin. Merge `origin/main` into yours before you open the pull request, and again if it has moved.

Ten builders changed almost everything in two days: read `git diff 4e1b09c^..HEAD` (`4e1b09c` is the first commit of the rework).
Each piece was read by itself. You read all of it as one thing, and look for **real faults**: something a player meets that is wrong, lost, stuck, unfair or slow. Not taste, and not names.
For each one: prove it with a failing test or with a script in the browser, fix it, and keep the test. No fix without proof, and no large rewrites. In `common.md` the line about touching only your own files does not hold for you.

Not yours now, because others change them: how fast things open, pay, prices, fuel, `simulate.ts`, `src/test/`, the five shared tests and `ROOM` (the builder of the balance), and looks, layout and words (the one who looks at everything). Faults you find there
go in your report with the proof, so that they can be given on. In `src/maths/` and `src/progress/` fix only clear faults in few lines.

## Where faults are most likely
1. **A save.** Opening one from before the rework, from each step of it, a broken one, one from a newer version, a full storage, two tabs at once. Nothing that was earned or learned may be lost, and every answer counts once.
2. **Leaving in the middle:** the back button, reload, the app put away and taken up, a new version that takes over, a shift left after one job, midnight, a clock that is set back, a job whose game is closed by the weather.
3. **Two tries:** the same answer given twice, a press while the scene moves, Enter that goes on to the next button, two fingers, keys held down, a press in the moment when the game shows the answer, several problems in one task. What is kept must be what was done: `alone`, `helped`, `shown` or `clicked`.
4. **Wrong maths:** every rule, every task of every game over many seeds: is the answer that is asked for right, are all right answers accepted, is a wrong one never? Work it out in a second way, not with the same function. Norwegian and English say the same, with the right numbers.
   Does the help or any label, also those for a screen reader, give the answer away? Is 10 never a choice?
5. **Guessing:** can something be solved without thinking in a way that `simulate.ts` does not know, such as always the same answer, always the largest, the way that the help points?
6. **Effects, timers and listeners** that outlive their task, and state from the last task in the next one. Memory that grows when many tasks are played: play 100 in each game with a script and measure.
7. **What runs in every picture** (`useFrame`, scenes, the base): see "Performance before readability" in `AGENTS.md`. Measure before and after, and drop what gives nothing. Scenes that go on drawing when nothing moves. Textures and shapes that are never given back.
8. Code, styles and words that nothing uses any more after the rework, and two copies of the same thing in games that should be one. Remove them when it is safe.
9. Nothing about any child anywhere, no secrets, no request to any other address at run time, no new dependency.

Write a short list in the pull request: what was wrong, how it showed, what was done, and what you looked at and found in order.
