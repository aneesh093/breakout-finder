// Trades the user has bought, saved on this device only.
import { useSyncExternalStore } from 'react';

export interface Trade {
    id: string; sym: string; buyDate: string; entry: number; qty: number;
    sl: number; t1: number; t2: number; notes?: string;
    exitPrice?: number; exitDate?: string; // set when the trade is closed
}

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

export type TradeStatus = 'Stop hit' | 'Near stop' | 'Target 2 hit' | 'Target 1 hit' | 'In profit' | 'In loss';
export function tradeStatus(t: Trade, price: number): TradeStatus {
    if (price <= t.sl) return 'Stop hit';
    if (price >= t.t2) return 'Target 2 hit';
    if (price >= t.t1) return 'Target 1 hit';
    if (price - t.sl <= (t.entry - t.sl) * 0.25) return 'Near stop';
    return price >= t.entry ? 'In profit' : 'In loss';
}

export function toCsv(list: Trade[]) {
    const head = ['Symbol', 'Buy date', 'Entry', 'Qty', 'Stop-loss', 'Target 1', 'Target 2', 'Exit date', 'Exit price', 'Realised P&L', 'Notes'];
    const esc = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const rows = list.map((t) => [t.sym, t.buyDate, t.entry, t.qty, t.sl, t.t1, t.t2, t.exitDate, t.exitPrice, t.exitPrice != null ? Math.round((t.exitPrice - t.entry) * t.qty) : '', t.notes]);
    return [head, ...rows].map((r) => r.map(esc).join(',')).join('\n');
}
