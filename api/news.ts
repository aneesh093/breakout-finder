// Recent headlines for one stock: GET /api/news?sym=STARHEALTH or ?sym=US:AAPL
import { fetchNews } from '../src/lib/news.js';
import { VALID_SYM } from '../src/lib/market.js';

export async function GET(req: Request): Promise<Response> {
    const sym = (new URL(req.url).searchParams.get('sym') || '').toUpperCase();
    if (!VALID_SYM.test(sym)) return Response.json({ error: 'Unknown symbol' }, { status: 400 });
    try {
        return Response.json({ sym, items: await fetchNews(sym) }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=300' } });
    } catch (e) {
        return Response.json({ error: String(e instanceof Error ? e.message : e) }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
}
