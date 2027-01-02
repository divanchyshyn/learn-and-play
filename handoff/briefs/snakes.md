# Piece 3: Slanger og stiger (`claude/learning-snakes`), only `src/games/snakes-and-ladders/` and its browser test

Today two dice are thrown, the player chooses a sign for each and presses a square, and a wrong press is free, says how far off it is, and can be repeated. So pressing around the board always works.

- **One die at a time.** The die lies there with its number. The player chooses + or − (a real choice: a ladder or a snake may wait on either side), and then **places the flag** on
  the square where the vehicle ends up. Moving the flag is free until "drive" is pressed. When the board has large numbers, the die becomes a crate with a number: 12, 20, 35.
  Think about whether the second die of the turn comes after the first, or the turn passes: keep the turns short, and the game at about the same length as today.
- **Two tries.** First miss: nothing drives; the vehicle revs and stands still. The help draws the way for the whole tens (or to the next whole ten when the step is small) on the board itself, and leaves the
  rest to be counted on. Second miss: the vehicle drives by itself, square by square or ten by ten, with each number lit and read if the voice is on, and stops on the right square. Then the turn passes.
- **A ladder works only when the flag was right** at the first or second try. If the game had to show it, the ladder stays locked this time, and that is seen (a chain, a red lamp). A snake
  always works. Landing on neither is just a square.
- **The computer adjusts** so that one who thinks (85 % right) wins about two of three, one who struggles (55 %) about half, and one who only clicks seldom (under 1 in 5). It adjusts by its own
  luck or carelessness, never by making the player lose what was won. Today: `0.3 + level * 0.05`. Simulate it, and keep the simulation as a test.
- Two players on one device follow the same rules, and each has their own tries.
- Boards: small ones show all numbers, later ones hide some of them (only every fifth, then only the tens), so that the place has to be thought out and not read. Say in the pull request what comes at which level.
- Pressing squares must not become a hunt: after a press the square shows the flag, and nothing about right or wrong, until "drive".
- Blind hit at the first try: under 1 in 10, counting only sensible squares (within reach of the die).

Look at how the camera and the board work on a phone: each square must be easy to press. If the board is too small for that, change the camera or let the flag be dragged with a large number shown above the finger.

- **Shorter matches:** a shift ends a job here with the end of a match, so a match is about 6 to 8 turns for the player, 4 to 5 minutes at most, at every level. `solveTask` is called for each turn and `nextTask()` after the match.
