# Handoff: reading all code for real faults

Branch `claude/learning-review-code`, `origin/main` is merged in up to `69fb7c6`. Remove this file in the last commit before the pull request.

## Fixed, each with a test
- The last answer of a job was lost for the shift when leaving while the scene showed it (`src/games/tries.ts`).
- An answer was lost when the page was closed or put away while it was shown (`src/games/tries.ts`).
- A page that had slept wrote its old save over a newer one (`src/progress/store.ts`).
- With full storage, everything earned since was thrown away after a minute (`src/progress/store.ts`).
- Enter held down spent both tries (`src/app/useHeldKeys.ts`, e2e in `fishing.spec.ts`).
- A second press spent the last try on the same beams or fish (bridge, fishing).
- Signals made the whole harbour and a new canvas for each task; the sonar kept one texture per task (`e2e/3d.spec.ts`, "keeps the picture from task to task").
- Words and exports that nothing used are removed (sonar, stack, vault, grown-ups).

## Found, not fixed
- A damaged save while storage is also full: the copy for rescue fails in silence, and the save is then written over. Very narrow.
- Bridge, early "equal" tasks with doubling only: the shortest beam times two is right in about half. Few tasks (about 5 %).

## Read or tried, in order
- Every game's tasks against a second way to work them out, in both languages; help never holds the answer, 10 is never a choice.
- All loads in snakes and ladders, 474,000 of them.
- Saves from before the rework, and from three places in the middle of it.
- 100 tasks in a row without 3D, and 9 to 24 with 3D: memory and graphics objects level off.
- `maths`, `teach`, `shift`, `progress`, `app`, `games`, `grown-ups`, `base`, the changes in `workshop`, `driving` and `three`, and the words.

## Left, in order
1. Check for anything about a person, secrets, requests to other addresses, new dependencies.
2. Merge `origin/main` if it moved, lint, types, touched tests, push.
3. Remove this file, open the pull request, wait for its checks.
