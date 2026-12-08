import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, Check, X } from 'lucide-react';
import { useStore } from '../store';
import { BreakoutCard, Empty, MissedCard } from '../components/Cards';
import { Filters, emptyFilters, matches } from '../components/Filters';
import { cn, shortSector } from '../lib/utils';
import type { ScanData } from '../lib/types';

export function Breakouts() {
    const { data } = useStore();
    const [f, setF] = useState(emptyFilters);
    if (!data) return <Empty>Loading the latest scan…</Empty>;
    const take = data.breakouts.filter((b) => b.verdict === 'Take').length;
    const supTake = (data.support ?? []).filter((b) => b.verdict === 'Take').length;
    const list = data.breakouts.filter((b) => matches(f, b));
    return (
        <div className="space-y-6 pb-12">
            <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl p-5 text-white shadow-xl shadow-blue-600/20">
                <p className="text-blue-100 text-sm font-medium">{data.meta.provisional ? 'Trade ideas so far today' : 'Trade ideas today'}</p>
                <div className="flex items-end gap-2 mt-1">
                    <h2 className="text-4xl font-bold tracking-tight">{take + supTake}</h2>
                    <p className="text-blue-200 text-sm mb-1">pass the 1:2 rule</p>
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4">
                    {([[`${data.breakouts.length}`, 'breakouts', '#list'], [`${data.support?.length ?? 0}`, 'at support', '/support'], [`${data.near.length}`, 'near breakout', '/near']] as const).map(([n, l, to]) => (
                        to.startsWith('#')
                            ? <a key={l} href={to} className="bg-white/10 hover:bg-white/15 rounded-xl p-2.5 active:scale-95 transition-transform"><p className="text-xl font-bold">{n}</p><p className="text-[11px] text-blue-100">{l}</p></a>
                            : <Link key={l} to={to} className="bg-white/10 hover:bg-white/15 rounded-xl p-2.5 active:scale-95 transition-transform"><p className="text-xl font-bold">{n}</p><p className="text-[11px] text-blue-100">{l} ›</p></Link>
                    ))}
                </div>
            </div>

            <Market data={data} />

            <section id="list" className="scroll-mt-4">
                <div className="flex items-baseline justify-between mb-3">
                    <h2 className="text-lg font-bold">Breakouts</h2>
                    <span className="text-xs text-gray-500">{take} Take · {data.breakouts.length - take} Watch</span>
                </div>
                <Filters f={f} set={setF} verdicts />
                <div className="space-y-3">
                    {list.length ? list.map((b) => <BreakoutCard key={b.sym} x={b} />) : <Empty>{data.breakouts.length ? 'No stocks match these filters.' : 'No stock passed every breakout filter today. A thin list is a signal about the market, so the filters stay strict.'}</Empty>}
                </div>
            </section>

            {data.missed.length > 0 && (
                <section>
                    <h2 className="text-lg font-bold">Missed, wait for a retest</h2>
                    <p className="text-xs text-gray-500 mb-3">Broke out but closed more than 4% past the level. Wait for a pullback into the retest zone.</p>
                    <div className="space-y-3">{data.missed.map((x) => <MissedCard key={x.sym} x={x} />)}</div>
                </section>
            )}
        </div>
    );
}

function Market({ data }: { data: ScanData }) {
    const { nifty, breadth, lead, lag } = data.meta;
    if (!nifty || !breadth) return <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-4 text-xs text-gray-500">{data.meta.market}</div>;
    const pct = Math.round((breadth.above50 / breadth.total) * 100);
    const Check2 = ({ ok, label }: { ok: boolean; label: string }) => (
        <span className={cn('inline-flex items-center gap-1 text-[11px] font-semibold', ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>{ok ? <Check size={13} /> : <X size={13} />}{label}</span>
    );
    return (
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-4 space-y-4">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Nifty 50</p>
                    <p className="text-xl font-bold tabular">{Math.round(nifty.close).toLocaleString('en-IN')}
                        <span className={cn('ml-2 text-sm font-semibold', nifty.chg >= 0 ? 'text-emerald-600' : 'text-red-600')}>{nifty.chg > 0 ? '+' : ''}{nifty.chg.toFixed(2)}%</span></p>
                    <div className="flex gap-3 mt-1"><Check2 ok={nifty.above20} label="20-DMA" /><Check2 ok={nifty.above50} label="50-DMA" /></div>
                </div>
                <div className="text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">1 month</p>
                    <p className={cn('text-xl font-bold tabular', nifty.r21 >= 0 ? 'text-emerald-600' : 'text-red-600')}>{nifty.r21 > 0 ? '+' : ''}{nifty.r21.toFixed(1)}%</p>
                </div>
            </div>
            <div>
                <div className="flex justify-between text-xs mb-1.5"><span className="text-gray-500">Stocks above their 50-DMA</span><span className="font-semibold tabular">{breadth.above50} of {breadth.total}</span></div>
                <div className="h-2 rounded-full bg-gray-100 dark:bg-slate-800 overflow-hidden"><div className={cn('h-full rounded-full', pct >= 50 ? 'bg-emerald-500' : 'bg-amber-500')} style={{ width: pct + '%' }} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                {([['Leading sectors', lead, true], ['Lagging sectors', [...lag].reverse(), false]] as const).map(([title, rows, up]) => (
                    <div key={title}>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">{title}</p>
                        {rows.map(([s, v]) => (
                            <p key={s} className="flex items-center justify-between gap-2 text-xs py-0.5">
                                <span className="truncate">{shortSector(s)}</span>
                                <span className={cn('inline-flex items-center font-semibold tabular', up ? 'text-emerald-600' : 'text-red-600')}>{up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{Math.abs(v).toFixed(1)}%</span>
                            </p>
                        ))}
                    </div>
                ))}
            </div>
            {nifty && !nifty.above50 && <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 rounded-lg px-3 py-2">Nifty is below its 50-DMA. Breakouts fail more often in this setting.</p>}
            {data.meta.provisional && <p className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950 rounded-lg px-3 py-2">Market is open: these are live prices and the list can change by the 3:30 PM close.</p>}
        </section>
    );
}
