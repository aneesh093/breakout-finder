import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ScanData } from './lib/types';
import { DEFAULT_SIZING, type Sizing } from './lib/utils';

type Theme = 'system' | 'light' | 'dark';
type Status = { kind: 'idle' | 'loading' | 'updating' } | { kind: 'done'; changed: boolean } | { kind: 'error'; message: string };

interface Store {
    data: ScanData | null;
    status: Status;
    update: () => Promise<void>;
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
    const [data, setData] = useState<ScanData | null>(() => load<ScanData | null>('last-scan', null));
    const [status, setStatus] = useState<Status>({ kind: 'loading' });
    const [sizing, setSizingS] = useState<Sizing>(() => ({ ...DEFAULT_SIZING, capital: load('capital', DEFAULT_SIZING.capital), riskPct: load('risk', DEFAULT_SIZING.riskPct), ...load<Partial<Sizing>>('sizing', {}) }));
    const [stars, setStars] = useState(() => new Set(load<string[]>('stars', [])));
    const [theme, setThemeS] = useState<Theme>(() => (localStorage.getItem('bf-theme') as Theme) || 'system');

    const dataRef = useRef(data);
    useEffect(() => { dataRef.current = data; }, [data]);

    const keep = useCallback((d: ScanData) => { setData((cur) => { const n = newer(cur, d); if (n) save('last-scan', n); return n; }); }, []);

    // On open: show the saved scan right away, then fetch the daily snapshot
    useEffect(() => {
        fetch('/data.json?ts=' + Date.now(), { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d: ScanData) => keep(d))
            .catch(() => { /* offline: keep the saved scan */ })
            .finally(() => setStatus({ kind: 'idle' }));
    }, [keep]);

    const update = useCallback(async () => {
        setStatus({ kind: 'updating' });
        try {
            const r = await fetch('/api/scan', { cache: 'no-store' });
            const d = await r.json();
            if (!r.ok || d.error) throw new Error(d.error || 'Scan failed (' + r.status + ')');
            const changed = !dataRef.current || dataRef.current.meta.generated !== d.meta.generated;
            save('last-scan', d);
            setData(d);
            setStatus({ kind: 'done', changed });
            setTimeout(() => setStatus((st) => (st.kind === 'done' ? { kind: 'idle' } : st)), 5000);
        } catch (e) {
            setStatus({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
        }
    }, []);

    useEffect(() => {
        const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.classList.toggle('dark', dark);
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1120' : '#ffffff');
    }, [theme]);

    const value = useMemo<Store>(() => ({
        data, status, update,
        sizing, setSizing: (patch) => setSizingS((cur) => { const n = { ...cur, ...patch }; save('sizing', n); return n; }),
        stars, toggleStar: (s) => setStars((cur) => { const n = new Set(cur); if (n.has(s)) n.delete(s); else n.add(s); save('stars', [...n]); return n; }),
        theme, setTheme: (t) => { setThemeS(t); try { localStorage.setItem('bf-theme', t); } catch { /* ignore */ } },
    }), [data, status, update, sizing, stars, theme]);

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore() {
    const s = useContext(Ctx);
    if (!s) throw new Error('useStore outside StoreProvider');
    return s;
}
