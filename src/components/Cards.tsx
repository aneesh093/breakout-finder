import { useState } from 'react';
import { Star } from 'lucide-react';
import type { Breakout, Missed, Near, Support } from '../lib/types';
import { CAP_NAME, cn, inr, positionSize } from '../lib/utils';
import { useStore } from '../store';

function Avatar({ sym }: { sym: string }) {
    return <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-300 flex items-center justify-center font-bold text-sm shrink-0">{sym.slice(0, 2)}</div>;
}

function StarButton({ sym }: { sym: string }) {
    const { stars, toggleStar } = useStore();
    const on = stars.has(sym);
    return (
        <button onClick={(e) => { e.stopPropagation(); toggleStar(sym); }} aria-pressed={on} aria-label={(on ? 'Remove ' : 'Save ') + sym} className="w-11 h-11 -mr-2 flex items-center justify-center shrink-0">
            <Star size={20} className={on ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-slate-600'} />
        </button>
    );
}

const Level = ({ label, value, tone }: { label: string; value: number; tone?: 'red' | 'green' }) => (
    <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{label}</p>
        <p className={cn('text-sm font-bold tabular whitespace-nowrap', tone === 'red' ? 'text-red-600 dark:text-red-400' : tone === 'green' ? 'text-emerald-600 dark:text-emerald-400' : '')}>{inr(value)}</p>
    </div>
);

const card = 'bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-4';

export function BreakoutCard({ x }: { x: Breakout }) {
    const { capital, riskPct } = useStore();
    const [open, setOpen] = useState(false);
    const pct = (v: number) => ((v - x.sl) / (x.t2 - x.sl)) * 100;
    const z = positionSize(x.entry, x.sl, capital, riskPct);
    return (
        <article className={cn(card, 'cursor-pointer')} onClick={() => setOpen((o) => !o)}>
            <div className="flex items-center gap-3">
                <Avatar sym={x.sym} />
                <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{x.name}
                        <span className={cn('ml-2 align-middle text-[11px] font-bold px-2 py-0.5 rounded-full', x.verdict === 'Take' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200')}>{x.verdict}</span>
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{x.sym} · {CAP_NAME[x.cap]} · {x.sector}</p>
                </div>
                <div className="text-right shrink-0">
                    <p className="font-bold tabular">{inr(x.close)}</p>
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{x.chg > 0 ? '+' : ''}{x.chg}%</p>
                </div>
            </div>
            <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-gray-50 dark:border-slate-800">
                <Level label="Entry" value={x.entry} />
                <Level label="Stop-loss" value={x.sl} tone="red" />
                <Level label="Target 1" value={x.t1} tone="green" />
                <Level label="Target 2" value={x.t2} tone="green" />
            </div>
            <div className="relative h-1.5 rounded-full mt-3 opacity-80" style={{ background: `linear-gradient(90deg,#ef4444 0 ${pct(x.entry)}%,#10b981 ${pct(x.entry)}% 100%)` }}>
                <span className="absolute -top-1 w-0.5 h-3.5 bg-gray-900 dark:bg-white" style={{ left: pct(x.entry) + '%' }} />
                <span className="absolute -top-1 w-0.5 h-3.5 bg-gray-900 dark:bg-white" style={{ left: pct(x.t1) + '%' }} />
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                {!z ? 'Set your capital in Settings to see quantity' : z.qty === 0 ? 'Capital too small for 1 share at this risk' :
                    <>Buy <b className="text-gray-900 dark:text-gray-100">{z.qty.toLocaleString('en-IN')}</b> shares · {inr(z.invested)} invested · {inr(z.atRisk)} at risk{z.invested > capital && ' · needs more than your capital'}</>}
            </p>
            {open && (
                <div className="mt-3 pt-3 border-t border-dashed border-gray-200 dark:border-slate-700 text-sm">
                    <dl className="grid grid-cols-3 gap-3 mb-3">
                        {[['Breakout', `${x.type === '52W' ? '52-week' : '20-day'} high ${inr(x.level)}`], ['Volume', `${x.volx}× avg`], ['RSI(14)', String(x.rsi)],
                          ['Buy zone', `${inr(x.entryLo)} – ${inr(x.entry)}`], ['Risk : reward', `1:2 / 1:${((x.t2 - x.entry) / (x.entry - x.sl)).toFixed(1)}`], ['Sector', x.strength]].map(([k, v]) => (
                            <div key={k} className="min-w-0"><dt className="text-[11px] text-gray-400">{k}</dt><dd className="font-semibold text-xs">{v}</dd></div>
                        ))}
                    </dl>
                    <p className="text-gray-600 dark:text-gray-300">{x.note} Exit if a daily close falls below {inr(x.sl)} ({x.slPct}% stop).</p>
                    <div className="flex justify-end"><StarButton sym={x.sym} /></div>
                </div>
            )}
        </article>
    );
}

export function SupportCard({ x }: { x: Support }) {
    const { capital, riskPct } = useStore();
    const [open, setOpen] = useState(false);
    const z = positionSize(x.entry, x.sl, capital, riskPct);
    return (
        <article className={cn(card, 'cursor-pointer')} onClick={() => setOpen((o) => !o)}>
            <div className="flex items-center gap-3">
                <Avatar sym={x.sym} />
                <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{x.name}
                        <span className={cn('ml-2 align-middle text-[11px] font-bold px-2 py-0.5 rounded-full', x.verdict === 'Take' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200')}>{x.verdict}</span>
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{x.sym} · {CAP_NAME[x.cap]} · {x.sector}</p>
                </div>
                <div className="text-right shrink-0">
                    <p className="font-bold tabular">{inr(x.close)}</p>
                    <p className={cn('text-xs font-semibold', x.chg >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>{x.chg > 0 ? '+' : ''}{x.chg}%</p>
                </div>
            </div>
            <p className="mt-3 text-xs"><span className="font-semibold text-blue-700 dark:text-blue-300">At {x.supportType} {inr(x.support)}</span><span className="text-gray-500"> · {x.aboveSupport >= 0 ? `${x.aboveSupport}% above it` : `${-x.aboveSupport}% below it`} · {x.pullback}% off the 20-day high · {x.bounce ? 'bounced today' : 'no bounce yet'}</span></p>
            <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-gray-50 dark:border-slate-800">
                <Level label="Entry" value={x.entry} />
                <Level label="Stop-loss" value={x.sl} tone="red" />
                <Level label="Target 1" value={x.t1} tone="green" />
                <Level label="Target 2" value={x.t2} tone="green" />
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                {!z ? 'Set your capital in Settings to see quantity' : z.qty === 0 ? 'Capital too small for 1 share at this risk' :
                    <>Buy <b className="text-gray-900 dark:text-gray-100">{z.qty.toLocaleString('en-IN')}</b> shares · {inr(z.invested)} invested · {inr(z.atRisk)} at risk</>}
            </p>
            {open && (
                <div className="mt-3 pt-3 border-t border-dashed border-gray-200 dark:border-slate-700 text-sm">
                    <dl className="grid grid-cols-3 gap-3 mb-3">
                        {[['RSI(14)', String(x.rsi)], ['52-week high', inr(x.res)], ['Risk : reward', `1:2 / 1:${((x.t2 - x.entry) / (x.entry - x.sl)).toFixed(1)}`]].map(([k, v]) => (
                            <div key={k} className="min-w-0"><dt className="text-[11px] text-gray-400">{k}</dt><dd className="font-semibold text-xs">{v}</dd></div>
                        ))}
                    </dl>
                    <p className="text-gray-600 dark:text-gray-300">{x.note} Exit if a daily close falls below {inr(x.sl)} ({x.slPct}% stop).</p>
                    <div className="flex justify-end"><StarButton sym={x.sym} /></div>
                </div>
            )}
        </article>
    );
}

export function NearCard({ x }: { x: Near }) {
    return (
        <article className={card}>
            <div className="flex items-center gap-3">
                <Avatar sym={x.sym} />
                <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{x.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{x.sym} · {CAP_NAME[x.cap]} · {x.sector}</p>
                </div>
                <div className="text-right shrink-0"><p className="font-bold tabular">{inr(x.close)}</p><p className="text-xs text-gray-500">{x.dist}% below</p></div>
            </div>
            <div className="flex items-end justify-between mt-3 pt-3 border-t border-gray-50 dark:border-slate-800">
                <Level label="Alert above" value={x.trigger} tone="green" />
                <p className="text-xs text-gray-500">{x.trigType === '52W' ? '52-week high' : '20-day high'}</p>
                <StarButton sym={x.sym} />
            </div>
        </article>
    );
}

export function MissedCard({ x }: { x: Missed }) {
    return (
        <article className={card}>
            <div className="flex items-center gap-3">
                <Avatar sym={x.sym} />
                <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{x.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{x.sym} · {CAP_NAME[x.cap]} · {x.sector}</p>
                </div>
                <div className="text-right shrink-0"><p className="font-bold tabular">{inr(x.close)}</p><p className="text-xs font-semibold text-emerald-600">+{x.ext}% past level</p></div>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-gray-50 dark:border-slate-800">
                <Level label="Broke out at" value={x.level} />
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Retest zone</p><p className="text-sm font-bold tabular text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{inr(x.level)}–{inr(x.level * 1.02)}</p></div>
                <div className="text-right"><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Vol · RSI</p><p className="text-sm font-bold">{x.volx}× · {x.rsi}</p></div>
            </div>
        </article>
    );
}

export const Empty = ({ children }: { children: React.ReactNode }) => (
    <div className="text-center py-8 px-4 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 text-sm text-gray-500">{children}</div>
);
