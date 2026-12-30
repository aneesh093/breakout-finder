import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Star } from 'lucide-react';
import type { Breakout, Missed, Near, Support } from '../lib/types';
import { CAP_NAME, cn, positionSize, shortSector } from '../lib/utils';
import { MARKETS, marketOf, priceFmt, ticker } from '../lib/market';
import { useStore } from '../store';

const card = 'bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm';
const pctFrom = (v: number, base: number) => { const p = (v / base - 1) * 100; return (p > 0 ? '+' : '') + p.toFixed(1) + '%'; };

export function Avatar({ sym, tone }: { sym: string; tone: 'take' | 'watch' | 'plain' }) {
    return (
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0',
            tone === 'take' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                : tone === 'watch' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                    : 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300')}>
            {ticker(sym).replace(/[^A-Z0-9]/g, '').slice(0, 3)}
        </div>
    );
}

export function StarButton({ sym }: { sym: string }) {
    const { stars, toggleStar } = useStore();
    const on = stars.has(sym);
    return (
        <button onClick={(e) => { e.stopPropagation(); toggleStar(sym); }} aria-pressed={on} aria-label={(on ? 'Remove ' : 'Save ') + ticker(sym)}
            className="w-10 h-10 -my-2 -mr-2 flex items-center justify-center shrink-0 rounded-full active:scale-90 transition-transform">
            <Star size={19} className={on ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-slate-600'} />
        </button>
    );
}

export function Tag({ children, tone = 'gray' }: { children: ReactNode; tone?: 'green' | 'amber' | 'blue' | 'gray' | 'red' }) {
    const t = {
        green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
        amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
        blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
        red: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
        gray: 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-300',
    }[tone];
    return <span className={cn('inline-flex items-center h-6 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap', t)}>{children}</span>;
}

/** Name, symbol line, price and day change: the same top row on every card */
function Head({ sym, name, cap, sector, close, chg, tone, right }: { sym: string; name: string; cap: keyof typeof CAP_NAME; sector: string; close: number; chg?: number; tone: 'take' | 'watch' | 'plain'; right?: ReactNode }) {
    const fm = priceFmt(marketOf(sym));
    return (
        <div className="flex items-center gap-3">
            <Avatar sym={sym} tone={tone} />
            <div className="min-w-0 flex-1">
                <p className="font-bold truncate leading-tight">{name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{ticker(sym)} · {CAP_NAME[cap]} cap · {shortSector(sector)}</p>
            </div>
            <div className="text-right shrink-0">
                <p className="font-bold tabular leading-tight">{fm(close)}</p>
                {right ?? (chg !== undefined && <p className={cn('text-xs font-semibold tabular mt-0.5', chg >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>{chg > 0 ? '+' : ''}{chg.toFixed(2)}%</p>)}
            </div>
        </div>
    );
}

/** Entry, stop and targets with the % move from entry, over a stop-to-target bar */
function Levels({ sym, entry, sl, t1, t2 }: { sym: string; entry: number; sl: number; t1: number; t2: number }) {
    const fm = priceFmt(marketOf(sym));
    const pos = (v: number) => Math.max(0, Math.min(100, ((v - sl) / (t2 - sl)) * 100));
    const cells: [string, number, string, string][] = [
        ['Entry', entry, 'now', ''],
        ['Stop-loss', sl, pctFrom(sl, entry), 'text-red-600 dark:text-red-400'],
        ['Target 1', t1, pctFrom(t1, entry), 'text-emerald-600 dark:text-emerald-400'],
        ['Target 2', t2, pctFrom(t2, entry), 'text-emerald-600 dark:text-emerald-400'],
    ];
    return (
        <div className="mt-3 rounded-xl bg-gray-50 dark:bg-slate-800/60 p-3">
            <div className="grid grid-cols-4 gap-2">
                {cells.map(([label, v, sub, tone]) => (
                    <div key={label} className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{label}</p>
                        <p className={cn('text-[13px] font-bold tabular whitespace-nowrap', tone)}>{fm(v)}</p>
                        <p className="text-[10px] text-gray-400 tabular">{sub}</p>
                    </div>
                ))}
            </div>
            <div className="relative h-1.5 rounded-full mt-2.5" style={{ background: `linear-gradient(90deg,#f87171 0 ${pos(entry)}%,#34d399 ${pos(entry)}% 100%)` }}>
                {[entry, t1].map((v) => <span key={v} className="absolute -top-[3px] w-3 h-3 -ml-1.5 rounded-full bg-white border-2 border-gray-800 dark:border-white dark:bg-slate-900" style={{ left: pos(v) + '%' }} />)}
            </div>
        </div>
    );
}

function Quantity({ sym, entry, sl }: { sym: string; entry: number; sl: number }) {
    const market = marketOf(sym), fm = priceFmt(market);
    const sizing = useStore().sizings[market];
    const z = positionSize(entry, sl, sizing);
    if (!z) return <Link to="/settings/position-size" onClick={(e) => e.stopPropagation()} className="text-xs font-semibold text-blue-600">Set your capital to see quantity</Link>;
    if (!z.qty) return <p className="text-xs text-gray-500">Too small for 1 share with your sizing</p>;
    return (
        <p className="text-xs text-gray-500 dark:text-gray-400">
            Buy <b className="text-gray-900 dark:text-gray-100 text-sm">{z.qty.toLocaleString(MARKETS[market].locale)}</b> · {fm(z.invested)} · risk {fm(z.atRisk)}
            {z.capped && <span className="text-amber-600"> · capped at {sizing.maxPct}%</span>}
        </p>
    );
}

function Details({ rows, note, sym }: { rows: [string, string][]; note: string; sym: string }) {
    return (
        <div className="mt-3 pt-3 border-t border-dashed border-gray-200 dark:border-slate-700 text-sm" onClick={(e) => e.stopPropagation()}>
            <dl className="grid grid-cols-3 gap-3 mb-3">
                {rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[11px] text-gray-400">{k}</dt><dd className="font-semibold text-xs">{v}</dd></div>)}
            </dl>
            <p className="text-[13px] text-gray-600 dark:text-gray-300 leading-relaxed">{note}</p>
            <div className="flex gap-4 mt-3 text-sm font-semibold text-blue-600 dark:text-blue-400">
                <Link to={`/stock/${encodeURIComponent(sym)}`}>Analysis and news</Link>
                <Link to={`/trades/new?sym=${encodeURIComponent(sym)}`}>Log trade</Link>
                <a href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent((marketOf(sym) === 'US' ? '' : 'NSE:') + ticker(sym))}`} target="_blank" rel="noopener">Open chart ↗</a>
            </div>
        </div>
    );
}

function Footer({ open, entry, sl, sym }: { open: boolean; entry: number; sl: number; sym: string }) {
    return (
        <div className="flex items-center justify-between gap-2 mt-3">
            <Quantity sym={sym} entry={entry} sl={sl} />
            <div className="flex items-center gap-1 shrink-0">
                <StarButton sym={sym} />
                <ChevronDown size={18} className={cn('text-gray-400 transition-transform', open && 'rotate-180')} />
            </div>
        </div>
    );
}

export function BreakoutCard({ x }: { x: Breakout }) {
    const m = marketOf(x.sym), fm = priceFmt(m);
    const [open, setOpen] = useState(false);
    return (
        <article className={cn(card, 'p-4 cursor-pointer')} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <Head sym={x.sym} name={x.name} cap={x.cap} sector={x.sector} close={x.close} chg={x.chg} tone={x.verdict === 'Take' ? 'take' : 'watch'} />
            <div className="flex flex-wrap gap-1.5 mt-3">
                <Tag tone={x.verdict === 'Take' ? 'green' : 'amber'}>{x.verdict}</Tag>
                <Tag tone="blue">{x.type === '52W' ? '52-week high' : '20-day high'} breakout</Tag>
                <Tag>Vol {x.volx}×</Tag>
                <Tag>RSI {Math.round(x.rsi)}</Tag>
            </div>
            <Levels sym={x.sym} entry={x.entry} sl={x.sl} t1={x.t1} t2={x.t2} />
            <Footer open={open} entry={x.entry} sl={x.sl} sym={x.sym} />
            {open && <Details sym={x.sym} note={`${x.note} Exit if a daily close falls below ${fm(x.sl)} (${x.slPct}% stop).`} rows={[
                ['Breakout level', fm(x.level)], ['Buy zone', `${fm(x.entryLo)}–${fm(x.entry)}`], ['Above level', `${x.ext}%`],
                ['Risk : reward', `1:2 / 1:${((x.t2 - x.entry) / (x.entry - x.sl)).toFixed(1)}`], ['Sector', x.strength], ['Traded / day', m === 'US' ? `$${Math.round(x.adv).toLocaleString('en-US')}M` : `₹${Math.round(x.adv)} cr`],
            ]} />}
        </article>
    );
}

export function SupportCard({ x }: { x: Support }) {
    const fm = priceFmt(marketOf(x.sym));
    const [open, setOpen] = useState(false);
    const gap = x.aboveSupport >= 0 ? `${x.aboveSupport}% above` : `${-x.aboveSupport}% below`;
    return (
        <article className={cn(card, 'p-4 cursor-pointer')} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            <Head sym={x.sym} name={x.name} cap={x.cap} sector={x.sector} close={x.close} chg={x.chg} tone={x.verdict === 'Take' ? 'take' : 'watch'} />
            <div className="flex flex-wrap gap-1.5 mt-3">
                <Tag tone={x.verdict === 'Take' ? 'green' : 'amber'}>{x.verdict}</Tag>
                <Tag tone="blue">{x.supportType} {fm(x.support)}</Tag>
                <Tag tone={x.bounce ? 'green' : 'gray'}>{x.bounce ? 'Bounced' : 'No bounce yet'}</Tag>
                <Tag>−{x.pullback.toFixed(1)}% off high</Tag>
            </div>
            <Levels sym={x.sym} entry={x.entry} sl={x.sl} t1={x.t1} t2={x.t2} />
            <Footer open={open} entry={x.entry} sl={x.sl} sym={x.sym} />
            {open && <Details sym={x.sym} note={`${x.note} Exit if a daily close falls below ${fm(x.sl)} (${x.slPct}% stop).`} rows={[
                ['Support', `${x.supportType} ${fm(x.support)}`], ['Price vs support', gap], ['RSI(14)', String(x.rsi)],
                ['52-week high', fm(x.res)], ['Risk : reward', `1:2 / 1:${((x.t2 - x.entry) / (x.entry - x.sl)).toFixed(1)}`], ['Off 20-day high', `${x.pullback}%`],
            ]} />}
        </article>
    );
}

export function NearCard({ x }: { x: Near }) {
    const fm = priceFmt(marketOf(x.sym));
    return (
        <article className={cn(card, 'p-4')}>
            <Head sym={x.sym} name={x.name} cap={x.cap} sector={x.sector} close={x.close} tone="plain"
                right={<p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5">{x.dist}% away</p>} />
            <div className="flex items-center justify-between gap-2 mt-3 rounded-xl bg-gray-50 dark:bg-slate-800/60 px-3 py-2.5">
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Alert above</p>
                    <p className="text-sm font-bold tabular text-emerald-600 dark:text-emerald-400">{fm(x.trigger)}</p>
                </div>
                <Tag tone="blue">{x.trigType === '52W' ? '52-week high' : '20-day high'}</Tag>
                <StarButton sym={x.sym} />
            </div>
        </article>
    );
}

export function MissedCard({ x }: { x: Missed }) {
    const fm = priceFmt(marketOf(x.sym));
    return (
        <article className={cn(card, 'p-4')}>
            <Head sym={x.sym} name={x.name} cap={x.cap} sector={x.sector} close={x.close} tone="plain"
                right={<p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">+{x.ext}% past</p>} />
            <div className="grid grid-cols-3 gap-2 mt-3 rounded-xl bg-gray-50 dark:bg-slate-800/60 p-3">
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Broke out</p><p className="text-[13px] font-bold tabular">{fm(x.level)}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Retest zone</p><p className="text-[13px] font-bold tabular text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{fm(x.level)}–{fm(x.level * 1.02)}</p></div>
                <div className="text-right"><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Vol · RSI</p><p className="text-[13px] font-bold">{x.volx}× · {Math.round(x.rsi)}</p></div>
            </div>
        </article>
    );
}

export const Empty = ({ children }: { children: ReactNode }) => (
    <div className="text-center py-10 px-6 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-gray-300 dark:border-slate-700 text-sm text-gray-500">{children}</div>
);

/** Shown while the scan loads, and when this market has none saved yet */
export function NoScan() {
    const { status, market } = useStore();
    return <Empty>{status.kind === 'loading' || status.kind === 'updating' ? 'Loading the latest scan…' : `No ${MARKETS[market].label} scan yet. Tap Update to run one.`}</Empty>;
}
