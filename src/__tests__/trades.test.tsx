// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import App from '../App';
import { tradeStatus, toCsv } from '../lib/trades';

const data = JSON.parse(readFileSync(process.cwd() + '/public/data.json', 'utf8'));

it('works out the trade status', () => {
    const t = { id: '1', sym: 'X', buyDate: '2026-12-01', entry: 100, qty: 10, sl: 93, t1: 114, t2: 121 };
    expect(tradeStatus(t, 92)).toBe('Stop hit');
    expect(tradeStatus(t, 94)).toBe('Near stop');
    expect(tradeStatus(t, 99)).toBe('In loss');
    expect(tradeStatus(t, 105)).toBe('In profit');
    expect(tradeStatus(t, 115)).toBe('Target 1 hit');
    expect(tradeStatus(t, 125)).toBe('Target 2 hit');
    expect(toCsv([{ ...t, exitPrice: 110, exitDate: '2026-12-05', notes: 'a, b' }]).split('\n')[1]).toBe('X,2026-12-01,100,10,93,114,121,2026-12-05,110,100,"a, b"');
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
    fireEvent.click(screen.getByRole('button', { name: 'Sold' }));
    fireEvent.change(screen.getByLabelText('Sell price'), { target: { value: String(b.close - 5) } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Closed trades')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('bf-trades')!)[0].exitPrice).toBe(b.close - 5);
});
