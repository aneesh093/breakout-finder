import { useState } from 'react';
import { useStore } from '../store';
import { BreakoutCard, Empty, MissedCard } from '../components/Cards';
import { Filters, emptyFilters, matches } from '../components/Filters';

export function Breakouts() {
    const { data } = useStore();
    const [f, setF] = useState(emptyFilters);
    if (!data) return <Empty>Loading the latest scan…</Empty>;
    const take = data.breakouts.filter((b) => b.verdict === 'Take').length;
    const list = data.breakouts.filter((b) => matches(f, b));
    return (
        <div className="space-y-5 pb-12">
            <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl p-6 text-white shadow-xl">
                <p className="text-blue-100 text-sm font-medium mb-1">{data.meta.provisional ? 'Breakouts so far today' : 'Breakouts today'}</p>
                <h2 className="text-4xl font-bold tracking-tight">{data.breakouts.length}</h2>
                <div className="grid grid-cols-3 gap-2 mt-4">
                    {[[take, 'pass 1:2 rule'], [data.support?.length ?? 0, 'at support'], [data.near.length, 'near breakout']].map(([n, l]) => (
                        <div key={l} className="bg-white/10 rounded-xl p-2.5"><p className="text-xl font-bold">{n}</p><p className="text-[11px] text-blue-200">{l}</p></div>
                    ))}
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-4 text-xs text-gray-500 dark:text-gray-400 space-y-2">
                <p>{data.meta.market}</p>
                <p className="flex flex-wrap gap-1.5 items-center">Leading (1 month): {data.meta.lead.map(([s, v]) => <span key={s} className="px-2 py-0.5 rounded-full border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-300">{s} {v > 0 ? '+' : ''}{v}%</span>)}</p>
                <p className="flex flex-wrap gap-1.5 items-center">Lagging: {data.meta.lag.map(([s, v]) => <span key={s} className="px-2 py-0.5 rounded-full border border-gray-200 dark:border-slate-700 text-gray-700 dark:text-gray-300">{s} {v > 0 ? '+' : ''}{v}%</span>)}</p>
            </div>
            <div>
                <h2 className="text-lg font-bold mb-3">Breakouts</h2>
                <Filters f={f} set={setF} verdicts />
                <div className="space-y-3">
                    {list.length ? list.map((b) => <BreakoutCard key={b.sym} x={b} />) : <Empty>{data.breakouts.length ? 'No stocks match these filters.' : 'No stock passed every breakout filter today. A thin list is a signal about the market.'}</Empty>}
                </div>
            </div>
            {data.missed.length > 0 && (
                <div>
                    <h2 className="text-lg font-bold">Missed, wait for a retest</h2>
                    <p className="text-xs text-gray-500 mb-3">Broke out but closed more than 4% past the level. Wait for a pullback into the retest zone.</p>
                    <div className="space-y-3">{data.missed.map((x) => <MissedCard key={x.sym} x={x} />)}</div>
                </div>
            )}
        </div>
    );
}
