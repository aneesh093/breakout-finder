import { useStore } from '../store';
import { inr, positionSize } from '../lib/utils';
import { cn } from '../lib/utils';

const panel = 'bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm p-4';
const input = 'w-full h-11 px-3 rounded-xl bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-base';

export function Settings() {
    const { data, capital, setCapital, riskPct, setRiskPct, theme, setTheme } = useStore();
    const take = data?.breakouts.filter((b) => b.verdict === 'Take') ?? [];
    return (
        <div className="space-y-4 pb-12">
            <h2 className="text-lg font-bold">Settings</h2>
            <section className={panel}>
                <h3 className="font-bold mb-3">Position size</h3>
                <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-gray-500">Trading capital (₹)<input type="number" inputMode="numeric" min={0} value={capital} onChange={(e) => setCapital(+e.target.value)} className={input + ' mt-1'} /></label>
                    <label className="text-xs font-semibold text-gray-500">Risk per trade (%)<input type="number" inputMode="decimal" min={0} step={0.25} value={riskPct} onChange={(e) => setRiskPct(+e.target.value)} className={input + ' mt-1'} /></label>
                </div>
                <p className="text-xs text-gray-500 mt-3">Quantity is set so that hitting the stop-loss loses only {riskPct}% of your capital ({inr((capital * riskPct) / 100)}). It also shows on every breakout card.</p>
                {take.length > 0 && (
                    <table className="w-full mt-3 text-xs tabular">
                        <thead><tr className="text-gray-400 text-right"><th className="text-left font-semibold py-1">Take</th><th className="font-semibold">Entry</th><th className="font-semibold">Stop</th><th className="font-semibold">Qty</th><th className="font-semibold">Invested</th></tr></thead>
                        <tbody>{take.map((x) => { const z = positionSize(x.entry, x.sl, capital, riskPct); return (
                            <tr key={x.sym} className="border-t border-gray-100 dark:border-slate-800 text-right"><td className="text-left py-1.5 font-semibold">{x.sym}</td><td>{inr(x.entry)}</td><td>{inr(x.sl)}</td><td>{z ? z.qty.toLocaleString('en-IN') : '–'}</td><td>{z ? inr(z.invested) : '–'}</td></tr>); })}</tbody>
                    </table>
                )}
            </section>
            <section className={panel}>
                <h3 className="font-bold mb-3">Appearance</h3>
                <div className="grid grid-cols-3 gap-2">
                    {(['system', 'light', 'dark'] as const).map((t) => (
                        <button key={t} onClick={() => setTheme(t)} className={cn('h-10 rounded-xl text-sm font-semibold border capitalize', theme === t ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-200 dark:border-slate-700')}>{t}</button>
                    ))}
                </div>
            </section>
            <section className={panel + ' text-xs text-gray-500 dark:text-gray-400 space-y-2'}>
                <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">How the scan works</h3>
                {data && <p>Scanned {data.meta.scanned} of {data.meta.universe} stocks in Nifty 100 (Large), Midcap 150 (Mid) and Smallcap 250 (Small). Source: {data.meta.source}. A fresh scan runs every weekday after the close; the Update button runs one on demand.</p>}
                <p>A breakout closes above its highest close of the last 20 sessions or its 52-week high, on at least 1.5× the 20-day average volume, above the 50-DMA with the 50-DMA above (or the 200-DMA flat or rising), RSI(14) of 55 or more, in the top third of the day's range, no more than 4% past the level, with average daily traded value of ₹25 crore (Large, Mid) or ₹10 crore (Small).</p>
                <p>At support: an uptrend (above the 200-DMA, with the 50-DMA above the 200-DMA or the 200-DMA rising), a 3 to 15% pullback from the 20-day high, RSI(14) between 35 and 60, and today's low touching the 20, 50 or 200-DMA or the recent swing low (within 1.5%) while the close holds no more than 3% above it. Take needs a bounce: a green close in the top half of the day's range.</p>
                <p>Stop-loss is fixed: 5% Large, 7% Mid, 8% Small. Target 1 is 2× the risk; Target 2 is 3× the risk or the 52-week high, whichever is lower. If the 52-week high sits below Target 1 the trade fails the 1:2 rule and shows as Watch, as does RSI above 75. ASM/GSM lists and results dates are not checked.</p>
                <p><b className="text-gray-900 dark:text-gray-100">Not investment advice.</b> This is research to support your own decision. Claude is not a SEBI-registered advisor or research analyst. Prices may be delayed or differ from your broker.</p>
            </section>
        </div>
    );
}
