import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, Search, Trash2, X } from 'lucide-react';
import { BY, LISTS } from '../lib/stocks';
import { MARKETS, marketOf, priceFmt, ticker } from '../lib/market';
import type { StockAnalysis } from '../lib/types';
import { CAP_NAME, cn, shortSector } from '../lib/utils';
import { useApi } from '../lib/useApi';
import { useStore } from '../store';
import { Avatar, Tag } from '../components/Cards';

export const verdictTone = (v?: string) => (v === 'Take' ? 'green' : v === 'Avoid' ? 'red' : 'amber') as 'green' | 'red' | 'amber';

function AddStock() {
    const { stars, toggleStar, market } = useStore();
    const [q, setQ] = useState('');
    const hits = useMemo(() => {
        const s = q.trim().toLowerCase();
        if (!s) return [];
        return LISTS[market].filter(([sym, name]) => ticker(sym).toLowerCase().startsWith(s) || name.toLowerCase().includes(s))
            .sort((a, b) => Number(!ticker(a[0]).toLowerCase().startsWith(s)) - Number(!ticker(b[0]).toLowerCase().startsWith(s)))
            .slice(0, 8);
    }, [q, market]);
    return (
        <div className="mb-5">
            <label className="flex items-center gap-2 h-12 px-3 rounded-2xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 focus-within:ring-2 focus-within:ring-blue-500">
                <Search size={18} className="text-gray-400 shrink-0" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a stock: name or symbol" aria-label="Add a stock" className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-gray-400" />
                {q && <button onClick={() => setQ('')} aria-label="Clear search" className="text-gray-400"><X size={18} /></button>}
            </label>
            {q.trim() && (
                <div className="mt-2 bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm divide-y divide-gray-50 dark:divide-slate-800 overflow-hidden">
                    {hits.length ? hits.map(([sym, name, sector, cap]) => {
                        const on = stars.has(sym);
                        return (
                            <button key={sym} onClick={() => { if (!on) toggleStar(sym); setQ(''); }} className="w-full flex items-center gap-3 p-3 text-left hover:bg-gray-50 dark:hover:bg-slate-800">
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold text-sm truncate">{name}</p>
                                    <p className="text-xs text-gray-500 truncate">{ticker(sym)} · {CAP_NAME[cap]} cap · {shortSector(sector)}</p>
                                </div>
                                {on ? <span className="text-xs text-gray-400">Added</span> : <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center" aria-label={'Add ' + ticker(sym)}><Plus size={18} /></span>}
                            </button>
                        );
                    }) : <p className="p-3 text-sm text-gray-500">No {MARKETS[market].listName} stock matches "{q}".</p>}
                </div>
            )}
        </div>
    );
}

function Row({ sym }: { sym: string }) {
    const { data, toggleStar } = useStore();
    const u = BY.get(sym);
    const fm = priceFmt(marketOf(sym));
    const { data: a, error, loading } = useApi<StockAnalysis>(`/api/stock?sym=${encodeURIComponent(sym)}`);
    const inScan = data && (data.breakouts.some((x) => x.sym === sym) ? 'Breakout today' : data.support?.some((x) => x.sym === sym) ? 'At support today' : data.near.some((x) => x.sym === sym) ? 'Near breakout' : null);
    const s0 = a?.supports[0], r0 = a?.resistances[0];
    return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm">
            <Link to={`/stock/${encodeURIComponent(sym)}`} className="block p-4">
                <div className="flex items-center gap-3">
                    <Avatar sym={sym} tone={a?.verdict === 'Take' ? 'take' : a ? 'watch' : 'plain'} />
                    <div className="min-w-0 flex-1">
                        <p className="font-bold truncate leading-tight">{u?.[1] ?? ticker(sym)}</p>
                        <p className="text-xs text-gray-500 truncate mt-0.5">{ticker(sym)}{u && <> · {CAP_NAME[u[3]]} cap · {shortSector(u[2])}</>}</p>
                    </div>
                    <div className="text-right shrink-0">
                        {a ? <>
                            <p className="font-bold tabular leading-tight">{fm(a.close)}</p>
                            <p className={cn('text-xs font-semibold tabular mt-0.5', a.chg >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>{a.chg > 0 ? '+' : ''}{a.chg.toFixed(2)}%</p>
                        </> : <p className="text-xs text-gray-400">{loading ? 'Loading…' : '—'}</p>}
                    </div>
                    <ChevronRight size={18} className="text-gray-300 shrink-0" />
                </div>
                {a && (
                    <>
                        <div className="flex flex-wrap gap-1.5 mt-3">
                            <Tag tone={verdictTone(a.verdict)}>{a.verdict}</Tag>
                            <Tag tone="blue">{a.setup}</Tag>
                            <Tag>{a.trend}</Tag>
                            {inScan && <Tag tone="green">{inScan}</Tag>}
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                            <div className="rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 px-3 py-2"><p className="text-gray-500">Support</p><p className="font-bold tabular">{s0 ? `${fm(s0.price)} (${s0.dist}%)` : 'None near'}</p></div>
                            <div className="rounded-xl bg-red-50/60 dark:bg-red-950/40 px-3 py-2"><p className="text-gray-500">Resistance</p><p className="font-bold tabular">{r0 ? `${fm(r0.price)} (+${r0.dist}%)` : 'At 52-week high'}</p></div>
                        </div>
                    </>
                )}
                {!a && error && <p className="text-xs text-amber-600 mt-2">{error}</p>}
            </Link>
            <div className="px-4 pb-3 -mt-1 flex justify-end">
                <button onClick={() => toggleStar(sym)} className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-600" aria-label={'Remove ' + ticker(sym)}><Trash2 size={14} /> Remove</button>
            </div>
        </div>
    );
}

export function Watchlist() {
    const { stars, market } = useStore();
    const list = [...stars].filter((s) => marketOf(s) === market);
    return (
        <div className="pb-12">
            <div className="flex items-baseline justify-between mb-3"><h2 className="text-lg font-bold">Watchlist</h2><span className="text-xs text-gray-500">{list.length} stocks</span></div>
            <AddStock />
            <div className="space-y-3">
                {list.length ? list.map((s) => <Row key={s} sym={s} />) : <p className="text-center text-sm text-gray-500 py-10">No {MARKETS[market].label} stocks in your watchlist. Search above to add one.</p>}
            </div>
        </div>
    );
}
