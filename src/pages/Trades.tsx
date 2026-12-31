import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { BY, LISTS } from '../lib/stocks';
import { MARKETS, marketDate, marketOf, pnlFmt, priceFmt, ticker, type Market } from '../lib/market';
import type { Cap, StockAnalysis } from '../lib/types';
import { CAP_NAME, cn, shortSector } from '../lib/utils';
import { useApi } from '../lib/useApi';
import { autoExit, dir, isClosed, pnlAt, realised, toCsv, trades, tradeStatus, useTrades, type Bar, type Trade } from '../lib/trades';
import { useStore } from '../store';
import { Avatar, Tag } from '../components/Cards';
import { Group, SubPage } from '../components/SubPage';

const SL_PCT: Record<Cap, number> = { L: 5, M: 7, S: 8 };
const INTRADAY_SL = 1;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Today's date at the exchange: a US trade taken after midnight in India still belongs to the New York day */
const todayIn = (m: Market) => marketDate(Date.now(), m);
/** Trades of the market on screen, so rupee and dollar totals never mix */
const useMarketTrades = () => { const { market } = useStore(); return useTrades().filter((t) => marketOf(t.sym) === market); };
const pctTxt = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(2) + '%';
const tone = (n: number) => (n >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400');
const shortDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const kindOf = (t: Trade) => t.kind ?? 'swing';

/** Latest price and recent daily bars: live analysis if the server is reachable, otherwise today's scan close */
function usePrice(sym: string) {
    const { data } = useStore();
    const { data: a } = useApi<StockAnalysis>(`/api/stock?sym=${encodeURIComponent(sym)}`);
    if (a) return { price: a.close, bars: (a.recent ?? [{ d: a.date, h: a.close, l: a.close, c: a.close }]) as Bar[] };
    const s = data && [...data.breakouts, ...(data.support ?? []), ...data.near, ...data.missed].find((x) => x.sym === sym);
    return s ? { price: s.close, bars: [{ d: data!.meta.date, h: s.close, l: s.close, c: s.close }] } : null;
}

function Ladder({ t, price }: { t: Trade; price: number }) {
    const fm = priceFmt(marketOf(t.sym));
    const lo = Math.min(t.sl, t.t2, price), hi = Math.max(t.sl, t.t2, price);
    const raw = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
    const x = (v: number) => (dir(t) === 1 ? raw(v) : 100 - raw(v)); // stop always on the left
    return (
        <div className="mt-3">
            <div className="relative h-2 rounded-full bg-gray-100 dark:bg-slate-800">
                <div className="absolute inset-y-0 rounded-l-full bg-red-200 dark:bg-red-900/60" style={{ left: x(t.sl) + '%', width: x(t.entry) - x(t.sl) + '%' }} />
                <div className="absolute inset-y-0 rounded-r-full bg-emerald-200 dark:bg-emerald-900/60" style={{ left: x(t.entry) + '%', width: x(t.t2) - x(t.entry) + '%' }} />
                <div className="absolute -top-1 w-1 h-4 rounded-full bg-gray-900 dark:bg-white" style={{ left: `calc(${x(price)}% - 2px)` }} aria-label="Current price" />
            </div>
            <div className="flex justify-between text-[11px] text-gray-500 mt-1.5 tabular">
                <span>SL {fm(t.sl)}</span><span>Entry {fm(t.entry)}</span><span>T1 {fm(t.t1)}</span><span>T2 {fm(t.t2)}</span>
            </div>
        </div>
    );
}

function OpenTrade({ t, report }: { t: Trade; report: (id: string, v: number) => void }) {
    const navigate = useNavigate();
    const m = marketOf(t.sym), fm = priceFmt(m), money = pnlFmt(m);
    const live = usePrice(t.sym);
    const [closing, setClosing] = useState(false);
    const [exit, setExit] = useState('');
    const price = live?.price;
    const pnl = price != null ? pnlAt(t, price) : null;
    // Book the trade into P/L as soon as its target or stop shows up in the prices
    useEffect(() => {
        if (!live) return;
        const e = autoExit(t, live.bars, todayIn(m));
        if (e) trades.update(t.id, e);
    }, [live?.bars, t]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (pnl != null) report(t.id, pnl); }, [pnl]); // eslint-disable-line react-hooks/exhaustive-deps
    const st = price != null ? tradeStatus(t, price) : null;
    const stTone = st === 'Stop hit' || st === 'Near stop' ? 'red' : st === 'In loss' ? 'amber' : 'green';
    const name = BY.get(t.sym)?.[1] ?? ticker(t.sym);
    return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-4">
            <div className="flex items-center gap-3">
                <Avatar sym={t.sym} tone={pnl == null ? 'plain' : pnl >= 0 ? 'take' : 'watch'} />
                <Link to={`/stock/${encodeURIComponent(t.sym)}`} className="min-w-0 flex-1">
                    <p className="font-bold truncate leading-tight">{name}</p>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{t.side === 'short' ? 'Sold' : 'Bought'} {t.qty} @ {fm(t.entry)} · {shortDate(t.buyDate)}</p>
                </Link>
                <div className="text-right shrink-0">
                    {pnl != null ? <>
                        <p className={cn('font-bold tabular leading-tight', tone(pnl))}>{money(pnl)}</p>
                        <p className={cn('text-xs font-semibold tabular mt-0.5', tone(pnl))}>{pctTxt(((price! / t.entry - 1) * 100) * dir(t))}</p>
                    </> : <p className="text-xs text-gray-400">No live price</p>}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-3">
                {t.side === 'short' && <Tag tone="blue">Short</Tag>}
                {st && <Tag tone={stTone}>{st}</Tag>}
                {price != null && <span className="text-xs text-gray-500">Now {fm(price)}</span>}
                <span className="text-xs text-gray-400 ml-auto">Books at {t.bookAt === 't2' ? 'T2' : 'T1'}</span>
            </div>
            {price != null && <Ladder t={t} price={price} />}
            {closing ? (
                <div className="mt-3 flex items-center gap-2">
                    <input type="number" inputMode="decimal" value={exit} onChange={(e) => setExit(e.target.value)} placeholder="Exit price" aria-label="Exit price" className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 outline-none" />
                    <button onClick={() => { const p = Number(exit); if (p > 0) trades.update(t.id, { exitPrice: p, exitDate: todayIn(m), exitReason: 'Sold' }); }} className="h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-bold">Save</button>
                    <button onClick={() => setClosing(false)} aria-label="Cancel" className="h-10 w-10 flex items-center justify-center text-gray-400"><X size={18} /></button>
                </div>
            ) : (
                <div className="mt-3 flex items-center justify-end gap-4 text-xs font-semibold">
                    <button onClick={() => navigate(`/trades/${t.id}/edit`)} className="flex items-center gap-1 text-gray-500"><Pencil size={14} /> Edit</button>
                    <button onClick={() => { setExit(price != null ? String(price) : ''); setClosing(true); }} className="h-8 px-3 rounded-lg bg-gray-900 text-white dark:bg-white dark:text-gray-900">Exit now</button>
                </div>
            )}
        </div>
    );
}

