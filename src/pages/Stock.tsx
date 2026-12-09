import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink, RefreshCw, Star } from 'lucide-react';
import universe from '../lib/universe';
import type { Cap, Level, NewsItem, StockAnalysis } from '../lib/types';
import { CAP_NAME, cn, inr, positionSize, shortSector } from '../lib/utils';
import { useApi } from '../lib/useApi';
import { useStore } from '../store';
import { Tag } from '../components/Cards';
import { Group, SubPage } from '../components/SubPage';
import { Spark } from '../components/Spark';
import { verdictTone } from './Watchlist';

const BY = new Map((universe as [string, string, string, Cap][]).map((u) => [u[0], u]));
const sign = (n: number) => (n > 0 ? '+' : '') + n.toFixed(1) + '%';
const ago = (iso: string) => {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 60) return m + ' min ago'; if (m < 1440) return Math.round(m / 60) + ' h ago';
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const LevelRow = ({ l, tone }: { l: Level; tone: 'g' | 'r' }) => (
    <div className="px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className={cn('w-2 h-2 rounded-full', tone === 'g' ? 'bg-emerald-500' : 'bg-red-500')} /><span className="text-sm">{l.kind}</span></div>
        <div className="text-right"><span className="font-bold tabular text-sm">{inr(l.price)}</span><span className="text-xs text-gray-500 ml-2 tabular">{sign(l.dist)}</span></div>
    </div>
);

const Stat = ({ k, v, tone }: { k: string; v: string; tone?: 'g' | 'r' }) => (
    <div className="p-3"><p className="text-[11px] text-gray-400">{k}</p><p className={cn('text-sm font-bold tabular', tone === 'g' && 'text-emerald-600 dark:text-emerald-400', tone === 'r' && 'text-red-600 dark:text-red-400')}>{v}</p></div>
);

