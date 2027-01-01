# Learn and play

Small browser games for children, at <https://play2learn.divanchyshyn.com/>.
The site is static: no server, no database, no accounts.

Six games practise maths in a 3D harbour and pay kroner. In the Workshop the
kroner become a tugboat, a drone, a submarine, a seaplane and a rocket. The app can
be installed, and works offline after one visit. See
[`docs/PRODUCT.md`](./docs/PRODUCT.md) for what it is and
[`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for how to build a game.

Only AI maintains the code, so it puts performance before readability. The rules for
that, and for everything else, are in [`AGENTS.md`](./AGENTS.md).

## Addresses

| Address | What is there |
| --- | --- |
| `/` | Basen, the way in to everything |
| `/workshop/` | Verkstedet |
| `/games/<slug>/` | A game, one per folder in `src/games/` |
| `/grown-ups/` | For voksne |
| `/dev/` | Every shared part. Only in development |

Addresses of the old games lead to what replaces them (`public/_redirects`).

## Run it

```sh
npm ci
npm run dev
```

Open the address Vite prints.

## Checks

```sh
npm run lint
npm run typecheck
npm run test
npm run build
npx playwright install chromium   # once per computer
npm run test:e2e
```

`npm run build:demo` puts the whole app into `dist-demo/index.html`. That one
file loads nothing, so it can be tried on a phone. There and in development, a
**+50** button gives kroner.

## Release

Merging to `main` publishes nothing. To release:

1. In GitHub, open **Actions**, choose **Deploy Cloudflare Workers** and press
   **Run workflow** on `main`.
2. When lint, types, tests and build have passed, approve the deploy to
   `cloudflare-production`.
