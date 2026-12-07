# Breakout Finder

A simple app that lists breakout stocks from the Nifty 100, Midcap 150 and Smallcap 250 with entry, stop-loss and targets.
GitHub runs the scan every weekday at 4:05 PM IST (`.github/workflows/scan.yml`) and publishes `docs/index.html` with GitHub Pages.

- Run a scan by hand: Actions tab → "Daily breakout scan" → Run workflow.
- Scan rules and levels: `scanner/scan.py` and `scanner/build.py`. Stop-loss: 5% large, 7% mid, 8% small cap; Target 1 = 2R, Target 2 = 3R or the 52-week high.
- Stock list: `scanner/universe.json` (update when NSE rebalances the indices, in March and September).

Not investment advice. Prices come from Yahoo Finance and may be delayed or wrong.
