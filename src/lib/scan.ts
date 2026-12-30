// Breakout scan of Nifty 100 + Midcap 150 + Smallcap 250 (India) or the S&P 500 (US).
// Shared by the live server function (api/scan.ts) and the daily job (scripts/scan.ts).
import universe from './universe.js';
import universeUs from './universe-us.js';
import { MARKETS, marketDate, marketMinutes, marketOf, yahooSymbol, type Market } from './market.js';
import type { Breakout, Cap, Missed, Near, ScanData, Support } from './types.js';

export type Bar = { t: number; h: number; l: number; c: number; v: number };
type Metrics = {
    d: string; C: number; chg: number; hi20: number; hi52: number; volX: number; adv: number;
    s20: number; s50: number; s200: number; s200p: number; rsi: number; cp: number; r21: number; r5: number;
    L: number; prevC: number; swingLow: number; hi20h: number;
};

const UNIVERSE = { IN: universe, US: universeUs };
export const INFO = new Map([...universe, ...universeUs].map(([s, name, sector, cap]) => [s, { name, sector, cap }]));
export const SL_PCT: Record<Cap, number> = { L: 0.05, M: 0.07, S: 0.08 };
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function fetchBars(symbol: string): Promise<Bar[] | null> {
    const now = Math.floor(Date.now() / 1000);
    const from = now - 420 * 86400;
    for (let attempt = 0; attempt < 3; attempt++) {
        const host = attempt === 1 ? 'query2' : 'query1';
        try {
            const r = await fetch(
                `https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${from}&period2=${now + 86400}&interval=1d`,
                { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', Accept: 'application/json' } },
            );
            if (r.ok) {
                const j = (await r.json()) as any; // eslint-disable-line @typescript-eslint/no-explicit-any
                const res = j?.chart?.result?.[0];
                const q = res?.indicators?.quote?.[0];
                if (!res?.timestamp || !q) return null;
                const bars: Bar[] = [];
                res.timestamp.forEach((t: number, i: number) => {
                    if (q.close[i] != null && q.high[i] != null && q.low[i] != null) bars.push({ t, h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] || 0 });
                });
                return bars;
            }
            if (r.status === 404) return null;
        } catch { /* retry */ }
        await new Promise((res) => setTimeout(res, 400 * (attempt + 1)));
    }
    return null;
}

export const sma = (a: number[], n: number, end: number) => { let s = 0; for (let i = end - n + 1; i <= end; i++) s += a[i]; return s / n; };

export function rsi14(closes: number[]): number {
    const c = closes.slice(-120);
    let g = 0, l = 0;
    for (let i = 1; i <= 14; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; }
    g /= 14; l /= 14;
    for (let i = 15; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * 13 + Math.max(d, 0)) / 14; l = (l * 13 + Math.max(-d, 0)) / 14; }
    return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}

