# Product

This describes the target. The rebuild is under way, so most of it does not
exist yet. [`README.md`](../README.md) says what exists now, and
[`ARCHITECTURE.md`](./ARCHITECTURE.md) how it is built.

**Basen** (`/`) is a harbour in 3D, in low evening sun, with the vehicle you are
building on the slip. Around it are the games, each with its own place. Solving
tasks pays kroner, and the Workshop sells parts. A finished vehicle is launched and stays in the harbour.

## Kroner

A solved problem pays 5, 10 or 15 kr, and a task pays for at most three of its
problems, so that a minute pays about the same in every game. A new player has
20 kr, so the first part can be bought at once. Prices follow the numbers the
player has opened. In simulations of all the games the tugboat, with its 12 parts,
takes about 40 solved problems for a new player and about 95 for one who already
has the larger numbers. The other vehicles have about 14 parts and
take between 50 and 130. No part took more than 12 tasks.

## Rules for every game

1. **The maths is the move**, never a quiz that blocks the game.
2. **Guessing does not pay.** Answers are placed, built or typed, never picked
   from four.
3. **A mistake shows its own result**: the shot lands 8 m short, the bridge
   lacks 4 m. Then try again, free.
4. Rewards come from solved tasks, never speed. Nothing earned is ever lost.
5. A new maths decision at least every 20 seconds or so.
6. Almost no text. Every line can be read aloud.
7. Realistic materials, light and proportions. No emoji, mascots or toy shapes.

## Activities

| Activity | What you do | Maths, growing by level |
| --- | --- | --- |
| **Verkstedet** `workshop` (was Butikken) | Buy parts and pay with notes and coins; the part is mounted in 3D. Tugboat first, then drone, seaplane, submarine, rocket | Exact amounts, then several parts (6 × 8 kr), then change and budgets to 1000 |
| **Katapulten** `catapult` (new) | Each crank turn adds 4 m, the container wall is at 28 m. The shot lands exactly where the maths says | Tables and division, then tens and ones on two cranks, then estimating on a ruler with few marks |
| **Brua** `bridge` (new) | Fill the gap exactly with beams from stock, then a truck drives over | Splitting numbers to 20 and 100, then equal beams (7 × 8 m), then weight limits |
| **Roveren** `rover` (was Lyd-labyrinten) | Drive across a grid where tiles use or charge the battery. Reach the station with exactly the right charge | Plus and minus to 20 and 100, then doubling and halving tiles |
| **Hvelvet** `vault` (new) | Find a 3-digit code from symbol clues, such as the digits add up to 12. After a try, each clue lights up if it was met | Place value, odd and even, doubles, then tables, larger and smaller |
| **Tallfiske** `fishing` (was Ordfiske) | The harbour orders exactly 24 kg. Pick fish by weight on the sonar, put wrong ones back. One tap per catch | Sums to 20 and 100, then 5 boxes of 6 kg, then only multiples of 4 |
| **Slanger og stiger** `snakes-and-ladders` | For two, or against the computer. Roll two dice, choose plus or minus, and tap the square you land on. Every row runs left to right, so +10 is straight up | Plus and minus on the hundred board, then times |
| **Tårnet** `tower` (new, goo style) | Order struts within a budget, build to a target height with real physics, sell what is left | Quantity × price, what remains. It has the least maths, so it comes last |

## Maths engine

One module makes tasks for all games. It remembers per fact (such as 7 × 8) how
well it sticks, and mixes new, difficult and easy ones. It starts with plus and
minus within 20, then 100. Tables and numbers to 1000 open as the earlier ones
stick, or when an adult turns them on. A solved problem pays the same whether or
not there were mistakes on the way.

## For voksne

A small page for adults: switch topics on and off, see what sticks, and save
progress to a file for another device.
