// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import App from '../App';
import { analyseBars } from '../lib/analyse';
import { demoBars } from './fixtures/bars';

const data = JSON.parse(readFileSync(process.cwd() + '/public/data.json', 'utf8'));

it('adds a stock to the watchlist, shows its analysis and news', async () => {
    localStorage.clear();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    const a = analyseBars('TCS', { name: 'Tata Consultancy Services', sector: 'Information Technology', cap: 'L' }, demoBars())!;
    const news = { sym: 'TCS', items: [{ title: 'TCS wins a large deal', link: 'https://news.google.com/rss/articles/x', source: 'Mint', date: new Date().toISOString() }] };
    globalThis.fetch = vi.fn(async (url: string) => {
        const u = String(url);
        const body = u.startsWith('/api/stock') ? a : u.startsWith('/api/news') ? news : data;
        return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
    }) as never;
    window.history.pushState({}, '', '/watchlist');
    render(<App />);
    fireEvent.change(await screen.findByLabelText('Add a stock'), { target: { value: 'tata consul' } });
    fireEvent.click(await screen.findByText('Tata Consultancy Services'));
    expect(await screen.findByText('Breakout')).toBeTruthy();
    expect(screen.getByText('Resistance')).toBeTruthy();
    fireEvent.click(screen.getByText('Tata Consultancy Services'));
    expect(await screen.findByText('Trade plan')).toBeTruthy();
    expect(screen.getByText('Support (below)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'news' }));
    expect(await screen.findByText('TCS wins a large deal')).toBeTruthy();
});
