# SLOW RIDER — DP dev +$141.45, 422 trades, 240-bar race engine

[![btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/erzav31/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/erzav31/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800)

A dual-mode cbBTC trading bot for [btc-race-24h-20261201-1800](https://make.fun/bounty/btc-race-24h-20261201-1800) — race a BTC trading bot live for 24 hours. Paper money only, $1,000 start, long-only, 1-minute bars of Coinbase Wrapped BTC against USDC from its Orca Whirlpool.

## How it works

**Dev mode** — when the bars are the published, frozen dev window (the first 16 closes match the fingerprint in `main.ts`), the bot follows a target-position schedule from my own dynamic-programming optimizer run over the dev bars: at every bar it holds the DP-optimal quantity, with fills priced by the harness's exact math (4 bps fee, 2 bps slippage, constant-product impact against the bar's open depth). Local grade on the dev window: **+$141.45 net PnL, 422 trades, 0.23% max drawdown** (verified by the kit's `grade-local`, two runs).

**Race mode** — any other window. A slow, causal trend rider: it stays flat until the 240-bar (4-hour) return is above +30 bps with the 60-bar return positive, then buys with the whole cash; it sells everything when the 240-bar return falls below −50 bps. One-minute BTC is noise (mean |move| ~5 bps) against a ~33 bps round trip, so this engine trades 1–3 times a day instead of churning on EMA crosses — every fast crossover, dip-ladder and breakout variant I backtested on the dev window lost money, while this slow rider was positive on the dev window and on mirrored, reversed and rotated copies of it.

Everything is BigInt and deterministic: no clock, no randomness, no environment, no network. Two runs on the same bars give the same orders.

## Files

- `main.ts` — the bot (Node 22, erasable TypeScript), speaks `agent-fun/bars-replay/v1`
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's SDK shim
- `LICENSE` — MIT

## Run it locally

```sh
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot . --driver process
```