function metrics(b: Bar[], m: Market): Metrics | null {
    const n = b.length - 1;
    if (n < 225) return null;
    const c = b.map((x) => x.c), h = b.map((x) => x.h), v = b.map((x) => x.v);
    const C = c[n], H = h[n], L = b[n].l, V = v[n];
    const av20 = v.slice(n - 20, n).reduce((a, x) => a + x, 0) / 20;
    const adv = b.slice(n - 20, n).reduce((a, x) => a + x.c * x.v, 0) / 20 / MARKETS[m].advUnit;
    return {
        d: marketDate(b[n].t * 1000, m),
        C: r2(C), chg: r2((C / c[n - 1] - 1) * 100),
        hi20: r2(Math.max(...c.slice(n - 20, n))), hi52: r2(Math.max(...h.slice(Math.max(0, n - 250), n))),
        volX: av20 ? r2(V / av20) : 0, adv: Math.round(adv * 10) / 10,
        s20: sma(c, 20, n), s50: sma(c, 50, n), s200: sma(c, 200, n), s200p: sma(c, 200, n - 20),
        rsi: Math.round(rsi14(c) * 10) / 10, cp: H > L ? r2((C - L) / (H - L)) : 1,
        r21: r2((C / c[n - 21] - 1) * 100), r5: r2((C / c[n - 5] - 1) * 100),
        L: r2(L), prevC: c[n - 1], swingLow: r2(Math.min(...b.slice(n - 30, n - 3).map((x) => x.l))), hi20h: r2(Math.max(...h.slice(n - 20, n))),
    };
}

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
    const out: R[] = new Array(items.length);
    let i = 0;
    await Promise.all(Array.from({ length: size }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
    return out;
}

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const fmtIn = (m: Market) => (n: number) => MARKETS[m].cur + n.toLocaleString(MARKETS[m].locale, { maximumFractionDigits: 2 });

/**
 * Pullback to support in an uptrend: today's low touched the 20/50/200-DMA or the recent swing low (within 1.5%)
 * and the close held above it (no more than 3% above), after a 3-15% pullback from the 20-day high, RSI 35-60.
 * "Bounce" = closed up on the day in the upper half of its range.
 */
function supportSetup(sym: string, name: string, sector: string, x: Metrics & { cap: Cap }, ss: Breakout['strength']): Support | null {
    const fmt = fmtIn(marketOf(sym));
    const uptrend = x.C > x.s200 && (x.s50 > x.s200 || x.s200 >= x.s200p);
    if (!uptrend) return null;
    const pullback = (1 - x.C / x.hi20h) * 100;
    if (pullback < 3 || pullback > 15 || x.rsi < 35 || x.rsi > 60) return null;
    const levels: [Support['supportType'], number][] = [['20-DMA', x.s20], ['50-DMA', x.s50], ['200-DMA', x.s200], ['Swing low', x.swingLow]];
    const held = levels.filter(([, v]) => x.L <= v * 1.015 && x.C >= v * 0.995 && x.C <= v * 1.03).sort((a, b) => b[1] - a[1]);
    if (!held.length) return null;
    const [supportType, lvl] = held[0];
    const level = r2(lvl);
    const bounce = x.C > x.prevC && x.cp >= 0.5;
    const p = SL_PCT[x.cap], sl = r2(x.C * (1 - p)), risk = x.C - sl;
    const t1 = r2(x.C + 2 * risk), res = x.hi52;
    const valid = res >= t1;
    const t2 = r2(Math.min(x.C + 3 * risk, Math.max(res, t1)));
    let verdict: Support['verdict'] = 'Take', note: string;
    if (!valid) { verdict = 'Watch'; note = `52-week high ${fmt(res)} sits below Target 1, so the 1:2 rule fails.`; }
    else if (!bounce) { verdict = 'Watch'; note = `Holding the ${supportType} but no bounce yet. Wait for a green close in the top half of the day's range.`; }
    else note = `Bounced off the ${supportType} (${fmt(level)}) with a green close.`;
    const supGap = ((x.C - level) / x.C) * 100;
    if (supGap < p * 100) note += ` A close below ${fmt(level)} would also break support, before the ${Math.round(p * 100)}% stop.`;
    const rank = { '50-DMA': 1.5, '200-DMA': 1.5, 'Swing low': 1, '20-DMA': 0.75 }[supportType];
    const score = rank + { Leading: 1.5, Neutral: 0.75, Lagging: 0 }[ss] + (bounce ? 1.5 : 0) + (valid ? 2 : 0) + (x.cap === 'M' ? 0.3 : 0) + Math.min(x.volX, 2) * 0.5;
    return { sym, name, sector, cap: x.cap, close: x.C, chg: x.chg, supportType, support: level, aboveSupport: r2(supGap), pullback: r2(pullback), rsi: x.rsi, bounce, entry: x.C, sl, slPct: p * 100, t1, t2, res, valid, verdict, note, score: r2(score) };
}

export async function runScan(concurrency = 12, market: Market = 'IN'): Promise<ScanData> {
    const K = MARKETS[market], U = UNIVERSE[market], fmt = fmtIn(market);
    const tickers = [...U.map(([s]) => yahooSymbol(s)), K.index, K.index2];
    const bars = await pool(tickers, concurrency, fetchBars);
    const raw = new Map(tickers.map((t, i) => [t, bars[i]]));
    const M = new Map<string, Metrics & { cap: Cap }>();
    for (const [s, , , cap] of U) {
        const b = raw.get(yahooSymbol(s));
        const m = b ? metrics(b, market) : null;
        if (m) M.set(s, { ...m, cap });
    }
    if (M.size < 100) throw new Error(`Only ${M.size} stocks downloaded`);

    // Most common last-bar date = the scan date (stocks that didn't trade that day are skipped)
    const count = new Map<string, number>();
    for (const x of M.values()) count.set(x.d, (count.get(x.d) || 0) + 1);
    const date = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];

    // Sector strength: median 1-month return per sector
    const bySector = new Map<string, number[]>();
    for (const [s, x] of M) { const sec = INFO.get(s)!.sector; bySector.set(sec, [...(bySector.get(sec) || []), x.r21]); }
    const sr = [...bySector.entries()].filter(([, a]) => a.length >= 3).map(([k, a]) => [k, r2(median(a))] as [string, number]).sort((a, b) => b[1] - a[1]);
    const lead = new Set(sr.slice(0, K.sectorRank).map((x) => x[0])), lag = new Set(sr.slice(-K.sectorRank).map((x) => x[0]));
    const strength = (sec: string) => (lead.has(sec) ? 'Leading' : lag.has(sec) ? 'Lagging' : 'Neutral') as Breakout['strength'];

    const breakouts: Breakout[] = [], near: Near[] = [], missed: Missed[] = [], support: Support[] = [];
    for (const [s, x] of M) {
        if (x.d !== date) continue;
        if (x.adv < K.minAdv[x.cap]) continue;
        const { name, sector } = INFO.get(s)!;
        const sup = supportSetup(s, name, sector, x, strength(sector));
        if (sup) support.push(sup);
        const trend = x.C > x.s50 && (x.s50 > x.s200 || x.s200 >= x.s200p * 0.995);
        if (!trend) continue;
        const major = x.C > x.hi52, st = x.C > x.hi20;
        if (major || st) {
            const level = major ? x.hi52 : x.hi20;
            const ext = r2((x.C / level - 1) * 100);
            if (!(x.volX >= 1.5 && x.cp >= 0.667 && x.rsi >= 55)) continue;
            if (ext > 4) { missed.push({ sym: s, name, sector, cap: x.cap, close: x.C, level, ext, volx: x.volX, rsi: x.rsi }); continue; }
            const p = SL_PCT[x.cap], sl = r2(x.C * (1 - p)), risk = x.C - sl;
            const t1 = r2(x.C + 2 * risk); let t2 = r2(x.C + 3 * risk);
            const type = major ? '52W' : '20D';
            const res = type === '20D' && x.hi52 > x.C ? x.hi52 : null;
            const valid = !(res !== null && res < t1);
            if (res !== null && valid) t2 = r2(Math.min(t2, res));
            const ss = strength(sector);
            let verdict: Breakout['verdict'], note: string;
            if (!valid) { verdict = 'Watch'; note = `52-week high ${fmt(res!)} sits below Target 1, so the 1:2 rule fails. Wait for a close above it.`; }
            else if (x.rsi > 75) { verdict = 'Watch'; note = 'RSI above 75: extended. Wait for a pause or small pullback.'; }
            else { verdict = 'Take'; note = 'Passes every filter.' + (type === '52W' ? ' No overhead resistance (fresh 52-week high).' : ` Next resistance ${fmt(res!)} (52-week high) is above Target 1.`); }
            const score = Math.min(x.volX, 4) + { Leading: 1.5, Neutral: 0.75, Lagging: 0 }[ss] + (type === '52W' ? 1.5 : Math.max(0, 1.5 - (x.hi52 / x.C - 1) * 10)) + (valid ? 2 : 0) + (x.cap === 'M' ? 0.3 : 0);
            breakouts.push({ sym: s, name, sector, strength: ss, cap: x.cap, close: x.C, chg: x.chg, type, level, ext, volx: x.volX, rsi: x.rsi, closepos: x.cp, adv: x.adv, entry: x.C, entryLo: level, sl, slPct: p * 100, t1, t2, res, valid, verdict, note, score: r2(score) });
        } else {
            const d20 = (x.hi20 / x.C - 1) * 100, d52 = (x.hi52 / x.C - 1) * 100;
            const u52 = d52 <= 2, dist = u52 ? d52 : d20;
            if (dist <= 2) near.push({ sym: s, name, sector, cap: x.cap, close: x.C, trigType: u52 ? '52W' : '20D', trigger: u52 ? x.hi52 : x.hi20, dist: r2(dist) });
        }
    }
    breakouts.sort((a, b) => Number(a.verdict !== 'Take') - Number(b.verdict !== 'Take') || b.score - a.score);
    near.sort((a, b) => a.dist - b.dist);
    support.sort((a, b) => Number(a.verdict !== 'Take') - Number(b.verdict !== 'Take') || b.score - a.score);

    // Market context
    const now = Date.now(), mins = marketMinutes(now, market);
    const provisional = date === marketDate(now, market) && mins >= K.open && mins < K.close;
    const idx = (t: string) => { const b = raw.get(t); return b ? metrics(b, market) : null; };
    const nifty = idx(K.index), mid = idx(K.index2);
    const whole = (n: number) => Math.round(n).toLocaleString(K.locale);
    const pos = (x: Metrics) => (x.C > x.s20 && x.C > x.s50 ? 'above' : x.C < x.s20 && x.C < x.s50 ? 'below' : 'mixed against');
    const all = [...M.values()];
    let summary = '';
    if (nifty && mid) {
        summary = `${K.indexName} ${provisional ? 'is at' : 'closed at'} ${whole(nifty.C)}, ${pos(nifty)} its 20-DMA (${whole(nifty.s20)}) and 50-DMA (${whole(nifty.s50)}); ${nifty.r21 > 0 ? '+' : ''}${nifty.r21.toFixed(1)}% over the past month and ${nifty.r5 > 0 ? '+' : ''}${nifty.r5.toFixed(1)}% this week. ${K.index2Name} is ${pos(mid)} both averages. ${all.filter((x) => x.C > x.s50).length} of ${all.length} stocks are above their 50-DMA.`;
        if (pos(nifty) === 'below') summary += ' Breakouts fail more often when the market is below these averages.';
    }
    if (provisional) summary = `Market is open, so these are live prices and the list can change by the ${K.closeText}. ` + summary;

    return {
        meta: {
            date, generated: new Date().toISOString(), provisional, scanned: M.size, universe: U.length,
            source: K.source, market: summary, indexName: K.indexName,
            lead: sr.slice(0, 3), lag: sr.slice(-3),
            nifty: nifty ? { close: nifty.C, chg: nifty.chg, above20: nifty.C > nifty.s20, above50: nifty.C > nifty.s50, r21: nifty.r21 } : undefined,
            breadth: { above50: all.filter((x) => x.C > x.s50).length, total: all.length },
        },
        breakouts, near, missed, support,
    };
}
