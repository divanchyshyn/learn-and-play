# To go on with the rework

Never merged. It holds what the coordinating session had beside the repository, so that another one can go on. The state is in `docs/PLAN.md` on `main`, and in `HANDOFF.md` on each open branch.

- `briefs/common.md` and the brief of each piece: what every builder was given. Left: `balance.md`, `review-looks.md`, `review-code.md`.
- `notes.md`: what was noticed on the way and is to be looked at in the last two pieces.
- `scripts/land.sh <pull request> <commit that was read>`: brings it up to date with `main`, waits for the checks and merges when all are green.
- `scripts/make.py "<names of the games>"`: makes the trial page from `dist-demo/index.html` (`npm run build:demo`). `look.cjs <width>x<height>`, `two.cjs` and `snakes.cjs` open it. `off.config.mjs`: a Playwright config for a machine with Chromium in `/opt/pw-browsers`.
- The paths in the scripts are those of that session's scratch folder: change them.
