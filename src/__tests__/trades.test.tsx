// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import App from '../App';
import { autoExit, tradeStatus, toCsv } from '../lib/trades';

const data = JSON.parse(readFileSync(process.cwd() + '/public/data.json', 'utf8'));

it('works out the trade status', () => {
    const t = { id: '1', sym: 'X', buyDate: '2026-12-01', entry: 100, qty: 10, sl: 93, t1: 114, t2: 121 };
    expect(tradeStatus(t, 92)).toBe('Stop hit');
    expect(tradeStatus(t, 94)).toBe('Near stop');
    expect(tradeStatus(t, 99)).toBe('In loss');
    expect(tradeStatus(t, 105)).toBe('In profit');
    expect(tradeStatus(t, 115)).toBe('Target 1 hit');
    expect(tradeStatus(t, 125)).toBe('Target 2 hit');
    expect(toCsv([{ ...t, exitPrice: 110, exitDate: '2026-12-05', exitReason: 'Sold', notes: 'a, b' }]).split('\n')[1]).toBe('X,swing,long,2026-12-01,100,10,93,114,121,2026-12-05,110,Sold,100,"a, b",INR');
    const short = { ...t, kind: 'intraday' as const, side: 'short' as const, sl: 101, t1: 98, t2: 97 };
    expect(tradeStatus(short, 97.5)).toBe('Target 1 hit');
    expect(tradeStatus(short, 101.5)).toBe('Stop hit');
});

it('books a trade into P/L when the target or stop is touched', () => {
    const t = { id: '1', sym: 'X', buyDate: '2026-12-02', entry: 100, qty: 10, sl: 93, t1: 114, t2: 121 };
    const bars = [
        { d: '2026-12-01', h: 130, l: 80, c: 100 },   // before the trade: ignored
        { d: '2026-12-02', h: 105, l: 98, c: 103 },
        { d: '2026-12-03', h: 115, l: 104, c: 112 },  // touches T1
        { d: '2026-12-04', h: 122, l: 110, c: 120 },
    ];
    expect(autoExit(t, bars, '2026-12-04')).toEqual({ exitPrice: 114, exitDate: '2026-12-03', exitReason: 'Target 1' });
    expect(autoExit({ ...t, bookAt: 't2' }, bars, '2026-12-04')).toEqual({ exitPrice: 121, exitDate: '2026-12-04', exitReason: 'Target 2' });
    expect(autoExit({ ...t, sl: 99 }, bars, '2026-12-04')).toMatchObject({ exitPrice: 99, exitReason: 'Stop-loss' });
    expect(autoExit({ ...t, t1: 200, t2: 300 }, bars, '2026-12-04')).toBeNull();
    // intraday: only its own day counts, then squared off at that day's close
    const intra = { ...t, kind: 'intraday' as const };
    expect(autoExit(intra, bars, '2026-12-02')).toBeNull();
    expect(autoExit(intra, bars, '2026-12-03')).toEqual({ exitPrice: 103, exitDate: '2026-12-02', exitReason: 'Squared off' });
    // short intraday: target below
    expect(autoExit({ ...intra, side: 'short', sl: 106, t1: 98, t2: 96 }, bars, '2026-12-02')).toMatchObject({ exitPrice: 98, exitReason: 'Target 1' });
});

it('adds a scanned stock as a trade, shows P&L, and closes it', async () => {
    localStorage.clear();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    // no live server: prices come from the saved scan
    globalThis.fetch = vi.fn(async (url: string) => String(url).startsWith('/api/') ? new Response('<html>', { headers: { 'content-type': 'text/html' } }) : new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })) as never;
    const b = data.breakouts[0];
    window.history.pushState({}, '', `/trades/new?sym=${b.sym}`);
    render(<App />);
    await screen.findByText(b.name);
    await waitFor(() => expect((screen.getByLabelText('Buy price (₹)') as HTMLInputElement).value).toBe(String(b.entry)));
    expect((screen.getByLabelText('Stop-loss (₹)') as HTMLInputElement).value).toBe(String(b.sl));
    fireEvent.change(screen.getByLabelText('Buy price (₹)'), { target: { value: String(b.close - 10) } });
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add trade' }));
    expect(await screen.findByText('My trades')).toBeTruthy();
    expect((await screen.findAllByText('+₹100')).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Exit now' }));
    fireEvent.change(screen.getByLabelText('Exit price'), { target: { value: String(b.close - 5) } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(screen.getByRole('tab', { name: 'P/L' }));
    expect(await screen.findByText('Closed trades')).toBeTruthy();
    expect(screen.getAllByText(/^\+₹50(\.00)?$/).length).toBeGreaterThan(0);
    expect(JSON.parse(localStorage.getItem('bf-trades')!)[0].exitPrice).toBe(b.close - 5);
});
