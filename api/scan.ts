// Vercel serverless function: runs a fresh scan on demand (the app's Update button): GET /api/scan or /api/scan?market=US
// Responses are cached at Vercel's edge for 5 minutes so repeated taps don't re-download 500 stocks.
import { runScan } from '../src/lib/scan.js';

export async function GET(req: Request): Promise<Response> {
    try {
        const data = await runScan(16, new URL(req.url).searchParams.get('market') === 'US' ? 'US' : 'IN');
        return Response.json(data, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' } });
    } catch (e) {
        return Response.json({ error: String(e instanceof Error ? e.message : e) }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
}
