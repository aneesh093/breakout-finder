// Full single-stock analysis for the watchlist: support, resistance, trend and a trade plan.
// Uses the same rules as the scan (fixed % stop by cap, T1 = 2R, T2 = 3R or resistance, 1:2 rule).
import { INFO, SL_PCT, fetchBars, rsi14, sma, type Bar } from './scan.js';
import { MARKETS, advFmt, marketDate, marketOf, yahooSymbol } from './market.js';
import type { Cap, Level, StockAnalysis } from './types.js';

const r2 = (n: number) => Math.round(n * 100) / 100;
const pct = (a: number, b: number) => r2((a / b - 1) * 100);

/** Swing highs or lows: a bar that is the extreme of the 5 bars on each side. Close levels are merged. */
function pivots(b: Bar[], kind: 'h' | 'l', from: number, to: number) {
    const out: { price: number; i: number }[] = [];
    for (let i = Math.max(5, from); i <= to - 5; i++) {
        const v = b[i][kind];
        let ok = true;
        for (let k = i - 5; k <= i + 5 && ok; k++) if (k !== i && (kind === 'h' ? b[k].h > v : b[k].l < v)) ok = false;
        if (ok) out.push({ price: v, i });
    }
    // cluster within 1.5%
    const sorted = [...out].sort((a, b2) => a.price - b2.price);
    const groups: { price: number; touches: number; last: number }[] = [];
    for (const p of sorted) {
        const g = groups[groups.length - 1];
        if (g && p.price <= g.price * 1.015) { g.price = (g.price * g.touches + p.price) / (g.touches + 1); g.touches++; g.last = Math.max(g.last, p.i); }
        else groups.push({ price: p.price, touches: 1, last: p.i });
    }
    return groups;
}

