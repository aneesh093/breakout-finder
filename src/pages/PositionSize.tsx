import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { cn, inWords, positionSize, type Sizing } from '../lib/utils';
import { MARKETS, priceFmt, ticker } from '../lib/market';
import { Group, SubPage } from '../components/SubPage';

const Chips = <T extends number>({ values, value, onPick, fmt }: { values: T[]; value: number; onPick: (v: T) => void; fmt: (v: T) => string }) => (
    <div className="flex flex-wrap gap-2">
        {values.map((v) => (
            <button key={v} onClick={() => onPick(v)} aria-pressed={value === v}
                className={cn('px-3 h-8 rounded-full text-xs font-semibold border', value === v ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300')}>
                {fmt(v)}
            </button>
        ))}
    </div>
);

/** Number box that lets the user clear it while typing, and saves valid values */
function NumberInput({ label, value, onChange, prefix, suffix, step = 1, hint }: { label: string; value: number; onChange: (n: number) => void; prefix?: string; suffix?: string; step?: number; hint?: string }) {
    const [text, setText] = useState(String(value || ''));
    useEffect(() => { setText((t) => (Number(t) === value ? t : String(value || ''))); }, [value]);
    return (
        <label className="block">
            <span className="text-xs font-semibold text-gray-500">{label}</span>
            <div className="mt-1 flex items-center gap-2 h-12 px-4 rounded-2xl bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 focus-within:border-blue-500">
                {prefix && <span className="text-gray-400 font-bold">{prefix}</span>}
                <input type="number" inputMode="decimal" min={0} step={step} value={text} aria-label={label}
                    onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value !== '' && n >= 0) onChange(n); }}
                    className="flex-1 min-w-0 bg-transparent outline-none text-lg font-bold" />
                {suffix && <span className="text-gray-400 font-bold">{suffix}</span>}
            </div>
            {hint && <span className="block text-xs text-gray-400 mt-1">{hint}</span>}
        </label>
    );
}

export function PositionSize() {
    const { sizing, setSizing, data, market } = useStore();
    const fm = priceFmt(market), cur = MARKETS[market].cur, us = market === 'US';
    const set = (p: Partial<Sizing>) => setSizing(p);
    const risk = sizing.method === 'risk';

    const ideas = [
        ...(data?.breakouts ?? []).filter((b) => b.verdict === 'Take').map((b) => ({ sym: b.sym, entry: b.entry, sl: b.sl, kind: 'Breakout' })),
        ...(data?.support ?? []).filter((s) => s.verdict === 'Take').map((s) => ({ sym: s.sym, entry: s.entry, sl: s.sl, kind: 'Support' })),
    ];

    return (
        <SubPage title="Position sizing" subtitle="How many shares to buy for each idea">
            <Group title="Method">
                <div className="p-4 grid grid-cols-2 gap-2">
                    {([['risk', 'Risk-based', 'Recommended'], ['fixed', 'Fixed amount', `Same ${cur} per trade`]] as const).map(([m, t, d]) => (
                        <button key={m} onClick={() => set({ method: m })} aria-pressed={sizing.method === m}
                            className={cn('p-3 rounded-2xl border text-left', sizing.method === m ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-200 dark:border-slate-700')}>
                            <p className="text-sm font-bold">{t}</p>
                            <p className={cn('text-xs', sizing.method === m ? 'text-blue-100' : 'text-gray-500')}>{d}</p>
                        </button>
                    ))}
                </div>
            </Group>

            {risk ? (
                <>
                    <Group title="Capital" note={`Your total trading capital for ${MARKETS[market].label} stocks. Only you can see it; it is saved on this device.`}>
                        <div className="p-4 space-y-3">
                            <NumberInput label="Trading capital" prefix={cur} step={us ? 1000 : 10000} value={sizing.capital} onChange={(n) => set({ capital: n })} hint={sizing.capital ? cur + inWords(sizing.capital, market) : 'Enter your capital'} />
                            <Chips values={us ? [5000, 10000, 25000, 50000, 100000] : [100000, 200000, 500000, 1000000, 2500000]} value={sizing.capital} onPick={(v) => set({ capital: v })} fmt={(v) => cur + inWords(v, market).replace(' thousand', 'k')} />
                        </div>
                    </Group>
                    <Group title="Risk per trade" note={`If the stop-loss is hit you lose about ${fm((sizing.capital * sizing.riskPct) / 100)} on one trade.`}>
                        <div className="p-4 space-y-3">
                            <Chips values={[0.5, 1, 1.5, 2]} value={sizing.riskPct} onPick={(v) => set({ riskPct: v })} fmt={(v) => v + '%'} />
                            <NumberInput label="Custom risk" suffix="%" step={0.25} value={sizing.riskPct} onChange={(n) => set({ riskPct: Math.min(n, 10) })} />
                        </div>
                    </Group>
                    <Group title="Max in one stock" note={`No single trade will use more than ${fm((sizing.capital * sizing.maxPct) / 100)}. 100% means no limit.`}>
                        <div className="p-4">
                            <Chips values={[10, 20, 25, 50, 100]} value={sizing.maxPct} onPick={(v) => set({ maxPct: v })} fmt={(v) => v + '% of capital'} />
                        </div>
                    </Group>
                </>
            ) : (
                <Group title="Amount per trade" note="Every idea gets the same amount. The loss at the stop then depends on the stock's stop-loss %.">
                    <div className="p-4 space-y-3">
                        <NumberInput label="Amount per trade" prefix={cur} step={us ? 100 : 5000} value={sizing.fixedAmt} onChange={(n) => set({ fixedAmt: n })} hint={sizing.fixedAmt ? cur + inWords(sizing.fixedAmt, market) : 'Enter an amount'} />
                        <Chips values={us ? [500, 1000, 2500, 5000, 10000] : [10000, 25000, 50000, 100000, 200000]} value={sizing.fixedAmt} onPick={(v) => set({ fixedAmt: v })} fmt={(v) => cur + inWords(v, market).replace(' thousand', 'k')} />
                    </div>
                </Group>
            )}

            <Group title="Today's trade ideas" note={ideas.length ? undefined : 'No Take ideas in the latest scan.'}>
                {ideas.map((i) => {
                    const p = positionSize(i.entry, i.sl, sizing);
                    return (
                        <div key={i.kind + i.sym} className="p-4 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-bold text-sm">{ticker(i.sym)} <span className="text-[10px] font-semibold text-gray-400 uppercase">{i.kind}</span></p>
                                <p className="text-xs text-gray-500">Entry {fm(i.entry)} · SL {fm(i.sl)}</p>
                            </div>
                            <div className="text-right shrink-0">
                                <p className="font-black">{p ? p.qty + ' sh' : '—'}</p>
                                <p className="text-xs text-gray-500">{p ? `${fm(p.invested)} · risk ${fm(p.atRisk)}` : 'Set capital'}{p?.capped ? ' · capped' : ''}</p>
                            </div>
                        </div>
                    );
                })}
            </Group>

            <Group title="How it is worked out">
                <div className="p-4 text-sm text-gray-600 dark:text-gray-300 space-y-2">
                    {risk ? (
                        <>
                            <p><b>Shares</b> = (capital × risk %) ÷ (entry − stop-loss)</p>
                            <p>Then capped so the trade is no bigger than the max-in-one-stock limit.</p>
                        </>
                    ) : (
                        <p><b>Shares</b> = amount per trade ÷ entry price</p>
                    )}
                    <p className="text-xs text-gray-400">This is a sizing aid, not investment advice.</p>
                </div>
            </Group>
        </SubPage>
    );
}
