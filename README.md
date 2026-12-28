# Learn and play

Small browser games for children, at <https://play2learn.divanchyshyn.com/>.
The site is static: no server, no database, no accounts.

The games are being rebuilt around maths. See [`docs/PRODUCT.md`](./docs/PRODUCT.md).

## Games

| Game | Address | What you do |
| --- | --- | --- |
| Butikken | `/games/shop/` | Buy goods and work out the sum or the change |
| Slanger og stiger | `/games/snakes-and-ladders/` | Read Norwegian words on a snakes and ladders board |
| Lyd-labyrinten | `/games/sound-labyrinth/` | Walk a maze and spell words to open doors |
| Ordfiske | `/games/word-fishing/` | Catch words and sort them into crates |

## Run it

```sh
npm ci
npm run dev
```

Open the address Vite prints.

## Checks

```sh
npm run lint
npm run test
npm run build
npm run preview   # serve the built site
```

## Release

Merging to `main` publishes nothing. To release:

1. In GitHub, open **Actions**, choose **Deploy Cloudflare Workers** and press
   **Run workflow** on `main`.
2. When lint, tests and build have passed, approve the deploy to
   `cloudflare-production`.
