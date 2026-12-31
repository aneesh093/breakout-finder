// Trades the user has taken, saved on this device only.
import { useSyncExternalStore } from 'react';
import { marketOf, ticker } from './market';

export type ExitReason = 'Target 1' | 'Target 2' | 'Stop-loss' | 'Squared off' | 'Sold';
export interface Trade {
    id: string; sym: string; buyDate: string; entry: number; qty: number;
    sl: number; t1: number; t2: number; notes?: string;
    kind?: 'swing' | 'intraday';   // default swing
    side?: 'long' | 'short';       // default long (buy first); short = sell first, intraday
    bookAt?: 't1' | 't2';          // which target books the trade into P/L automatically (default t1)
    exitPrice?: number; exitDate?: string; exitReason?: ExitReason; // set when the trade is closed
}
export type Bar = { d: string; h: number; l: number; c: number };

const KEY = 'bf-trades';
let cache: Trade[] | null = null;
const subs = new Set<() => void>();

function read(): Trade[] {
    if (cache) return cache;
    try { cache = JSON.parse(localStorage.getItem(KEY) || '[]') as Trade[]; } catch { cache = []; }
    return cache;
}
function write(list: Trade[]) {
    cache = list;
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* storage full */ }
    subs.forEach((f) => f());
}

export const trades = {
    all: read,
    add: (t: Omit<Trade, 'id'>) => write([{ ...t, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }, ...read()]),
    update: (id: string, patch: Partial<Trade>) => write(read().map((t) => (t.id === id ? { ...t, ...patch } : t))),
    remove: (id: string) => write(read().filter((t) => t.id !== id)),
    reset: () => { cache = null; subs.forEach((f) => f()); },
};

export function useTrades() {
    return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read);
}

export const dir = (t: Trade) => (t.side === 'short' ? -1 : 1);
export const isClosed = (t: Trade) => t.exitPrice != null;
export const pnlAt = (t: Trade, price: number) => (price - t.entry) * t.qty * dir(t);
export const realised = (t: Trade) => (isClosed(t) ? pnlAt(t, t.exitPrice!) : 0);

export type TradeStatus = 'Stop hit' | 'Near stop' | 'Target 2 hit' | 'Target 1 hit' | 'In profit' | 'In loss';
export function tradeStatus(t: Trade, price: number): TradeStatus {
    const k = dir(t), m = (v: number) => v * k; // compare in the trade's direction
    if (m(price) <= m(t.sl)) return 'Stop hit';
    if (m(price) >= m(t.t2)) return 'Target 2 hit';
    if (m(price) >= m(t.t1)) return 'Target 1 hit';
    if (m(price) - m(t.sl) <= Math.abs(t.entry - t.sl) * 0.25) return 'Near stop';
    return m(price) >= m(t.entry) ? 'In profit' : 'In loss';
}

/**
 * Was the stop or the booking target touched on any session since the trade was taken?
 * Uses each day's high and low. If both were touched on the same day the stop is assumed first (the cautious reading).
 * Intraday trades that are still open after their day are squared off at that day's close.
 */
export function autoExit(t: Trade, bars: Bar[], today: string): Pick<Trade, 'exitPrice' | 'exitDate' | 'exitReason'> | null {
    if (isClosed(t)) return null;
    const long = dir(t) === 1;
    const target = t.bookAt === 't2' ? t.t2 : t.t1;
    for (const b of bars) {
        if (b.d < t.buyDate) continue;
        if (t.kind === 'intraday' && b.d > t.buyDate) break;
        const stop = long ? b.l <= t.sl : b.h >= t.sl;
        const hit = long ? b.h >= target : b.l <= target;
        if (stop) return { exitPrice: t.sl, exitDate: b.d, exitReason: 'Stop-loss' };
        if (hit) return { exitPrice: target, exitDate: b.d, exitReason: t.bookAt === 't2' ? 'Target 2' : 'Target 1' };
    }
    if (t.kind === 'intraday' && t.buyDate < today) {
        const day = bars.find((b) => b.d === t.buyDate);
        if (day) return { exitPrice: day.c, exitDate: day.d, exitReason: 'Squared off' };
    }
    return null;
}

export function toCsv(list: Trade[]) {
    const head = ['Symbol', 'Type', 'Side', 'Date', 'Entry', 'Qty', 'Stop-loss', 'Target 1', 'Target 2', 'Exit date', 'Exit price', 'Exit reason', 'Realised P&L', 'Notes', 'Currency'];
    const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = list.map((t) => [ticker(t.sym), t.kind ?? 'swing', t.side ?? 'long', t.buyDate, t.entry, t.qty, t.sl, t.t1, t.t2, t.exitDate, t.exitPrice, t.exitReason, isClosed(t) ? (marketOf(t.sym) === 'US' ? Math.round(realised(t) * 100) / 100 : Math.round(realised(t))) : '', t.notes, marketOf(t.sym) === 'US' ? 'USD' : 'INR']);
    return [head, ...rows].map((r) => r.map(esc).join(',')).join('\n');
}
