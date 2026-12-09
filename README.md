# Token Launch Radar

[![make.fun](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/c65cc/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/c65cc/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A [make.fun](https://make.fun/bounty/token-radar-01) entry for **Build the best token launch radar**: protocols whose DefiLlama record carries no token yet, ranked by what a token would be worth if the record stayed as it is — with a farm plan for each one.

## The board

`main.ts` reads the sealed snapshot (`/input/snapshot.json`), ranks every plausible pre-token protocol, and writes the entry's outputs: `board.json`, `data.js`, `dashboard/` and `screenshots/`, plus the `dossier.json` the judge reads.

- **178 protocols ranked** — all 40 on the snapshot's watchlist, plus 138 early finds below the $50M floor that pass the same screen (no wrapped, staked or bridged product of a token that already trades; no exchange; no versioned pool).
- **Implied value** comes only from the snapshot's own figures: `TVL × 0.30`, adjusted by 7-day growth (rises gain 0.6% per point, falls cost 1.2% per point, clamped to −50%…+100%), by age (0.70 + up to 0.30 over 4 years), by chain breadth (+3% per extra chain, up to 5), and damped ×0.90 when a week moves more than 60%. Rank 1 is the most valuable: Steakhouse Financial at $750.8M.
- **Farm plans** give six concrete steps per protocol — action, cost and time — derived from its category, chains, TVL and age. Never pay a fee to claim an airdrop; claim only from a link the protocol itself publishes.
- **Already trading** protocols are shown separately at their market's own value, never ranked: the board says what a token would be worth, not whether or when one is issued.

## Run it

Node.js 22.18 or later, standard library only, no network:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

The program runs twice in the grader and both runs must write the same bytes, so nothing here reads the clock, the network or a random source.

## Files

- `main.ts` — the entry program: snapshot in, board and dossier out.
- `lib/model.ts` — the value model (`radar-2`), the board builder and the farm plans.
- `dashboard/` — the static page: sortable, filterable board, a detail view per protocol, and the already-trading table. No network, no framework.
- `screenshots/` — the board, a protocol's detail view and a filtered view.
- `vendor/makefun-board.ts` — make.fun's dashboard-dossier library, vendored.

## License

MIT. See [LICENSE](LICENSE).