function OpenList({ kind }: { kind: 'swing' | 'intraday' }) {
    const { market } = useStore();
    const fm = priceFmt(market), money = pnlFmt(market);
    const list = useMarketTrades().filter((t) => !isClosed(t) && kindOf(t) === kind);
    const [vals, setVals] = useState<Record<string, number>>({});
    const report = (id: string, v: number) => setVals((cur) => (cur[id] === v ? cur : { ...cur, [id]: v }));
    const invested = list.reduce((s, t) => s + t.entry * t.qty, 0);
    const priced = list.filter((t) => t.id in vals);
    const total = priced.reduce((s, t) => s + vals[t.id], 0);
    return (
        <>
            <div className="rounded-3xl p-5 text-white bg-gradient-to-br from-blue-600 to-indigo-700 shadow-lg shadow-blue-600/20 mb-5">
                <p className="text-xs font-semibold text-blue-100 uppercase tracking-wider">Open {kind} trades</p>
                <p className="text-3xl font-black tabular mt-1">{fm(invested)}</p>
                <p className="text-xs text-blue-100">in {list.length} trade{list.length === 1 ? '' : 's'}</p>
                {priced.length > 0 && <p className="mt-3 text-sm font-semibold">Running P/L <span className="font-black tabular">{money(total)}</span>{priced.length < list.length && <span className="text-blue-100 font-normal"> ({priced.length} of {list.length} priced)</span>}</p>}
            </div>
            <div className="space-y-3">
                {list.length ? list.map((t) => <OpenTrade key={t.id} t={t} report={report} />) : (
                    <p className="text-center text-sm text-gray-500 py-8">{kind === 'intraday' ? 'No open intraday trades. Intraday trades are squared off at the day\'s close if they don\'t hit the stop or target.' : 'No open swing trades.'}</p>
                )}
            </div>
        </>
    );
}

