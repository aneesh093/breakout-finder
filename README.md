# Breakout Finder

An installable phone app (React + Vite + Tailwind PWA, same setup as Expense-Tracker-v2) that lists breakout stocks
from the Nifty 100, Midcap 150 and Smallcap 250 with entry, stop-loss, targets and position size.

- **Daily scan:** GitHub Actions runs `npm run scan` every weekday at 4:05 PM IST (backups 5:47 PM and 8:13 PM) and commits `public/data.json`.
- **Update button:** calls `/api/scan` (a Vercel serverless function) which downloads the latest prices and runs the same scan live, cached for 5 minutes.
- **Scan rules:** `src/lib/scan.ts`. Stop-loss 5% large, 7% mid, 8% small cap; Target 1 = 2R, Target 2 = 3R or the 52-week high.
- **Stock list:** `src/lib/universe.ts` (update when NSE rebalances, March and September).

Develop: `npm install`, `npm run dev`. Deploy: import this repo in Vercel (framework preset Vite).

Not investment advice. Prices come from Yahoo Finance and may be delayed or wrong.
