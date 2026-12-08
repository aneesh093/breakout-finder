import { clsx, type ClassValue } from 'clsx';

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

export const inr = (n: number) =>
    '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: n < 100 ? 2 : n < 10000 ? 1 : 0, minimumFractionDigits: n < 100 ? 2 : 0 });

export const CAP_NAME = { L: 'Large', M: 'Mid', S: 'Small' } as const;

export const scanTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(+d) ? '' : d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' });
};

export const scanDate = (date: string) =>
    new Date(date + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export type Sizing = { method: 'risk' | 'fixed'; capital: number; riskPct: number; maxPct: number; fixedAmt: number };
export const DEFAULT_SIZING: Sizing = { method: 'risk', capital: 500000, riskPct: 1, maxPct: 25, fixedAmt: 50000 };

/**
 * Shares to buy.
 * risk: lose only riskPct of capital if the stop is hit, capped at maxPct of capital in one stock.
 * fixed: put fixedAmt into each trade.
 */
export function positionSize(entry: number, sl: number, z: Sizing) {
    const risk = entry - sl;
    if (entry <= 0 || risk <= 0) return null;
    let qty: number, capped = false;
    if (z.method === 'fixed') {
        if (!z.fixedAmt) return null;
        qty = Math.floor(z.fixedAmt / entry);
    } else {
        if (!z.capital || !z.riskPct) return null;
        qty = Math.floor((z.capital * z.riskPct) / 100 / risk);
        const maxQty = z.maxPct > 0 ? Math.floor((z.capital * z.maxPct) / 100 / entry) : Infinity;
        if (qty > maxQty) { qty = maxQty; capped = true; }
    }
    return { qty, invested: qty * entry, atRisk: qty * risk, capped };
}

/** 500000 -> "5 lakh", 12000000 -> "1.2 crore" */
export const inWords = (n: number) =>
    n >= 1e7 ? `${+(n / 1e7).toFixed(2)} crore` : n >= 1e5 ? `${+(n / 1e5).toFixed(2)} lakh` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)} thousand` : String(n);

const SHORT: Record<string, string> = {
    'Automobile and Auto Components': 'Auto', 'Financial Services': 'Financials', 'Fast Moving Consumer Goods': 'FMCG',
    'Information Technology': 'IT', 'Oil Gas & Consumable Fuels': 'Oil & Gas', 'Media Entertainment & Publication': 'Media',
    'Construction Materials': 'Cement', 'Consumer Durables': 'Durables', 'Consumer Services': 'Consumer', 'Capital Goods': 'Capital Goods',
    'Telecommunication': 'Telecom', 'Metals & Mining': 'Metals',
};
export const shortSector = (s: string) => SHORT[s] ?? s;
