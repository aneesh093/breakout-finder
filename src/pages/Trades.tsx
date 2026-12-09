import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import universe from '../lib/universe';
import type { Cap, StockAnalysis } from '../lib/types';
import { CAP_NAME, cn, inr, shortSector } from '../lib/utils';
import { useApi } from '../lib/useApi';
import { toCsv, trades, tradeStatus, useTrades, type Trade } from '../lib/trades';
import { useStore } from '../store';
import { Avatar, Tag } from '../components/Cards';
import { Group, SubPage } from '../components/SubPage';

const U = universe as [string, string, string, Cap][];
const BY = new Map(U.map((u) => [u[0], u]));
const SL_PCT: Record<Cap, number> = { L: 5, M: 7, S: 8 };
const r2 = (n: number) => Math.round(n * 100) / 100;
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const money = (n: number) => (n >= 0 ? '+' : '−') + inr(Math.abs(Math.round(n)));
const pctTxt = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n).toFixed(2) + '%';
const tone = (n: number) => (n >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400');

/** Latest price: live analysis if the server is reachable, otherwise today's scan, otherwise none */
function usePrice(sym: string, skip: boolean) {
    const { data } = useStore();
    const { data: a } = useApi<StockAnalysis>(skip ? null : `/api/stock?sym=${encodeURIComponent(sym)}`);
    if (a) return { price: a.close, chg: a.chg, asOf: a.date };
    const s = data && [...data.breakouts, ...(data.support ?? []), ...data.near, ...data.missed].find((x) => x.sym === sym);
    return s ? { price: s.close, chg: 'chg' in s ? (s.chg as number) : undefined, asOf: data!.meta.date } : null;
}

function Ladder({ t, price }: { t: Trade; price: number }) {
    const lo = Math.min(t.sl, price), hi = Math.max(t.t2, price);
    const x = (v: number) => ((v - lo) / (hi - lo || 1)) * 100;
    return (
        <div className="mt-3">
            <div className="relative h-2 rounded-full bg-gray-100 dark:bg-slate-800">
                <div className="absolute inset-y-0 rounded-l-full bg-red-200 dark:bg-red-900/60" style={{ left: x(t.sl) + '%', width: x(t.entry) - x(t.sl) + '%' }} />
                <div className="absolute inset-y-0 rounded-r-full bg-emerald-200 dark:bg-emerald-900/60" style={{ left: x(t.entry) + '%', width: x(t.t2) - x(t.entry) + '%' }} />
                <div className="absolute -top-1 w-1 h-4 rounded-full bg-gray-900 dark:bg-white" style={{ left: `calc(${x(price)}% - 2px)` }} aria-label="Current price" />
            </div>
            <div className="flex justify-between text-[11px] text-gray-500 mt-1.5 tabular">
                <span>SL {inr(t.sl)}</span><span>Entry {inr(t.entry)}</span><span>T1 {inr(t.t1)}</span><span>T2 {inr(t.t2)}</span>
            </div>
        </div>
    );
}

function OpenTrade({ t }: { t: Trade }) {
    const navigate = useNavigate();
    const live = usePrice(t.sym, false);
    const [closing, setClosing] = useState(false);
    const [exit, setExit] = useState('');
    const price = live?.price;
    const pnl = price != null ? (price - t.entry) * t.qty : null;
    const st = price != null ? tradeStatus(t, price) : null;
    const stTone = st === 'Stop hit' || st === 'Near stop' ? 'red' : st?.startsWith('Target') ? 'green' : st === 'In profit' ? 'green' : 'amber';
    const name = BY.get(t.sym)?.[1] ?? t.sym;
    return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-4">
            <div className="flex items-center gap-3">
                <Avatar sym={t.sym} tone={pnl == null ? 'plain' : pnl >= 0 ? 'take' : 'watch'} />
                <Link to={`/stock/${encodeURIComponent(t.sym)}`} className="min-w-0 flex-1">
                    <p className="font-bold truncate leading-tight">{name}</p>
                    <p className="text-xs text-gray-500 truncate mt-0.5">{t.qty} sh @ {inr(t.entry)} · {new Date(t.buyDate + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                </Link>
                <div className="text-right shrink-0">
                    {pnl != null ? <>
                        <p className={cn('font-bold tabular leading-tight', tone(pnl))}>{money(pnl)}</p>
                        <p className={cn('text-xs font-semibold tabular mt-0.5', tone(pnl))}>{pctTxt((price! / t.entry - 1) * 100)}</p>
                    </> : <p className="text-xs text-gray-400">No live price</p>}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-3">
                {st && <Tag tone={stTone}>{st}</Tag>}
                {price != null && <span className="text-xs text-gray-500">Now {inr(price)} · value {inr(price * t.qty)}</span>}
            </div>
            {price != null && <Ladder t={t} price={price} />}
            {st === 'Stop hit' && <p className="text-xs text-red-600 dark:text-red-400 mt-2">The price is at or below your stop-loss. Your plan says exit.</p>}
            {st === 'Target 1 hit' && <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-2">Target 1 reached. Many traders book part of the position here and move the stop to entry.</p>}
            {closing ? (
                <div className="mt-3 flex items-center gap-2">
                    <input type="number" inputMode="decimal" value={exit} onChange={(e) => setExit(e.target.value)} placeholder="Sell price" aria-label="Sell price" className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 outline-none" />
                    <button onClick={() => { const p = Number(exit); if (p > 0) trades.update(t.id, { exitPrice: p, exitDate: today() }); }} className="h-10 px-4 rounded-xl bg-blue-600 text-white text-sm font-bold">Save</button>
                    <button onClick={() => setClosing(false)} aria-label="Cancel" className="h-10 w-10 flex items-center justify-center text-gray-400"><X size={18} /></button>
                </div>
            ) : (
                <div className="mt-3 flex items-center justify-end gap-4 text-xs font-semibold">
                    <button onClick={() => navigate(`/trades/${t.id}/edit`)} className="flex items-center gap-1 text-gray-500"><Pencil size={14} /> Edit</button>
                    <button onClick={() => { setExit(price != null ? String(price) : ''); setClosing(true); }} className="h-8 px-3 rounded-lg bg-gray-900 text-white dark:bg-white dark:text-gray-900">Sold</button>
                </div>
            )}
        </div>
    );
}

function ClosedTrade({ t }: { t: Trade }) {
    const pnl = (t.exitPrice! - t.entry) * t.qty;
    return (
        <div className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
                <p className="font-bold text-sm">{t.sym}</p>
                <p className="text-xs text-gray-500">{t.qty} sh · {inr(t.entry)} → {inr(t.exitPrice!)} · sold {t.exitDate && new Date(t.exitDate + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
                <div className="text-right"><p className={cn('font-bold tabular text-sm', tone(pnl))}>{money(pnl)}</p><p className={cn('text-xs tabular', tone(pnl))}>{pctTxt((t.exitPrice! / t.entry - 1) * 100)}</p></div>
                <Link to={`/trades/${t.id}/edit`} aria-label={'Edit ' + t.sym} className="text-gray-400"><Pencil size={16} /></Link>
            </div>
        </div>
    );
}

/** Total P&L across open trades, using the same price source as each card */
function Summary({ open, closed }: { open: Trade[]; closed: Trade[] }) {
    const realised = closed.reduce((s, t) => s + (t.exitPrice! - t.entry) * t.qty, 0);
    const invested = open.reduce((s, t) => s + t.entry * t.qty, 0);
    const wins = closed.filter((t) => t.exitPrice! > t.entry).length;
    return (
        <div className="rounded-3xl p-5 text-white bg-gradient-to-br from-blue-600 to-indigo-700 shadow-lg shadow-blue-600/20 mb-5">
            <p className="text-xs font-semibold text-blue-100 uppercase tracking-wider">Open positions</p>
            <p className="text-3xl font-black tabular mt-1">{inr(invested)}</p>
            <p className="text-xs text-blue-100">invested in {open.length} trade{open.length === 1 ? '' : 's'}</p>
            <OpenPnl open={open} />
            <div className="grid grid-cols-2 gap-2 mt-3">
                <div className="rounded-2xl bg-white/10 p-3"><p className="text-[11px] text-blue-100">Booked P&L</p><p className="font-bold tabular">{money(realised)}</p></div>
                <div className="rounded-2xl bg-white/10 p-3"><p className="text-[11px] text-blue-100">Win rate</p><p className="font-bold tabular">{closed.length ? `${Math.round((wins / closed.length) * 100)}% of ${closed.length}` : '—'}</p></div>
            </div>
        </div>
    );
}

function OpenPnl({ open }: { open: Trade[] }) {
    // each trade fetches its own price, so a hidden probe per trade reports back and we add them up
    const [vals, setVals] = useState<Record<string, number>>({});
    const total = open.reduce((s, t) => s + (vals[t.id] ?? 0), 0);
    const known = open.filter((t) => t.id in vals).length;
    return (
        <>
            {open.map((t) => <PnlProbe key={t.id} t={t} report={(v) => setVals((cur) => (cur[t.id] === v ? cur : { ...cur, [t.id]: v }))} />)}
            {known > 0 && <p className="mt-3 text-sm font-semibold">Unrealised P&L <span className="font-black tabular">{money(total)}</span>{known < open.length && <span className="text-blue-100 font-normal"> ({known} of {open.length} priced)</span>}</p>}
        </>
    );
}
function PnlProbe({ t, report }: { t: Trade; report: (v: number) => void }) {
    const live = usePrice(t.sym, false);
    const v = live ? (live.price - t.entry) * t.qty : null;
    useEffect(() => { if (v != null) report(v); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
}

export function Trades() {
    const list = useTrades();
    const open = list.filter((t) => t.exitPrice == null);
    const closed = list.filter((t) => t.exitPrice != null);
    const exportCsv = () => {
        const url = URL.createObjectURL(new Blob([toCsv(list)], { type: 'text/csv' }));
        const a = document.createElement('a'); a.href = url; a.download = `my-trades-${today()}.csv`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return (
        <div className="pb-12">
            <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-bold">My trades</h2>
                <Link to="/trades/new" className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-blue-600 text-white text-sm font-bold"><Plus size={16} /> Add trade</Link>
            </div>
            {list.length === 0 ? (
                <div className="text-center py-12 px-6">
                    <p className="font-semibold">No trades yet</p>
                    <p className="text-sm text-gray-500 mt-1">Add a stock you've bought to track its profit or loss against your stop-loss and targets. Trades are saved on this device only.</p>
                </div>
            ) : (
                <>
                    <Summary open={open} closed={closed} />
                    <div className="space-y-3">{open.map((t) => <OpenTrade key={t.id} t={t} />)}</div>
                    {closed.length > 0 && <div className="mt-6"><Group title="Closed trades">{closed.map((t) => <ClosedTrade key={t.id} t={t} />)}</Group></div>}
                    <button onClick={exportCsv} className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Download size={16} /> Export as CSV</button>
                    <p className="text-xs text-gray-400 mt-3">Prices come from the latest scan or live data and may be delayed. Trades are saved on this device only. Not investment advice.</p>
                </>
            )}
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

export function TradeForm() {
    const { id } = useParams();
    const [qs] = useSearchParams();
    const navigate = useNavigate();
    const { data } = useStore();
    const existing = useTrades().find((t) => t.id === id);
    const [sym, setSym] = useState(existing?.sym ?? qs.get('sym') ?? '');
    const [q, setQ] = useState('');
    const scan = (s: string) => data && [...data.breakouts, ...(data.support ?? [])].find((x) => x.sym === s);
    const pre = !existing && sym ? scan(sym) : undefined;
    const s = (n?: number) => (n == null ? '' : String(n));
    const [f, setF] = useState(() => ({
        buyDate: existing?.buyDate ?? today(), entry: s(existing?.entry ?? pre?.entry) || (qs.get('entry') ?? ''), qty: s(existing?.qty),
        sl: s(existing?.sl ?? pre?.sl) || (qs.get('sl') ?? ''), t1: s(existing?.t1 ?? pre?.t1) || (qs.get('t1') ?? ''), t2: s(existing?.t2 ?? pre?.t2) || (qs.get('t2') ?? ''),
        notes: existing?.notes ?? '', exitPrice: s(existing?.exitPrice), exitDate: existing?.exitDate ?? '',
    }));
    // The scan may arrive after the form opens: fill empty plan fields from it then
    useEffect(() => {
        const x = !existing && sym ? scan(sym) : undefined;
        if (x) setF((cur) => ({ ...cur, entry: cur.entry || String(x.entry), sl: cur.sl || String(x.sl), t1: cur.t1 || String(x.t1), t2: cur.t2 || String(x.t2) }));
    }, [data, sym]); // eslint-disable-line react-hooks/exhaustive-deps
    const set = (k: keyof typeof f) => (v: string) => setF((cur) => ({ ...cur, [k]: v }));
    const u = BY.get(sym);
    const cap = u?.[3] ?? 'M';
    const entry = Number(f.entry);
    // Fill stop and targets from the cap's fixed % rule when they are empty
    const fillRule = () => {
        if (!(entry > 0)) return;
        const sl = r2(entry * (1 - SL_PCT[cap] / 100)), R = entry - sl;
        setF((cur) => ({ ...cur, sl: String(sl), t1: String(r2(entry + 2 * R)), t2: String(r2(entry + 3 * R)) }));
    };
    const pick = (p: string) => {
        setSym(p); setQ('');
        const x = scan(p);
        if (x) setF((cur) => ({ ...cur, entry: String(x.entry), sl: String(x.sl), t1: String(x.t1), t2: String(x.t2) }));
    };
    const hits = q.trim() ? U.filter(([a, n]) => a.toLowerCase().startsWith(q.toLowerCase()) || n.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
    const num = (v: string) => Number(v);
    const ok = sym && entry > 0 && num(f.qty) > 0 && num(f.sl) > 0 && num(f.sl) < entry && num(f.t1) > entry && num(f.t2) >= num(f.t1);
    const save = () => {
        if (!ok) return;
        const t = { sym, buyDate: f.buyDate, entry, qty: Math.floor(num(f.qty)), sl: num(f.sl), t1: num(f.t1), t2: num(f.t2), notes: f.notes.trim() || undefined,
            exitPrice: f.exitPrice ? num(f.exitPrice) : undefined, exitDate: f.exitPrice ? f.exitDate || today() : undefined };
        if (existing) trades.update(existing.id, t); else trades.add(t);
        navigate('/trades', { replace: true });
    };
    const risk = entry > 0 && num(f.sl) > 0 && num(f.qty) > 0 ? (entry - num(f.sl)) * num(f.qty) : null;
    return (
        <SubPage title={existing ? 'Edit trade' : 'Add trade'} subtitle="Record a stock you have bought">
            <Group title="Stock">
                {sym ? (
                    <div className="p-4 flex items-center gap-3">
                        <Avatar sym={sym} tone="plain" />
                        <div className="min-w-0 flex-1"><p className="font-bold truncate">{u?.[1] ?? sym}</p><p className="text-xs text-gray-500">{sym}{u && <> · {CAP_NAME[u[3]]} cap · {shortSector(u[2])}</>}</p></div>
                        {!existing && <button onClick={() => setSym('')} className="text-xs font-semibold text-blue-600">Change</button>}
                    </div>
                ) : (
                    <div className="p-4">
                        <label className="flex items-center gap-2 h-11 px-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700">
                            <Search size={18} className="text-gray-400" />
                            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or symbol" aria-label="Search stock" className="flex-1 min-w-0 bg-transparent outline-none text-base" autoFocus />
                        </label>
                        {hits.map(([a, n]) => <button key={a} onClick={() => pick(a)} className="w-full text-left py-2.5 border-b border-gray-50 dark:border-slate-800 last:border-0"><span className="font-semibold text-sm">{n}</span> <span className="text-xs text-gray-500">{a}</span></button>)}
                    </div>
                )}
            </Group>
            <Group title="Purchase">
                <div className="grid grid-cols-2">
                    <Field label="Buy price (₹)" value={f.entry} onChange={set('entry')} />
                    <Field label="Quantity" value={f.qty} onChange={set('qty')} />
                </div>
                <Field label="Buy date" type="date" value={f.buyDate} onChange={set('buyDate')} />
            </Group>
            <Group title="Plan" note={risk != null ? `If the stop-loss is hit you lose about ${inr(Math.round(risk))}.` : undefined}>
                <Field label="Stop-loss (₹)" value={f.sl} onChange={set('sl')} />
                <div className="grid grid-cols-2">
                    <Field label="Target 1 (₹)" value={f.t1} onChange={set('t1')} />
                    <Field label="Target 2 (₹)" value={f.t2} onChange={set('t2')} />
                </div>
                <div className="px-4 pb-4">
                    <button onClick={fillRule} disabled={!(entry > 0)} className="text-xs font-semibold text-blue-600 dark:text-blue-400 disabled:text-gray-400">Use my rule: {SL_PCT[cap]}% stop, 2R and 3R targets</button>
                </div>
                <Field label="Notes (optional)" type="text" value={f.notes} onChange={set('notes')} />
            </Group>
            {existing && (
                <Group title="Sold" note="Leave the sell price empty while the trade is still open.">
                    <div className="grid grid-cols-2">
                        <Field label="Sell price (₹)" value={f.exitPrice} onChange={set('exitPrice')} />
                        <Field label="Sell date" type="date" value={f.exitDate} onChange={set('exitDate')} />
                    </div>
                </Group>
            )}
            {!ok && (sym || f.entry) && <p className="text-xs text-amber-600">Fill in the stock, buy price and quantity. The stop must be below the buy price and the targets above it.</p>}
            <button onClick={save} disabled={!ok} className="w-full h-12 rounded-2xl bg-blue-600 text-white font-bold disabled:opacity-40">{existing ? 'Save changes' : 'Add trade'}</button>
            {existing && <button onClick={() => { trades.remove(existing.id); navigate('/trades', { replace: true }); }} className="w-full h-11 rounded-2xl text-red-600 font-semibold flex items-center justify-center gap-2"><Trash2 size={16} /> Delete trade</button>}
        </SubPage>
    );
}
