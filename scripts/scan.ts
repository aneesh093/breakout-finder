// Daily job (GitHub Actions): writes the snapshot the app shows instantly on open.
// "npm run scan" writes public/data.json (India); "npm run scan -- US" writes public/data-us.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { MARKETS } from '../src/lib/market.js';
import { runScan } from '../src/lib/scan.js';
import type { ScanData } from '../src/lib/types.js';

const market = process.argv[2]?.toUpperCase() === 'US' ? 'US' : 'IN';
const file = new URL('../public' + MARKETS[market].dataUrl, import.meta.url);
const data = await runScan(10, market);
const old = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as ScanData) : null;
if (old && old.meta.date > data.meta.date) {
    // Yahoo sometimes blanks the latest session overnight; a late run must not replace a newer scan with an older day
    console.log(`Kept the ${old.meta.date} scan: this run only got prices up to ${data.meta.date}`);
} else {
    writeFileSync(file, JSON.stringify(data));
    const take = data.breakouts.filter((b) => b.verdict === 'Take').length;
    console.log(`${market} ${data.meta.date}: scanned ${data.meta.scanned}, breakouts ${data.breakouts.length} (take ${take}), near ${data.near.length}, missed ${data.missed.length}`);
}
