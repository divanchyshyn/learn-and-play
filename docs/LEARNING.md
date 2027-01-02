# How the app teaches

What the maths follows, and why. [`PRODUCT.md`](./PRODUCT.md) says what there is, and
[`ARCHITECTURE.md`](./ARCHITECTURE.md) how it is built. Read this before you build or change a game.

**The aim:** thinking is the quickest way forward, the player meets a broad mix of maths at their own
level, and every session has a clear start and end.

## 1. Two tries that teach

A task has at most two tries. So it can never be solved by pressing until it is right.

| | What happens | How it counts | Pay |
| --- | --- | --- | --- |
| Right at the first try | The scene does it | `alone` | Full |
| First miss | The scene shows the result: too short, a gap. **Never the number it is off by, and never the answer.** A picture helps: jumps on a number line, ten-frames, rows | | |
| Right at the second try | The scene does it | `helped` | Half |
| Second miss | The game does it step by step, in about 5 seconds, and goes on | `shown` | Nothing |

- Nothing earned is ever taken away.
- What was not done alone comes back 3 to 6 tasks later, with other choices around it.
- The help is a picture first. Words only say what is seen, and can be read aloud.
- The second try starts from the help. What is known already stays filled in.

## 2. A click is not "does not know it"

A wrong answer that came too quickly to have been read is `clicked`. It uses up the try, pays nothing, and
**changes nothing in the memory**. A quick right answer is simply right.

- Among many clicks, a right answer is luck. So after a row of them nothing counts, right or wrong, until the player has
  thought about a few tasks again. Until then a right answer pays a quarter.
- A skill rests when fewer than 6 of the last 10 considered answers in it were right alone. What it builds on
  comes back first.
- Time is used for this, and in the overview for adults. It is never shown to the player and never rewarded.

## 3. The shift

A shift is 3 jobs of 4 tasks, about 7 to 9 minutes for one who thinks and longer for one who needs help, of different kinds: one with numbers, one with shape, space,
pattern or time, and one that is free among the rest.

- For each job the player chooses between two open places. Storm, fog, a power cut or somebody who is ill closes the
  others. It can be seen in the harbour, and read aloud.
- Catapulten, Brua and Tallfiske are nearly the same exercise. At most one of them is offered in a shift.
- When the shift is done the weather clears, everything opens, and there is fuel for a trip. Another shift can start at once.

## 4. Breadth before height

Every skill has a **strand** and a **stage** from 1 to 4. No strand runs more than one stage ahead of the others.
What is too early rests. It is not lost, and an adult can turn it on.

| Stage | Number | Shape and space | Pattern and time |
| --- | --- | --- | --- |
| 1 | To 20, number line to 20 | Squares on a map, names of shapes, filling a shape, copying a stack | Repeating patterns, whole and half hours |
| 2 | To 100, doubling, balance, money | Directions, mirroring, halves and quarters, counting hidden blocks | Finding the fault, counting in 2s, 5s and 10s, quarters of an hour |
| 3 | First tables, missing numbers, rounding | (x, y), distances, area, three views | Growing patterns, minutes |
| 4 | The other tables, division, to 1000 | Volume | How long until |

It follows the Norwegian curriculum for the first school years, but not year by year.

**What opens next is decided by how sure it is that the last thing is known, not by how many sorts it has.** Each task right alone gives
a skill a point, and a miss takes one away. Somebody who is nearly always right lately needs 2 points, one who is right half of the time 5, and
one who is right less often than that opens nothing. At least one point must come from the hardest third. What has passed stays passed: a
bad day takes nothing away, and the facts are practised on until they stick. The next stage of a strand comes when two in five of the
skills in this one have passed. The players below are simulated, and the numbers are for the one in the middle.

| | Right alone | Second stage with numbers | First tables | Division |
| --- | --- | --- | --- | --- |
| Sure | 95 % | 23 tasks | 66 to 90 tasks | 117 tasks |
| Practises | 80 % | 26 | 164 to 188 | 293 |
| Struggles | 55 % | 95 | 462 to 631 | 811 |
| Right half of the time | 50 % | 109 | 527 to 800 | 987 |
| Guesses, or only clicks | 25 % or less | Never, but for about 3 guessers of 100 who are lucky within 500 tasks | | |

## 5. Choices that do not give the answer away

- 10 is never one of the choices: it is too easy to see. Making 10, as in 7 + 3, is practised a lot.
- Wrong choices come from mistakes people make: one off, ten off, digits that are swapped. The last digit alone must
  never decide it.
- A blind first try is right at most 1 time in 10 in the games where something is placed or built, and never more than
  1 in 6 anywhere.

## What it builds on

The papers were read as extracts, not in full. Most are about older pupils, and effects in real use are small.

| Finding | Where it is used |
| --- | --- |
| Quick, systematic guessing goes with learning less, most of all on steps that are not known. Extra exercises on those steps went with better learning. [Baker](https://learninganalytics.upenn.edu/ryanbaker/PSCS-gaming-v6.pdf), [Scooter the Tutor](https://www.cs.cmu.edu/~listen/pdfs/Baker175.pdf) | 1 |
| Tests tell a guess from a considered answer by its time, often around 3 seconds. [Overview](https://link.springer.com/10.1186/s40536-021-00100-w) | 2 |
| A board game with 100 squares taught more when the players counted on from the number they stood on. [Laski and Siegler](https://www.cmu.edu/dietrich/psychology/cs/research-teaching/docs/2013LaskiSieglerNumberBoardGames.pdf) | 1, Slanger og stiger |
| Maths inside the move taught more than the same maths beside it. [Habgood and Ainsworth](https://nottingham-repository.worktribe.com/output/23577510) | Every game |
| Worked examples help, and fading them helps most. [Meta-analysis](https://www.cehd.udel.edu/wp-content/uploads/2022/02/Worked-Examples-Meta-Poster_022722_SC.pdf) | 1 |
| Choice motivates, best with few options. [Patall and others](https://selfdeterminationtheory.org/wp-content/uploads/2019/10/2008_PatallCooperRobinson_PsychBulletin.pdf) | 3 |
| Mixed practice had a large effect in year 7, and a small or passing one in another study. [Rohrer and others](https://ies.ed.gov/ncee/WWC/Study/80702) | 3, 4 |
| First graders who learned patterns did better in maths. [Kidd and others](https://nssa.stanford.edu/studies/instructing-first-grade-children-patterning-improves-reading-and-mathematics) | Signalmasten |
| Spatial practice helps maths a little (g = 0.28). One trial with 6 to 8 year olds found no transfer. [Hawes and others](https://openresearch.surrey.ac.uk/esploro/outputs/journalArticle/Effects-of-Spatial-Training-on-Mathematics/99783428802346) | Platene, Stabelen |
| Mistakes come back at the end of a lesson. [Duolingo](https://blog.duolingo.com/spaced-repetition-for-learning) | 1 |
| Shapes, comparing, patterns and measuring early, through puzzles. [Beast Academy](https://beastacademy.com/books/level-1) | 4 |
| What pupils learn after [year 2](https://www.udir.no/lk20/mat01-06/kompetansemaal-og-vurdering/kv1021?lang=eng), [3](https://www.udir.no/lk20/mat01-06/kompetansemaal-og-vurdering/kv1022?lang=eng) and [4](https://www.udir.no/lk20/mat01-06/kompetansemaal-og-vurdering/kv1023?lang=eng) | 4 |