function Analysis({ a }: { a: StockAnalysis }) {
    const { sizing } = useStore();
    const p = a.plan;
    const q = positionSize(p.entry, p.sl, sizing);
    const vsDma = (d: number) => `${inr(d)} · ${a.close >= d ? 'above' : 'below'}`;
    return (
        <>
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm p-4">
                <div className="flex items-end justify-between">
                    <div><p className="text-3xl font-black tabular">{inr(a.close)}</p><p className={cn('text-sm font-semibold', a.chg >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>{sign(a.chg)} today</p></div>
                    <div className="flex flex-col items-end gap-1"><Tag tone={verdictTone(a.verdict)}>{a.verdict}</Tag><Tag tone="blue">{a.setup}</Tag></div>
                </div>
                <Spark data={a.spark} supports={a.supports} resistances={a.resistances} />
                <p className="text-[11px] text-gray-400">Last 6 months · green dashes support, red dashes resistance · close of {new Date(a.date + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
            </div>

            <Group title="Resistance (above)" note={a.resistances.length ? undefined : 'No resistance overhead: the stock is at or near its 52-week high.'}>
                {[...a.resistances].reverse().map((l) => <LevelRow key={l.kind + l.price} l={l} tone="r" />)}
            </Group>
            <Group title="Support (below)">
                {a.supports.map((l) => <LevelRow key={l.kind + l.price} l={l} tone="g" />)}
            </Group>

            <Group title="Trade plan" note={p.valid ? undefined : `Not valid at 1:2: resistance at ${inr(p.blocker ?? 0)} is below Target 1.`}>
                <div className="p-4 space-y-3">
                    <p className="text-sm"><span className="text-gray-500">Trigger: </span><b>{p.trigger}</b></p>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                        <div className="rounded-xl bg-gray-50 dark:bg-slate-800 p-3"><p className="text-[11px] text-gray-400">Entry</p><p className="font-bold tabular">{inr(p.entry)}</p></div>
                        <div className="rounded-xl bg-red-50 dark:bg-red-950/50 p-3"><p className="text-[11px] text-gray-400">Stop-loss ({p.slPct}%)</p><p className="font-bold tabular text-red-600 dark:text-red-400">{inr(p.sl)}</p></div>
                        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 p-3"><p className="text-[11px] text-gray-400">Target 1 (2R)</p><p className="font-bold tabular text-emerald-600 dark:text-emerald-400">{inr(p.t1)}</p></div>
                        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 p-3"><p className="text-[11px] text-gray-400">Target 2</p><p className="font-bold tabular text-emerald-600 dark:text-emerald-400">{inr(p.t2)}</p></div>
                    </div>
                    <p className="text-xs text-gray-500">Reward to risk up to the first resistance: {p.rr}R{q && a.verdict !== 'Avoid' ? ` · ${q.qty} shares (${inr(q.invested)}) with your sizing` : ''}</p>
                </div>
            </Group>

            <Group title="Trend and momentum">
                <div className="grid grid-cols-2 divide-x divide-y divide-gray-50 dark:divide-slate-800">
                    <Stat k="Trend" v={a.trend} tone={a.trend === 'Uptrend' ? 'g' : a.trend === 'Downtrend' ? 'r' : undefined} />
                    <Stat k="RSI (14)" v={String(a.rsi)} tone={a.rsi > 75 ? 'r' : a.rsi >= 55 ? 'g' : undefined} />
                    <Stat k="20-DMA" v={vsDma(a.dma.d20)} />
                    <Stat k="50-DMA" v={vsDma(a.dma.d50)} />
                    <Stat k="200-DMA" v={`${vsDma(a.dma.d200)}${a.dma.rising200 ? ' ↑' : ' ↓'}`} />
                    <Stat k="Volume vs 20-day avg" v={a.volx + '×'} tone={a.volx >= 1.5 ? 'g' : undefined} />
                    <Stat k="52-week high" v={`${inr(a.hi52)} (${sign(a.fromHi52)})`} />
                    <Stat k="52-week low" v={inr(a.lo52)} />
                    <Stat k="1 week / 1 month" v={`${sign(a.r5)} / ${sign(a.r21)}`} />
                    <Stat k="3 months · traded/day" v={`${sign(a.r63)} · ₹${a.adv} Cr`} />
                </div>
            </Group>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Group title="Bull case">{a.bull.length ? a.bull.map((t) => <p key={t} className="px-4 py-3 text-sm">✓ {t}</p>) : <p className="px-4 py-3 text-sm text-gray-500">Nothing stands out.</p>}</Group>
                <Group title="Bear case">{a.bear.length ? a.bear.map((t) => <p key={t} className="px-4 py-3 text-sm">✗ {t}</p>) : <p className="px-4 py-3 text-sm text-gray-500">Nothing stands out.</p>}</Group>
            </div>
            <Link to={`/trades/new?sym=${encodeURIComponent(a.sym)}&entry=${a.close}&sl=${p.sl}&t1=${p.t1}&t2=${p.t2}`} className="block w-full h-12 rounded-2xl bg-blue-600 text-white font-bold text-center leading-[3rem]">I bought this: log a trade</Link>
            <p className="text-xs text-gray-400">Levels are worked out from daily prices with fixed rules. This is research to support your own decision, not investment advice.</p>
        </>
    );
}

function News({ sym }: { sym: string }) {
    const { data, error, loading, reload } = useApi<{ items: NewsItem[] }>(`/api/news?sym=${encodeURIComponent(sym)}`, 15 * 60_000);
    return (
        <>
            <div className="flex items-center justify-between">
                <p className="text-xs text-gray-500">Headlines from the last 60 days. Tap one to read it on the publisher's site.</p>
                <button onClick={reload} aria-label="Refresh news" className="text-gray-400 p-2 -mr-2"><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /></button>
            </div>
            {error && !data && <p className="text-sm text-amber-600">{error}</p>}
            {data && (data.items.length ? (
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-gray-100 dark:border-slate-800 shadow-sm divide-y divide-gray-50 dark:divide-slate-800 overflow-hidden">
                    {data.items.map((n) => (
                        <a key={n.link} href={n.link} target="_blank" rel="noopener noreferrer" className="flex gap-3 p-4 hover:bg-gray-50 dark:hover:bg-slate-800">
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold leading-snug">{n.title}</p>
                                <p className="text-xs text-gray-500 mt-1">{n.source}{n.date && <> · {ago(n.date)}</>}</p>
                            </div>
                            <ExternalLink size={14} className="text-gray-300 shrink-0 mt-1" />
                        </a>
                    ))}
                </div>
            ) : <p className="text-sm text-gray-500 py-6 text-center">No recent news found.</p>)}
            {!data && loading && <p className="text-sm text-gray-500">Loading news…</p>}
        </>
    );
}

export function StockPage() {
    const { sym = '' } = useParams();
    const u = BY.get(sym);
    const { stars, toggleStar } = useStore();
    const [tab, setTab] = useState<'analysis' | 'news'>(() => (location.hash === '#news' ? 'news' : 'analysis'));
    const { data: a, error, loading, reload } = useApi<StockAnalysis>(tab === 'analysis' ? `/api/stock?sym=${encodeURIComponent(sym)}` : null);
    const on = stars.has(sym);
    return (
        <SubPage title={u?.[1] ?? sym} subtitle={u ? `${sym} · ${CAP_NAME[u[3]]} cap · ${shortSector(u[2])}` : sym}>
            <div className="flex items-center gap-2 -mt-3">
                <div className="flex-1 grid grid-cols-2 p-1 rounded-2xl bg-gray-100 dark:bg-slate-800">
                    {(['analysis', 'news'] as const).map((t) => (
                        <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={cn('h-9 rounded-xl text-sm font-semibold capitalize', tab === t ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-gray-500')}>{t}</button>
                    ))}
                </div>
                <button onClick={() => toggleStar(sym)} aria-pressed={on} aria-label={on ? 'Remove from watchlist' : 'Add to watchlist'} className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 flex items-center justify-center">
                    <Star size={20} className={on ? 'fill-amber-400 text-amber-400' : 'text-gray-400'} />
                </button>
            </div>
            {tab === 'news' ? <News sym={sym} /> : (
                <>
                    {a ? <Analysis a={a} /> : loading ? <p className="text-sm text-gray-500">Analysing {sym}…</p> : null}
                    {error && <div className="flex items-center justify-between gap-3 text-sm text-amber-600"><span>{error}</span><button onClick={reload} className="font-semibold text-blue-600">Retry</button></div>}
                </>
            )}
        </SubPage>
    );
}
