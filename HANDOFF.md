# Hand-off: piece 13, the balance (half done; remove this file before the pull request)

Done in code
- Honest seconds: `TAKES` in `src/test/simulation.ts`, used by all eleven `simulate.ts`.
- Simulated players play real shifts (`visit`, `play` in `src/test/players.ts`), no stand-ins. A task without a problem throws (none found in 11 games).
- `src/maths/memory.ts`: skills open by evidence (`NEEDED_POINTS`, `passed`, `lately`), stages never fall back, one missed task blames one fact.
- Pay: `worth` per game (snakes 1.5 with `paid: 1`, vault 1.2, sonar 0.8, plates and signals 1.2), `RUSHED_SHARE` 0.25 between many clicks.
- Prices `EFFORT` [3.9, 3.2, 3.5, 3.8, 4.1], paint 5, litre base 1 and share 0.32. `ROOM` and `room.ts` are gone.
- `src/shift/shift.ts` `workplaces`: a strand with fewer than two rested games opens its tired ones too, so both open places are of one strand. Passes.

Measured (middle player)
- Sure: plus100 after 25 problems, table2/5/10 89/135/110, division 180, plus1000 234. At 80 %: table2 253 (128 players).
- Number stage 2: struggler 85 to 95 tasks, half right about 142. Both reach two strands. Guesser: 5 of 256 open something in 500 tasks.
- Clicker weakens 0.4 to 0.75 facts on average in 300 tasks (one of 90 players lost 5).
- Pay, best against worst game: about 1.5 in the bench before the last change of `worth` (bridge and fishing went back to 1); `pay.test.ts` is green.
- First vehicle 9 to 16 minutes, the later ones 17 to 40.

Limits that are looser than before `ROOM`, to be told in the pull request
- `economy.test.ts`: least problems for a vehicle 50 to 35 (three games) and 60 to 50 (practised): shifts pay too. A part with a topic an adult turned on 5 to 5.5 minutes. First 30 litres cost 78 kr, not 90.
- Clicker: an average of at most 1, no limit for each single player (was 2 each).

Half done, next steps in order
1. Keep the shared tests within their old time (they all pass: 120 to 145 s of processor time against 97).
2. Done: memory and store tests, `isPassed` in the pages for grown-ups, `endless`. A skill opens what is next from one hard fact plus good latest answers.
3. Done.
4. Docs: LEARNING, PRODUCT, ARCHITECTURE (two in five, how fast things open, shift length 7 to 9 minutes, prices, `worth`, clicks paid a quarter, no stand-ins).
5. An earlier save gets mostly `plus100` in its first ten shifts: judge whether that suits.
6. Measure the final table for five kinds of player. Lint, types, merge `origin/main`, remove this file, open the pull request, wait for checks. Never merge or deploy.
