export type Cap = 'L' | 'M' | 'S';

export interface Breakout {
    sym: string; name: string; sector: string; strength: 'Leading' | 'Neutral' | 'Lagging'; cap: Cap;
    close: number; chg: number; type: '52W' | '20D'; level: number; ext: number; volx: number; rsi: number;
    closepos: number; adv: number; entry: number; entryLo: number; sl: number; slPct: number;
    t1: number; t2: number; res: number | null; valid: boolean; verdict: 'Take' | 'Watch'; note: string; score: number;
}
export interface Near { sym: string; name: string; sector: string; cap: Cap; close: number; trigType: '52W' | '20D'; trigger: number; dist: number }
export interface Missed { sym: string; name: string; sector: string; cap: Cap; close: number; level: number; ext: number; volx: number; rsi: number }
export interface Support {
    sym: string; name: string; sector: string; cap: Cap; close: number; chg: number;
    supportType: '20-DMA' | '50-DMA' | '200-DMA' | 'Swing low'; support: number; aboveSupport: number; pullback: number;
    rsi: number; bounce: boolean; entry: number; sl: number; slPct: number; t1: number; t2: number;
    res: number; valid: boolean; verdict: 'Take' | 'Watch'; note: string; score: number;
}
export interface ScanData {
    meta: {
        date: string; generated?: string; provisional?: boolean; scanned: number; universe: number;
        source: string; market: string; lead: [string, number][]; lag: [string, number][];
        /** The market's main index (named for the first market, Nifty 50); indexName says which one it is */
        indexName?: string;
        nifty?: { close: number; chg: number; above20: boolean; above50: boolean; r21: number }; breadth?: { above50: number; total: number };
    };
    breakouts: Breakout[]; near: Near[]; missed: Missed[]; support?: Support[];
}

export interface Level { price: number; kind: string; dist: number; touches?: number }
export interface StockAnalysis {
    sym: string; name: string; sector: string; cap: Cap; date: string; generated: string;
    close: number; chg: number; hi52: number; lo52: number; fromHi52: number;
    r5: number; r21: number; r63: number; rsi: number; volx: number; adv: number;
    dma: { d20: number; d50: number; d200: number; rising200: boolean };
    trend: 'Uptrend' | 'Downtrend' | 'Sideways';
    supports: Level[]; resistances: Level[];
    setup: 'Breakout' | 'Near breakout' | 'At support' | 'Extended' | 'Downtrend' | 'No clear setup';
    plan: { entry: number; trigger: string; sl: number; slPct: number; t1: number; t2: number; rr: number; valid: boolean; blocker: number | null };
    verdict: 'Take' | 'Watch' | 'Avoid'; bull: string[]; bear: string[];
    spark: number[];
    /** last 30 sessions, exchange date, high, low, close: used to check if a trade's stop or target was touched */
    recent?: { d: string; h: number; l: number; c: number }[];
}
export interface NewsItem { title: string; link: string; source: string; date: string }
