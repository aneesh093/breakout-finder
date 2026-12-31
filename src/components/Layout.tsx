import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { TrendingUp, Briefcase, LifeBuoy, Star, Settings, RefreshCw } from 'lucide-react';
import { cn, scanTime } from '../lib/utils';

const shortDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const timeOnly = (iso: string) => { const d = new Date(iso); const today = new Date().toDateString() === d.toDateString(); return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', ...(today ? {} : { day: 'numeric', month: 'short' }) }); };
import { MARKETS, type Market } from '../lib/market';
import { useStore } from '../store';

const NAV = [
    { to: '/', label: 'Breakouts', icon: TrendingUp },
    { to: '/support', label: 'Support', icon: LifeBuoy },
    { to: '/watchlist', label: 'Watchlist', icon: Star },
    { to: '/trades', label: 'Trades', icon: Briefcase },
    { to: '/settings', label: 'Settings', icon: Settings },
];

export function Layout() {
    const { data, status, update, market, setMarket } = useStore();
    const { pathname } = useLocation();
    const onStock = /^\/(stock\/|trades\/.)/.test(pathname); // these pages belong to one stock, so its own market applies
    const busy = status.kind === 'updating';
    return (
        <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900 dark:bg-slate-950 dark:text-gray-100">
            {/* Sidebar (wide screens) */}
            <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-800 px-3 py-5 z-30">
                <p className="px-3 mb-6 text-lg font-black">Breakout Finder</p>
                <nav className="space-y-1" aria-label="Main">
                    {NAV.map(({ to, label, icon: Icon }) => (
                        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold', isActive ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800')}>
                            <Icon size={20} /> {label}
                        </NavLink>
                    ))}
                </nav>
            </aside>

            <main className="flex-1 pb-24 lg:pb-8 lg:pl-60">
                <div className="p-4 max-w-md lg:max-w-3xl lg:px-8 lg:py-6 mx-auto">
                    <header className="flex items-center justify-between gap-3 mb-4">
                        <div className="min-w-0">
                            <h1 className="text-2xl font-bold lg:hidden">Breakout Finder</h1>
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                {data ? <>{data.meta.provisional ? <span className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400"><span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />Live</span> : shortDate(data.meta.date) + ' close'}{data.meta.generated && <> · updated {timeOnly(data.meta.generated)}</>}</> : status.kind === 'loading' ? 'Loading…' : 'No scan yet'}
                            </p>
                        </div>
                        <button onClick={update} disabled={busy} className="shrink-0 flex items-center gap-2 h-10 px-3.5 rounded-xl bg-blue-600 text-white text-sm font-bold shadow-sm hover:bg-blue-700 active:scale-95 transition-transform disabled:opacity-80">
                            <RefreshCw size={18} className={cn(busy && 'animate-spin')} /> {busy ? 'Updating' : 'Update'}
                        </button>
                    </header>
                    {!onStock && (
                        <div className="grid grid-cols-2 p-1 rounded-2xl bg-gray-100 dark:bg-slate-800 mb-4" role="group" aria-label="Market">
                            {(Object.keys(MARKETS) as Market[]).map((m) => (
                                <button key={m} onClick={() => setMarket(m)} aria-pressed={market === m} className={cn('h-9 rounded-xl text-sm font-semibold', market === m ? 'bg-white dark:bg-slate-950 shadow-sm' : 'text-gray-500')}>
                                    {MARKETS[m].label} <span className="text-xs font-normal text-gray-400">{MARKETS[m].listName}</span>
                                </button>
                            ))}
                        </div>
                    )}
                    <UpdateNotice />
                    <Outlet key={onStock ? 'stock' : market} />
                </div>
            </main>

            {/* Bottom Navigation (phones) */}
            <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 safe-area-bottom z-20" aria-label="Main">
                <div className="flex justify-around items-center h-16 max-w-md mx-auto px-2">
                    {NAV.map(({ to, label, icon: Icon }) => (
                        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cn('flex flex-col items-center justify-center w-full h-full space-y-1', isActive ? 'text-blue-600 dark:text-blue-400' : 'text-gray-500 dark:text-gray-400')}>
                            <Icon size={24} />
                            <span className="text-[10px] font-medium">{label}</span>
                        </NavLink>
                    ))}
                </div>
            </nav>
        </div>
    );
}

function UpdateNotice() {
    const { status, data } = useStore();
    if (status.kind === 'updating')
        return <p className="mb-4 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-200 text-sm px-4 py-3">Scanning 500 stocks with the latest prices. This takes about 20 to 40 seconds.</p>;
    if (status.kind === 'done')
        return <p className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 text-sm px-4 py-3">{status.changed ? 'Updated with the latest prices' : 'Already up to date'} ({scanTime(data?.meta.generated)}).</p>;
    if (status.kind === 'error')
        return <p className="mb-4 rounded-xl bg-red-50 dark:bg-red-950 text-red-800 dark:text-red-200 text-sm px-4 py-3">Couldn't fetch new prices right now ({status.message}). You're seeing the last scan; try again in a minute.</p>;
    return null;
}
