// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import App from '../App';
import { analyseBars } from '../lib/analyse';
import { marketDate, marketMinutes, marketOf, pnlFmt, priceFmt, ticker, yahooSymbol } from '../lib/market';
import { newsQuery } from '../lib/news';
import { runScan } from '../lib/scan';
import { GET as scanApi } from '../../api/scan';
import { GET as stockApi } from '../../api/stock';
import { toCsv, trades } from '../lib/trades';
import type { ScanData } from '../lib/types';
import { demoBars } from './fixtures/bars';

const india = JSON.parse(readFileSync(process.cwd() + '/public/data.json', 'utf8')) as ScanData;
const urls: string[] = [];
/** Yahoo's chart answer built from the demo series, scaled so 1 share trades like a liquid US stock */
const yahoo = async (url: string) => {
    urls.push(String(url));
    const b = demoBars();
    return new Response(JSON.stringify({ chart: { result: [{ timestamp: b.map((x) => x.t), indicators: { quote: [{ close: b.map((x) => x.c), high: b.map((x) => x.h), low: b.map((x) => x.l), volume: b.map((x) => x.v) }] } }] } }));
};

beforeEach(() => { cleanup(); localStorage.clear(); trades.reset(); urls.length = 0; window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never; });

it('keeps the two markets apart by symbol', () => {
    expect(marketOf('US:AAPL')).toBe('US');
    expect(marketOf('TCS')).toBe('IN');
    expect(ticker('US:BRK.B')).toBe('BRK.B');
    expect(yahooSymbol('US:BRK.B')).toBe('BRK-B');
    expect(yahooSymbol('M&M')).toBe('M&M.NS');
    expect(priceFmt('US')(1234.5)).toBe('$1,234.50');
    expect(priceFmt('IN')(1234.56)).toBe('₹1,234.6');
    expect(pnlFmt('US')(-3.456)).toBe('−$3.46');
});

it('uses New York dates and hours, in winter and summer time', () => {
    expect(marketDate(Date.parse('2026-12-30T02:00:00Z'), 'US')).toBe('2026-12-29');
    expect(marketDate(Date.parse('2026-12-29T20:00:00Z'), 'IN')).toBe('2026-12-30');
    expect(marketMinutes(Date.parse('2026-12-30T14:30:00Z'), 'US')).toBe(570);
    expect(marketMinutes(Date.parse('2026-07-01T13:30:00Z'), 'US')).toBe(570);
});

it('scans the S&P 500 in dollars', async () => {
    globalThis.fetch = vi.fn(yahoo) as never;
    const d = (await (await scanApi(new Request('https://x/api/scan?market=US'))).json()) as ScanData;
    expect(urls.some((u) => u.includes('/BRK-B?'))).toBe(true);
    expect(urls.some((u) => u.includes('.NS'))).toBe(false);
    expect(d.meta.indexName).toBe('S&P 500');
    expect(d.breakouts.length).toBe(d.meta.universe);
    expect(d.breakouts[0].sym).toMatch(/^US:/);
    expect(d.breakouts[0].sl).toBeCloseTo(d.breakouts[0].entry * 0.95, 1);
    expect(JSON.stringify(d)).not.toContain('₹');
    expect((await stockApi(new Request('https://x/api/stock?sym=US:AAPL'))).status).toBe(200);
    expect((await stockApi(new Request('https://x/api/stock?sym=US:NOPE'))).status).toBe(404);
});

it('analyses a US stock without rupees', () => {
    const a = analyseBars('US:AAPL', { name: 'Apple', sector: 'Information Technology', cap: 'L' }, demoBars(false))!;
    expect(JSON.stringify(a)).not.toContain('₹');
    expect(JSON.stringify(a)).toContain('$');
    expect(newsQuery('US:GOOGL')).toContain('("Alphabet" OR "GOOGL stock")');
});

it('exports the currency of each trade', () => {
    const t = { id: '1', sym: 'US:AAPL', buyDate: '2026-12-01', entry: 100, qty: 1, sl: 95, t1: 110, t2: 115, exitPrice: 100.5 };
    expect(toCsv([t]).split('\n')[1]).toBe('AAPL,swing,long,2026-12-01,100,1,95,110,115,,100.5,,0.5,,USD');
});

it('switches to US stocks, with their own sizing and trades', async () => {
    globalThis.fetch = vi.fn(yahoo) as never;
    const full = await runScan(12, 'US');
    const us = { ...full, breakouts: full.breakouts.slice(0, 3), near: [], missed: [], support: [] };
    globalThis.fetch = vi.fn(async (u: string) => new Response(JSON.stringify(String(u).includes('data-us') ? us : india), { headers: { 'content-type': String(u).startsWith('/api') ? 'text/html' : 'application/json' } })) as never;
    trades.add({ sym: 'TCS', buyDate: '2026-12-01', entry: 3000, qty: 1, sl: 2850, t1: 3300, t2: 3450 });
    window.history.pushState({}, '', '/');
    render(<App />);
    expect(await screen.findByText('Nifty 50')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^US/ }));
    const x = us.breakouts[0];
    expect(await screen.findByText(x.name)).toBeTruthy();
    expect(screen.getAllByText(/risk \$/).length).toBe(3);
    expect(document.querySelector('main')!.textContent).not.toContain('₹');
    expect(screen.queryByRole('button', { name: 'Small cap' })).toBeNull();
    // the Indian trade stays out of the US list, and a US trade is logged in dollars
    fireEvent.click(screen.getAllByRole('link', { name: /trades/i })[0]);
    expect(await screen.findByText('No open swing trades.')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: /Add trade/ }));
    fireEvent.change(await screen.findByLabelText('Search stock'), { target: { value: ticker(x.sym) } });
    fireEvent.click(await screen.findByText(x.name));
    await waitFor(() => expect((screen.getByLabelText('Buy price ($)') as HTMLInputElement).value).toBe(String(x.entry)));
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add trade' }));
    expect(await screen.findByText(new RegExp(`Bought 2 @ \\$`))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^India/ }));
    expect(await screen.findByText('Tata Consultancy Services')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('bf-market')!)).toBe('IN');
});
