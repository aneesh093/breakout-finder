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
        nifty?: { close: number; chg: number; above20: boolean; above50: boolean; r21: number }; breadth?: { above50: number; total: number };
    };
    breakouts: Breakout[]; near: Near[]; missed: Missed[]; support?: Support[];
}
