[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/nuraliana/sleepy-grove-47/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/nuraliana/sleepy-grove-47/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Word Grove

A crossword garden you grow yourself. Ten rounds, seven fresh letter tiles
a round, one word planted per round — and every word after the first must
cross a word already growing. Crossings are the crop: each shared letter
pays +8, and every cross-word your placement completes pays its letters too.
The clever play is not the longest word you can spell, but the word that
threads through the most words already growing.

## The garden

- **11×11 plot** with a gold middle cell: the first word must grow through it.
- **7 fresh tiles every round** — click a tile or type its letter.
- **10 rounds**, then the harvest: total score, words planted, crossings,
  longest word, best crossing, and points per word — plus a mini-map of the
  whole garden with the longest word picked out in gold.
- **Scoring**: letter points (rare letters pay more: Q/Z 10, J/X 8), **+8 per
  crossing**, +2 per letter past 4 letters, +5 for the first word, and the
  letters of any cross-words you complete.
- **Rules that bite**: words touch only by crossing — never end-to-end — and
  every word formed across your word must be a real word too.

## Controls

| Key | Action |
| --- | --- |
| Click a plot cell | Set where the word starts |
| A–Z / click tiles | Type letters |
| Enter | Plant word |
| Backspace | Undo a letter |
| Tab | Flip across / down |
| Esc | Clear |

Buttons do the same: Direction, Plant word, Clear, Pass round.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no libraries, no network requests: `game/` is static files only.

## Screenshots

`shots.json` lists the three scenes (`?shot=start|play|end`, seed 1),
taken by `capture.mjs` with Playwright Chromium at 1280×800. The cover
(`1-howto.jpg`) shows the how-to-play screen with the rules and the twist,
`2-play.jpg` a round in progress with a ghost preview, and `3-end.jpg` the
harvest after round 10 — the autopilot plants 10/10 rounds with 12 crossings.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored `vendor/makefun-game.ts` library.

## License

MIT — see [LICENSE](LICENSE).
