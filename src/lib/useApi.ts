import { useCallback, useEffect, useState } from 'react';

type State<T> = { data: T | null; error: string | null; loading: boolean; at: number };
const mem = new Map<string, { data: unknown; at: number }>();
const KEY = 'bf-api:';

function cached<T>(url: string) {
    const m = mem.get(url);
    if (m) return m as { data: T; at: number };
    try { const v = localStorage.getItem(KEY + url); if (v) { const p = JSON.parse(v); mem.set(url, p); return p as { data: T; at: number }; } } catch { /* ignore */ }
    return null;
}

/** GET a JSON endpoint. Shows the last saved answer at once, then refreshes it when older than maxAge. */
export function useApi<T>(url: string | null, maxAge = 5 * 60_000) {
    const [st, setSt] = useState<State<T>>(() => { const c = url ? cached<T>(url) : null; return { data: c?.data ?? null, error: null, loading: !!url, at: c?.at ?? 0 }; });
    const load = useCallback(async (force = false) => {
        if (!url) return;
        const c = cached<T>(url);
        if (c) setSt({ data: c.data, error: null, loading: false, at: c.at });
        if (!force && c && Date.now() - c.at < maxAge) return;
        setSt((s) => ({ ...s, loading: true, error: null }));
        try {
            const r = await fetch(url, { cache: 'no-store' });
            const ct = r.headers.get('content-type') || '';
            if (!ct.includes('json')) throw new Error('Live data needs the app to be running on Vercel.');
            const d = await r.json();
            if (!r.ok || d.error) throw new Error(d.error || 'Request failed (' + r.status + ')');
            const e = { data: d, at: Date.now() };
            mem.set(url, e);
            try { localStorage.setItem(KEY + url, JSON.stringify(e)); } catch { /* storage full */ }
            setSt({ data: d, error: null, loading: false, at: e.at });
        } catch (e) {
            setSt((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : String(e) }));
        }
    }, [url, maxAge]);
    useEffect(() => { void load(); }, [load]);
    return { ...st, reload: () => load(true) };
}