function PnlSection() {
    const { market } = useStore();
    const fm = priceFmt(market), money = pnlFmt(market);
    const all = useMarketTrades().filter(isClosed);
    const [f, setF] = useState<'all' | 'swing' | 'intraday'>('all');
    const list = all.filter((t) => f === 'all' || kindOf(t) === f).sort((a, b) => (b.exitDate ?? '').localeCompare(a.exitDate ?? ''));
    const net = list.reduce((s, t) => s + realised(t), 0);
    const wins = list.filter((t) => realised(t) > 0), losses = list.filter((t) => realised(t) <= 0);
    const avg = (a: Trade[]) => (a.length ? a.reduce((s, t) => s + realised(t), 0) / a.length : 0);
    const months = useMemo(() => {
        const m = new Map<string, number>();
        for (const t of list) { const k = (t.exitDate ?? t.buyDate).slice(0, 7); m.set(k, (m.get(k) ?? 0) + realised(t)); }
        return [...m.entries()];
    }, [list]);
    const exportCsv = () => {
        const url = URL.createObjectURL(new Blob([toCsv(trades.all())], { type: 'text/csv' }));
        const a = document.createElement('a'); a.href = url; a.download = `my-trades-${todayIn(market)}.csv`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const reasonTone = (r?: string) => (r?.startsWith('Target') ? 'green' : r === 'Stop-loss' ? 'red' : 'gray') as 'green' | 'red' | 'gray';
    return (
        <>
            <div className={cn('rounded-3xl p-5 text-white shadow-lg mb-4', net >= 0 ? 'bg-gradient-to-br from-emerald-600 to-teal-700 shadow-emerald-600/20' : 'bg-gradient-to-br from-red-600 to-rose-700 shadow-red-600/20')}>
                <p className="text-xs font-semibold text-white/80 uppercase tracking-wider">Booked P/L{f !== 'all' && ` · ${f}`}</p>
                <p className="text-3xl font-black tabular mt-1">{money(net)}</p>
                <p className="text-xs text-white/80">from {list.length} closed trade{list.length === 1 ? '' : 's'}</p>
                <div className="grid grid-cols-3 gap-2 mt-4">
                    <div className="rounded-2xl bg-white/15 p-3"><p className="text-[11px] text-white/80">Win rate</p><p className="font-bold tabular">{list.length ? Math.round((wins.length / list.length) * 100) + '%' : '—'}</p></div>
                    <div className="rounded-2xl bg-white/15 p-3"><p className="text-[11px] text-white/80">Avg win</p><p className="font-bold tabular">{wins.length ? money(avg(wins)) : '—'}</p></div>
                    <div className="rounded-2xl bg-white/15 p-3"><p className="text-[11px] text-white/80">Avg loss</p><p className="font-bold tabular">{losses.length ? money(avg(losses)) : '—'}</p></div>
                </div>
            </div>
            <div className="flex gap-2 mb-4">
                {(['all', 'swing', 'intraday'] as const).map((k) => (
                    <button key={k} onClick={() => setF(k)} aria-pressed={f === k} className={cn('h-8 px-3.5 rounded-full text-xs font-semibold border capitalize', f === k ? 'bg-gray-900 border-gray-900 text-white dark:bg-white dark:border-white dark:text-gray-900' : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300')}>{k}</button>
                ))}
            </div>
            {months.length > 1 && (
                <div className="mb-5"><Group title="By month">
                    {months.map(([m, v]) => <div key={m} className="px-4 py-3 flex justify-between text-sm"><span>{new Date(m + '-15').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span><span className={cn('font-bold tabular', tone(v))}>{money(v)}</span></div>)}
                </Group></div>
            )}
            <Group title="Closed trades">
                {list.length ? list.map((t) => {
                    const p = realised(t);
                    return (
                        <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-bold text-sm flex items-center gap-2">{ticker(t.sym)} <Tag tone={reasonTone(t.exitReason)}>{t.exitReason ?? 'Sold'}</Tag></p>
                                <p className="text-xs text-gray-500 mt-1">{kindOf(t) === 'intraday' ? 'Intraday' : 'Swing'}{t.side === 'short' ? ' short' : ''} · {t.qty} × {fm(t.entry)} → {fm(t.exitPrice!)} · {t.exitDate && shortDate(t.exitDate)}</p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                                <div className="text-right"><p className={cn('font-bold tabular text-sm', tone(p))}>{money(p)}</p><p className={cn('text-xs tabular', tone(p))}>{pctTxt(((t.exitPrice! / t.entry - 1) * 100) * dir(t))}</p></div>
                                <Link to={`/trades/${t.id}/edit`} aria-label={'Edit ' + ticker(t.sym)} className="text-gray-400"><Pencil size={16} /></Link>
                            </div>
                        </div>
                    );
                }) : <p className="p-4 text-sm text-gray-500">No closed trades yet. Trades land here when they hit the target or stop, or when you exit them.</p>}
            </Group>
            {all.length > 0 && <button onClick={exportCsv} className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Download size={16} /> Export all trades as CSV</button>}
        </>
    );
}

type Tab = 'swing' | 'intraday' | 'pl';
export function Trades() {
    const [qs, setQs] = useSearchParams();
    const tab = (qs.get('tab') as Tab) || 'swing';
    const list = useMarketTrades();
    const count = (k: 'swing' | 'intraday') => list.filter((t) => !isClosed(t) && kindOf(t) === k).length;
    return (
        <div className="pb-12">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold">My trades</h2>
                <Link to={`/trades/new${tab === 'intraday' ? '?kind=intraday' : ''}`} className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-blue-600 text-white text-sm font-bold"><Plus size={16} /> Add trade</Link>
            </div>
            <div className="grid grid-cols-3 p-1 rounded-2xl bg-gray-100 dark:bg-slate-800 mb-4" role="tablist">
                {([['swing', `Swing${count('swing') ? ` (${count('swing')})` : ''}`], ['intraday', `Intraday${count('intraday') ? ` (${count('intraday')})` : ''}`], ['pl', 'P/L']] as const).map(([k, label]) => (
                    <button key={k} role="tab" aria-selected={tab === k} onClick={() => setQs({ tab: k }, { replace: true })} className={cn('h-9 rounded-xl text-sm font-semibold', tab === k ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-gray-500')}>{label}</button>
                ))}
            </div>
            {tab === 'pl' ? <PnlSection /> : <OpenList kind={tab} />}
        </div>
    );
}

function Field({ label, value, onChange, type = 'number', hint }: { label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string }) {
    return (
        <label className="block p-4">
            <span className="text-xs font-semibold text-gray-500">{label}</span>
            <input type={type} inputMode={type === 'number' ? 'decimal' : undefined} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
                className="mt-1 w-full h-11 px-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 outline-none focus:border-blue-500 text-base font-semibold" />
            {hint && <span className="block text-xs text-gray-400 mt-1">{hint}</span>}
        </label>
    );
}

function Toggle<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
    return (
        <div className="p-4">
            <p className="text-xs font-semibold text-gray-500 mb-2">{label}</p>
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
                {options.map(([v, l]) => <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v} className={cn('h-10 rounded-xl text-sm font-semibold border', value === v ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300')}>{l}</button>)}
            </div>
        </div>
    );
}

export function TradeForm() {
    const { id } = useParams();
    const [qs] = useSearchParams();
    const navigate = useNavigate();
    const { data, market, setMarket } = useStore();
    const existing = useTrades().find((t) => t.id === id);
    const [sym, setSym] = useState(existing?.sym ?? qs.get('sym') ?? '');
    const [q, setQ] = useState('');
    const [kind, setKind] = useState<'swing' | 'intraday'>(existing?.kind ?? (qs.get('kind') === 'intraday' ? 'intraday' : 'swing'));
    const [side, setSide] = useState<'long' | 'short'>(existing?.side ?? 'long');
    const [bookAt, setBookAt] = useState<'t1' | 't2'>(existing?.bookAt ?? 't1');
    const scan = (s: string) => data && [...data.breakouts, ...(data.support ?? [])].find((x) => x.sym === s);
    const s = (n?: number) => (n == null ? '' : String(n));
    const [f, setF] = useState(() => ({
        buyDate: existing?.buyDate ?? todayIn(sym ? marketOf(sym) : market), entry: s(existing?.entry) || (qs.get('entry') ?? ''), qty: s(existing?.qty),
        sl: s(existing?.sl) || (qs.get('sl') ?? ''), t1: s(existing?.t1) || (qs.get('t1') ?? ''), t2: s(existing?.t2) || (qs.get('t2') ?? ''),
        notes: existing?.notes ?? '', exitPrice: s(existing?.exitPrice), exitDate: existing?.exitDate ?? '',
    }));
    // The scan may arrive after the form opens: fill empty swing plan fields from it then
    useEffect(() => {
        const x = !existing && sym && kind === 'swing' ? scan(sym) : undefined;
        if (x) setF((cur) => ({ ...cur, entry: cur.entry || String(x.entry), sl: cur.sl || String(x.sl), t1: cur.t1 || String(x.t1), t2: cur.t2 || String(x.t2) }));
    }, [data, sym]); // eslint-disable-line react-hooks/exhaustive-deps
    const set = (k: keyof typeof f) => (v: string) => setF((cur) => ({ ...cur, [k]: v }));
    const u = BY.get(sym);
    const mkt = sym ? marketOf(sym) : market, cur = MARKETS[mkt].cur, fm = priceFmt(mkt);
    const cap = u?.[3] ?? 'M';
    const entry = Number(f.entry);
    const k = kind === 'intraday' && side === 'short' ? -1 : 1;
    const slPct = kind === 'intraday' ? INTRADAY_SL : SL_PCT[cap];
    const fillRule = () => {
        if (!(entry > 0)) return;
        const sl = r2(entry * (1 - (k * slPct) / 100)), R = Math.abs(entry - sl);
        setF((cur) => ({ ...cur, sl: String(sl), t1: String(r2(entry + k * 2 * R)), t2: String(r2(entry + k * 3 * R)) }));
    };
    const pick = (p: string) => {
        setSym(p); setQ('');
        const x = kind === 'swing' ? scan(p) : undefined;
        if (x) setF((cur) => ({ ...cur, entry: String(x.entry), sl: String(x.sl), t1: String(x.t1), t2: String(x.t2) }));
    };
    const hits = q.trim() ? LISTS[market].filter(([a, n]) => ticker(a).toLowerCase().startsWith(q.toLowerCase()) || n.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
    const num = (v: string) => Number(v);
    const m = (v: number) => v * k;
    const ok = sym && entry > 0 && num(f.qty) > 0 && num(f.sl) > 0 && m(num(f.sl)) < m(entry) && m(num(f.t1)) > m(entry) && m(num(f.t2)) >= m(num(f.t1));
    const save = () => {
        if (!ok) return;
        const exit = f.exitPrice ? { exitPrice: num(f.exitPrice), exitDate: f.exitDate || todayIn(mkt), exitReason: existing?.exitPrice === num(f.exitPrice) ? existing?.exitReason : 'Sold' as const } : { exitPrice: undefined, exitDate: undefined, exitReason: undefined };
        const t = { sym, kind, side: kind === 'intraday' ? side : 'long' as const, bookAt, buyDate: f.buyDate, entry, qty: Math.floor(num(f.qty)), sl: num(f.sl), t1: num(f.t1), t2: num(f.t2), notes: f.notes.trim() || undefined, ...exit };
        if (existing) trades.update(existing.id, t); else trades.add(t);
        if (mkt !== market) setMarket(mkt); // so the saved trade is on screen
        navigate(`/trades?tab=${t.exitPrice != null ? 'pl' : kind}`, { replace: true });
    };
    const risk = entry > 0 && num(f.sl) > 0 && num(f.qty) > 0 ? Math.abs(entry - num(f.sl)) * num(f.qty) : null;
    return (
        <SubPage title={existing ? 'Edit trade' : 'Add trade'} subtitle="Record a trade you have taken">
            <Group title="Stock">
                {sym ? (
                    <div className="p-4 flex items-center gap-3">
                        <Avatar sym={sym} tone="plain" />
                        <div className="min-w-0 flex-1"><p className="font-bold truncate">{u?.[1] ?? ticker(sym)}</p><p className="text-xs text-gray-500">{ticker(sym)}{u && <> · {CAP_NAME[u[3]]} cap · {shortSector(u[2])}</>}</p></div>
                        {!existing && <button onClick={() => setSym('')} className="text-xs font-semibold text-blue-600">Change</button>}
                    </div>
                ) : (
                    <div className="p-4">
                        <label className="flex items-center gap-2 h-11 px-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700">
                            <Search size={18} className="text-gray-400" />
                            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or symbol" aria-label="Search stock" className="flex-1 min-w-0 bg-transparent outline-none text-base" autoFocus />
                        </label>
                        {hits.map(([a, n]) => <button key={a} onClick={() => pick(a)} className="w-full text-left py-2.5 border-b border-gray-50 dark:border-slate-800 last:border-0"><span className="font-semibold text-sm">{n}</span> <span className="text-xs text-gray-500">{ticker(a)}</span></button>)}
                    </div>
                )}
            </Group>
            <Group title="Trade type" note={kind === 'intraday' ? 'Intraday trades still open at the end of the day are squared off at that day\'s close.' : undefined}>
                <Toggle label="Type" value={kind} onChange={setKind} options={[['swing', 'Swing'], ['intraday', 'Intraday']]} />
                {kind === 'intraday' && <Toggle label="Direction" value={side} onChange={setSide} options={[['long', 'Buy first'], ['short', 'Short sell']]} />}
            </Group>
            <Group title={side === 'short' && kind === 'intraday' ? 'Sell' : 'Purchase'}>
                <div className="grid grid-cols-2">
                    <Field label={side === 'short' && kind === 'intraday' ? `Sell price (${cur})` : `Buy price (${cur})`} value={f.entry} onChange={set('entry')} />
                    <Field label="Quantity" value={f.qty} onChange={set('qty')} />
                </div>
                <Field label="Date" type="date" value={f.buyDate} onChange={set('buyDate')} />
            </Group>
            <Group title="Plan" note={risk != null ? `If the stop-loss is hit you lose about ${fm(mkt === 'US' ? risk : Math.round(risk))}.` : undefined}>
                <Field label={`Stop-loss (${cur})`} value={f.sl} onChange={set('sl')} />
                <div className="grid grid-cols-2">
                    <Field label={`Target 1 (${cur})`} value={f.t1} onChange={set('t1')} />
                    <Field label={`Target 2 (${cur})`} value={f.t2} onChange={set('t2')} />
                </div>
                <div className="px-4 pb-4">
                    <button onClick={fillRule} disabled={!(entry > 0)} className="text-xs font-semibold text-blue-600 dark:text-blue-400 disabled:text-gray-400">Fill with {slPct}% stop, 2R and 3R targets</button>
                </div>
                <Toggle label="Move to P/L automatically when it hits" value={bookAt} onChange={setBookAt} options={[['t1', 'Target 1'], ['t2', 'Target 2']]} />
                <Field label="Notes (optional)" type="text" value={f.notes} onChange={set('notes')} />
            </Group>
            {existing && (
                <Group title="Exit" note="Leave the exit price empty while the trade is still open.">
                    <div className="grid grid-cols-2">
                        <Field label={`Exit price (${cur})`} value={f.exitPrice} onChange={set('exitPrice')} />
                        <Field label="Exit date" type="date" value={f.exitDate} onChange={set('exitDate')} />
                    </div>
                </Group>
            )}
            {!ok && sym && f.entry && f.qty && <p className="text-xs text-amber-600">{k === 1 ? 'The stop must be below the entry price and the targets above it.' : 'For a short trade the stop must be above the sell price and the targets below it.'}</p>}
            <button onClick={save} disabled={!ok} className="w-full h-12 rounded-2xl bg-blue-600 text-white font-bold disabled:opacity-40">{existing ? 'Save changes' : 'Add trade'}</button>
            {existing && <button onClick={() => { trades.remove(existing.id); navigate('/trades', { replace: true }); }} className="w-full h-11 rounded-2xl text-red-600 font-semibold flex items-center justify-center gap-2"><Trash2 size={16} /> Delete trade</button>}
        </SubPage>
    );
}
