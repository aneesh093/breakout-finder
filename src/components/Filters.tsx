import { Search, X } from 'lucide-react';
import type { Cap } from '../lib/types';
import { cn } from '../lib/utils';
import { useStore } from '../store';

export type FilterState = { q: string; caps: Set<Cap>; verdicts: Set<string> };
export const emptyFilters = (): FilterState => ({ q: '', caps: new Set(), verdicts: new Set() });
export const matches = (f: FilterState, x: { sym: string; name: string; sector: string; cap: Cap; verdict?: string }) =>
    (!f.q || `${x.sym} ${x.name} ${x.sector}`.toLowerCase().includes(f.q.toLowerCase())) &&
    (!f.caps.size || f.caps.has(x.cap)) && (!f.verdicts.size || !x.verdict || f.verdicts.has(x.verdict));

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button onClick={onClick} aria-pressed={on} className={cn('h-8 px-3.5 rounded-full text-xs font-semibold border shrink-0 transition-colors', on ? 'bg-gray-900 border-gray-900 text-white dark:bg-white dark:border-white dark:text-gray-900' : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-gray-600 dark:text-gray-300')}>{children}</button>
);

export function Filters({ f, set, verdicts }: { f: FilterState; set: (f: FilterState) => void; verdicts?: boolean }) {
    const caps = useStore().market === 'IN'; // the US list is the S&P 500, all large caps
    const toggle = <T,>(s: Set<T>, v: T) => { const n = new Set(s); if (n.has(v)) n.delete(v); else n.add(v); return n; };
    return (
        <div className="space-y-2.5 mb-4">
            <label className="flex items-center gap-2 h-11 px-3 rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 focus-within:ring-2 focus-within:ring-blue-500">
                <Search size={18} className="text-gray-400 shrink-0" />
                <input value={f.q} onChange={(e) => set({ ...f, q: e.target.value })} placeholder="Search stock or sector" className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-gray-400" />
                {f.q && <button onClick={() => set({ ...f, q: '' })} aria-label="Clear search" className="text-gray-400"><X size={18} /></button>}
            </label>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
                {verdicts && (['Take', 'Watch'] as const).map((v) => <Chip key={v} on={f.verdicts.has(v)} onClick={() => set({ ...f, verdicts: toggle(f.verdicts, v) })}>{v}</Chip>)}
                {verdicts && caps && <span className="w-px bg-gray-200 dark:bg-slate-700 shrink-0 my-1" />}
                {caps && (['L', 'M', 'S'] as const).map((c) => <Chip key={c} on={f.caps.has(c)} onClick={() => set({ ...f, caps: toggle(f.caps, c) })}>{{ L: 'Large cap', M: 'Mid cap', S: 'Small cap' }[c]}</Chip>)}
            </div>
        </div>
    );
}
