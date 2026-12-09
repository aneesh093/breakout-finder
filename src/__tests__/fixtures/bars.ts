import type { Bar } from '../../lib/scan';
/** Deterministic demo series: a slow uptrend with swings, then a base and a volume breakout on the last day. */
export function demoBars(breakout = true): Bar[] {
    const out: Bar[] = []; let p = 400; let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    for (let i = 0; i < 300; i++) {
        const drift = i < 250 ? 0.0012 + 0.012 * Math.sin(i / 9) : 0.006 * Math.sin(i / 4);
        p = p * (1 + drift + rnd() * 0.012);
        out.push({ t: 1760000000 + i * 86400, h: p * 1.01, l: p * 0.99, c: p, v: 500000 });
    }
    if (breakout) { const hi = Math.max(...out.slice(-21, -1).map((b) => b.c)); const c = hi * 1.02; out[299] = { t: out[299].t, h: c * 1.003, l: hi * 0.99, c, v: 1500000 }; }
    return out;
}
