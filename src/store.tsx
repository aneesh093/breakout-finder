import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ScanData } from './lib/types';
import { DEFAULT_SIZING, DEFAULT_SIZING_US, type Sizing } from './lib/utils';
import { MARKETS, type Market } from './lib/market';

type Theme = 'system' | 'light' | 'dark';
type Status = { kind: 'idle' | 'loading' | 'updating' } | { kind: 'done'; changed: boolean } | { kind: 'error'; message: string };

interface Store {
    /** The market on screen. data, status, update and sizing all belong to it. */
    market: Market; setMarket: (m: Market) => void;
    data: ScanData | null;
    status: Status;
    update: () => Promise<void>;
    sizings: Record<Market, Sizing>;
    sizing: Sizing; setSizing: (patch: Partial<Sizing>) => void;
    stars: Set<string>; toggleStar: (s: string) => void;
    theme: Theme; setTheme: (t: Theme) => void;
}

const Ctx = createContext<Store | null>(null);

const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem('bf-' + k); return v === null ? d : (JSON.parse(v) as T); } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem('bf-' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } };
const newer = (a: ScanData | null, b: ScanData | null) => {
    if (!a) return b; if (!b) return a;
    return (a.meta.generated || a.meta.date) >= (b.meta.generated || b.meta.date) ? a : b;
};

export function StoreProvider({ children }: { children: ReactNode }) {
    const [market, setMarketS] = useState<Market>(() => (load<string>('market', 'IN') === 'US' ? 'US' : 'IN'));
    const [datas, setDatas] = useState<Record<Market, ScanData | null>>(() => ({ IN: load('last-scan', null), US: load('last-scan-us', null) }));
    const [statuses, setStatuses] = useState<Record<Market, Status>>({ IN: { kind: 'loading' }, US: { kind: 'loading' } });
    const [sizings, setSizings] = useState<Record<Market, Sizing>>(() => ({
        IN: { ...DEFAULT_SIZING, capital: load('capital', DEFAULT_SIZING.capital), riskPct: load('risk', DEFAULT_SIZING.riskPct), ...load<Partial<Sizing>>('sizing', {}) },
        US: { ...DEFAULT_SIZING_US, ...load<Partial<Sizing>>('sizing-us', {}) },
    }));
    const [stars, setStars] = useState(() => new Set(load<string[]>('stars', [])));
    const [theme, setThemeS] = useState<Theme>(() => (localStorage.getItem('bf-theme') as Theme) || 'system');

    const dataRef = useRef(datas);
    useEffect(() => { dataRef.current = datas; }, [datas]);
    const setStatus = useCallback((m: Market, f: Status | ((s: Status) => Status)) => setStatuses((cur) => ({ ...cur, [m]: typeof f === 'function' ? f(cur[m]) : f })), []);

    const keep = useCallback((m: Market, d: ScanData) => { setDatas((cur) => { const n = newer(cur[m], d); if (n) save('last-scan' + MARKETS[m].key, n); return { ...cur, [m]: n }; }); }, []);

    // On open and on switching market: show the saved scan right away, then fetch the daily snapshot
    useEffect(() => {
        fetch(MARKETS[market].dataUrl + '?ts=' + Date.now(), { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d: ScanData) => keep(market, d))
            .catch(() => { /* offline: keep the saved scan */ })
            .finally(() => setStatus(market, (st) => (st.kind === 'loading' ? { kind: 'idle' } : st)));
    }, [keep, market, setStatus]);

    const update = useCallback(async () => {
        setStatus(market, { kind: 'updating' });
        try {
            const r = await fetch('/api/scan' + (market === 'US' ? '?market=US' : ''), { cache: 'no-store' });
            const d = await r.json();
            if (!r.ok || d.error) throw new Error(d.error || 'Scan failed (' + r.status + ')');
            const old = dataRef.current[market];
            const changed = !old || old.meta.generated !== d.meta.generated;
            save('last-scan' + MARKETS[market].key, d);
            setDatas((cur) => ({ ...cur, [market]: d }));
            setStatus(market, { kind: 'done', changed });
            setTimeout(() => setStatus(market, (st) => (st.kind === 'done' ? { kind: 'idle' } : st)), 5000);
        } catch (e) {
            setStatus(market, { kind: 'error', message: e instanceof Error ? e.message : String(e) });
        }
    }, [market, setStatus]);

    useEffect(() => {
        const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.classList.toggle('dark', dark);
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1120' : '#ffffff');
    }, [theme]);

    const value = useMemo<Store>(() => ({
        market, setMarket: (m) => { setMarketS(m); save('market', m); },
        data: datas[market], status: statuses[market], update,
        sizings, sizing: sizings[market],
        setSizing: (patch) => setSizings((cur) => { const n = { ...cur[market], ...patch }; save('sizing' + MARKETS[market].key, n); return { ...cur, [market]: n }; }),
        stars, toggleStar: (s) => setStars((cur) => { const n = new Set(cur); if (n.has(s)) n.delete(s); else n.add(s); save('stars', [...n]); return n; }),
        theme, setTheme: (t) => { setThemeS(t); try { localStorage.setItem('bf-theme', t); } catch { /* ignore */ } },
    }), [market, datas, statuses, update, sizings, stars, theme]);

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
    const s = useContext(Ctx);
    if (!s) throw new Error('useStore outside StoreProvider');
    return s;
}
