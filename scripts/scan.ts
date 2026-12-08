// Daily job (GitHub Actions): writes public/data.json, the snapshot the app shows instantly on open.
import { writeFileSync } from 'node:fs';
import { runScan } from '../src/lib/scan.js';

const data = await runScan(10);
writeFileSync(new URL('../public/data.json', import.meta.url), JSON.stringify(data));
const take = data.breakouts.filter((b) => b.verdict === 'Take').length;
console.log(`${data.meta.date}: scanned ${data.meta.scanned}, breakouts ${data.breakouts.length} (take ${take}), near ${data.near.length}, missed ${data.missed.length}`);
