// Live analysis of one stock for the watchlist: GET /api/stock?sym=STARHEALTH or ?sym=US:AAPL
import { analyseStock } from '../src/lib/analyse.js';
import { VALID_SYM } from '../src/lib/market.js';

export async function GET(req: Request): Promise<Response> {
    const sym = (new URL(req.url).searchParams.get('sym') || '').toUpperCase();
    if (!VALID_SYM.test(sym)) return Response.json({ error: 'Unknown symbol' }, { status: 400 });
    try {
        const a = await analyseStock(sym);
        if (!a) return Response.json({ error: 'No data for ' + sym }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
        return Response.json(a, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' } });
    } catch (e) {
        return Response.json({ error: String(e instanceof Error ? e.message : e) }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
}
