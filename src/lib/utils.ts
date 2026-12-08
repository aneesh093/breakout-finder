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

/** Shares to buy so that hitting the stop loses `riskPct` of `capital`. */
export function positionSize(entry: number, sl: number, capital: number, riskPct: number) {
    const risk = entry - sl;
    if (!capital || !riskPct || risk <= 0) return null;
    const qty = Math.floor((capital * riskPct) / 100 / risk);
    return { qty, invested: qty * entry, atRisk: qty * risk };
}

const SHORT: Record<string, string> = {
    'Automobile and Auto Components': 'Auto', 'Financial Services': 'Financials', 'Fast Moving Consumer Goods': 'FMCG',
    'Information Technology': 'IT', 'Oil Gas & Consumable Fuels': 'Oil & Gas', 'Media Entertainment & Publication': 'Media',
    'Construction Materials': 'Cement', 'Consumer Durables': 'Durables', 'Consumer Services': 'Consumer', 'Capital Goods': 'Capital Goods',
    'Telecommunication': 'Telecom', 'Metals & Mining': 'Metals',
};
export const shortSector = (s: string) => SHORT[s] ?? s;