export function analyseBars(sym: string, info: { name: string; sector: string; cap: Cap }, b: Bar[]): StockAnalysis | null {
    const n = b.length - 1;
    if (n < 210) return null;
    const mkt = marketOf(sym), K = MARKETS[mkt], cur = K.cur;
    const c = b.map((x) => x.c), v = b.map((x) => x.v);
    const C = c[n], H = b[n].h, L = b[n].l;
    const s20 = sma(c, 20, n), s50 = sma(c, 50, n), s200 = sma(c, 200, n), s200p = sma(c, 200, n - 20);
    const yr = b.slice(Math.max(0, n - 250), n + 1);
    const hi52 = Math.max(...yr.map((x) => x.h)), lo52 = Math.min(...yr.map((x) => x.l));
    const hi20 = Math.max(...c.slice(n - 20, n)), hi52c = Math.max(...b.slice(Math.max(0, n - 250), n).map((x) => x.h));
    const av20 = v.slice(n - 20, n).reduce((a, x) => a + x, 0) / 20;
    const volx = av20 ? r2(v[n] / av20) : 0;
    const adv = Math.round((b.slice(n - 20, n).reduce((a, x) => a + x.c * x.v, 0) / 20 / K.advUnit) * 10) / 10;
    const rsi = Math.round(rsi14(c) * 10) / 10;
    const cp = H > L ? (C - L) / (H - L) : 1;
    const rising200 = s200 >= s200p;
    const up = C > s50 && (s50 > s200 || s200 >= s200p * 0.995);
    const down = C < s200 && s50 < s200;
    const trend: StockAnalysis['trend'] = up && C > s200 ? 'Uptrend' : down ? 'Downtrend' : 'Sideways';

    // Levels from the last year of swings, plus the moving averages and 52-week extremes
    const lows = pivots(b, 'l', n - 250, n), highs = pivots(b, 'h', n - 250, n);
    const sup: Level[] = lows.filter((g) => g.price < C * 0.998).map((g) => ({ price: r2(g.price), kind: g.touches > 1 ? `Swing low ×${g.touches}` : 'Swing low', dist: pct(g.price, C), touches: g.touches }));
    for (const [p, k] of [[s20, '20-DMA'], [s50, '50-DMA'], [s200, '200-DMA']] as const)
        if (p < C && !sup.some((s) => Math.abs(s.price / p - 1) < 0.008)) sup.push({ price: r2(p), kind: k, dist: pct(p, C) });
    if (!sup.some((s) => Math.abs(s.price / lo52 - 1) < 0.01) && lo52 < C) sup.push({ price: r2(lo52), kind: '52-week low', dist: pct(lo52, C) });
    const supports = sup.sort((a, b2) => b2.price - a.price).slice(0, 4);
    const res: Level[] = highs.filter((g) => g.price > C * 1.002).map((g) => ({ price: r2(g.price), kind: g.touches > 1 ? `Swing high ×${g.touches}` : 'Swing high', dist: pct(g.price, C), touches: g.touches }));
    for (const [p, k] of [[s50, '50-DMA'], [s200, '200-DMA']] as const)
        if (p > C * 1.002 && !res.some((s) => Math.abs(s.price / p - 1) < 0.008)) res.push({ price: r2(p), kind: k, dist: pct(p, C) });
    if (hi52c > C * 1.002 && !res.some((s) => Math.abs(s.price / hi52c - 1) < 0.01)) res.push({ price: r2(hi52c), kind: '52-week high', dist: pct(hi52c, C) });
    const resistances = res.sort((a, b2) => a.price - b2.price).slice(0, 3);

    // Setup
    const level = C > hi52c ? hi52c : hi20;
    const brk = (C > hi20 || C > hi52c) && volx >= 1.5 && up && cp >= 0.667 && rsi >= 55;
    const ext = pct(C, level);
    const nearTrig = [hi20, hi52c].filter((x) => x > C && x <= C * 1.02).sort((a, b2) => a - b2)[0];
    const s0 = supports[0];
    let setup: StockAnalysis['setup'];
    if (down) setup = 'Downtrend';
    else if (brk && ext <= 4 && rsi <= 75) setup = 'Breakout';
    else if (brk || rsi > 75 || C > s20 * 1.1) setup = 'Extended';
    else if (up && nearTrig) setup = 'Near breakout';
    else if (C > s200 && s0 && s0.dist >= -3 && pct(C, Math.max(...c.slice(n - 20, n + 1))) <= -3) setup = 'At support';
    else setup = 'No clear setup';

    const cap = info.cap;
    const entry = r2(setup === 'Near breakout' ? nearTrig * 1.002 : C);
    const trigger = setup === 'Near breakout' ? `Close above ${cur}${r2(nearTrig)} with volume` : setup === 'Breakout' ? 'Breakout confirmed today; buy near the close' : setup === 'At support' ? `Bounce off ${cur}${s0.price} (${s0.kind})` : setup === 'Extended' ? `Wait for a pullback toward ${cur}${r2(s20)} (20-DMA)` : setup === 'Downtrend' ? 'No long entry while below the 200-DMA' : 'No trigger yet';
    const slPct = SL_PCT[cap];
    const sl = r2(entry * (1 - slPct)), R = entry - sl, t1 = r2(entry + 2 * R);
    const blocker = resistances.find((x) => x.price > entry * 1.002)?.price ?? null;
    const valid = blocker == null || blocker >= t1;
    const t2 = r2(Math.max(t1, Math.min(entry + 3 * R, blocker ?? Infinity)));
    const rr = r2((Math.min(t2, blocker ?? t2) - entry) / R);

    let verdict: StockAnalysis['verdict'] = 'Watch';
    if (setup === 'Downtrend') verdict = 'Avoid';
    else if (valid && (setup === 'Breakout' || (setup === 'At support' && C > c[n - 1] && cp >= 0.5))) verdict = 'Take';
    else if (!valid && setup === 'No clear setup') verdict = 'Avoid';

    const bull: string[] = [], bear: string[] = [];
    (C > s50 ? bull : bear).push(`Price is ${C > s50 ? 'above' : 'below'} the 50-DMA (${cur}${r2(s50)})`);
    (C > s200 ? bull : bear).push(`Price is ${C > s200 ? 'above' : 'below'} the 200-DMA (${cur}${r2(s200)}), which is ${rising200 ? 'rising' : 'falling'}`);
    if (rsi >= 55 && rsi <= 75) bull.push(`RSI ${rsi} shows healthy momentum`); else if (rsi > 75) bear.push(`RSI ${rsi} is overbought, wait for a pullback`); else if (rsi < 40) bear.push(`RSI ${rsi} shows weak momentum`);
    if (volx >= 1.5) (C >= c[n - 1] ? bull : bear).push(`Volume ${volx}× the 20-day average on ${C >= c[n - 1] ? 'an up' : 'a down'} day`);
    if (pct(C, hi52) >= -5) bull.push(`Within 5% of the 52-week high`); else if (pct(C, hi52) <= -25) bear.push(`${Math.abs(pct(C, hi52))}% below the 52-week high`);
    if (!valid && blocker) bear.push(`Resistance at ${cur}${blocker} sits below Target 1 (${cur}${t1}), so the 1:2 rule fails`);
    if (adv < K.minAdv[cap]) bear.push(`Low liquidity: ${advFmt(mkt)(adv)} traded a day`);

    return {
        sym, name: info.name, sector: info.sector, cap,
        date: marketDate(b[n].t * 1000, mkt), generated: new Date().toISOString(),
        close: r2(C), chg: pct(C, c[n - 1]), hi52: r2(hi52), lo52: r2(lo52), fromHi52: pct(C, hi52),
        r5: pct(C, c[n - 5]), r21: pct(C, c[n - 21]), r63: pct(C, c[n - 63]), rsi, volx, adv,
        dma: { d20: r2(s20), d50: r2(s50), d200: r2(s200), rising200 }, trend,
        supports, resistances, setup,
        plan: { entry, trigger, sl, slPct: Math.round(slPct * 100), t1, t2, rr, valid, blocker },
        verdict, bull, bear,
        spark: c.slice(-120).map(r2),
        recent: b.slice(-30).map((x) => ({ d: marketDate(x.t * 1000, mkt), h: r2(x.h), l: r2(x.l), c: r2(x.c) })),
    };
}

export async function analyseStock(sym: string): Promise<StockAnalysis | null> {
    const info = INFO.get(sym) as { name: string; sector: string; cap: Cap } | undefined;
    if (!info) return null;
    const bars = await fetchBars(yahooSymbol(sym));
    return bars ? analyseBars(sym, info, bars) : null;
}
