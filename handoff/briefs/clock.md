# Piece 11: Fergeklokka, `src/games/clock/` (topic for time)

**The scene.** A ferry quay with a big station clock on a post (enamelled face, steel rim, real hands with a shadow), the ferry, the ramp, cars that wait, and a board with departures.
The light follows the time that is set: morning, midday, evening. The player turns the hands: drags the minute hand, and the hour hand follows as on a real clock, or uses buttons for
one hour and for the smallest step at this stage (30, 15, 5, 1 minutes). When it is right, the barrier opens and the ferry goes.

**The tasks**, chosen with `choosePractice` among the skills that are open:
- `hours`, `halfHours` (stage 1): "klokka 4", "halv 4" / "4 o'clock", "half past 3".
- `quarterHours` (2): "kvart over 7", "kvart på 8" / "a quarter past 7", "a quarter to 8".
- `minutes` (3): "ti over 5", "fem på halv 6", "ti over halv 6" / "ten past 5", "twenty-five past 5", "twenty to 6". Five-minute steps first, and then digital 17:25.
- `duration` (4): "Ferja går klokka 14:20. Overfarten tar 35 minutter. Når er den framme?" in very few words, mostly as a picture: departure board, an arrow with "35 min", and
  an empty clock. Also how long until. Cross a whole hour only later.

**Language.** *Halv fire* is half past three: this is the trap between the two languages and **tested for all 144 five-minute times in both**. Write the words for every five minutes in Norwegian as people say them:
"fem over 3, ti over 3, kvart over 3, ti på halv 4, fem på halv 4, halv 4, fem over halv 4, ti over halv 4, kvart på 4, ti på 4, fem på 4". The voice reads the words, not the digits.

**A miss:** the ferry is not there, or has left: an empty quay, and the board stays. The clock keeps what the player set. The help: the hour hand's sector is drawn (between 3 and 4), or for minutes the face gets
its minute numbers around the rim. Halv: half the face is shaded, with the next hour lit. The last miss: the hands are turned there slowly, while it is read aloud.

**Blind hit.** The clock starts at a time far from the answer, and where it starts tells nothing. Whole hours alone would be 1 in 12: fine.
