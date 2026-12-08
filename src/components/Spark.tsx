import type { Level } from '../lib/types';

/** Price line for the last 6 months with the nearest support (green) and resistance (red) drawn across */
export function Spark({ data, supports, resistances }: { data: number[]; supports: Level[]; resistances: Level[] }) {
    const W = 340, H = 150, pad = 4;
    const lines = [...supports.slice(0, 2), ...resistances.slice(0, 2)].map((l) => l.price);
    const lo = Math.min(...data, ...lines), hi = Math.max(...data, ...lines);
    const y = (v: number) => pad + (H - 2 * pad) * (1 - (v - lo) / (hi - lo || 1));
    const x = (i: number) => (i / (data.length - 1)) * W;
    const path = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const up = data[data.length - 1] >= data[0];
    return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-36" role="img" aria-label="Price chart, last 6 months">
            <defs>
                <linearGradient id="sparkfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={up ? '#10b981' : '#ef4444'} stopOpacity="0.18" /><stop offset="1" stopColor={up ? '#10b981' : '#ef4444'} stopOpacity="0" /></linearGradient>
            </defs>
            {supports.slice(0, 2).map((l) => <line key={'s' + l.price} x1="0" x2={W} y1={y(l.price)} y2={y(l.price)} stroke="#10b981" strokeDasharray="4 4" strokeWidth="1" />)}
            {resistances.slice(0, 2).map((l) => <line key={'r' + l.price} x1="0" x2={W} y1={y(l.price)} y2={y(l.price)} stroke="#ef4444" strokeDasharray="4 4" strokeWidth="1" />)}
            <path d={`${path}L${W},${H}L0,${H}Z`} fill="url(#sparkfill)" />
            <path d={path} fill="none" stroke={up ? '#10b981' : '#ef4444'} strokeWidth="2" strokeLinejoin="round" />
        </svg>
    );
}
