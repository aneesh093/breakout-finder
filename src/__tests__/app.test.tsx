// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import App from '../App';

const data = JSON.parse(readFileSync(process.cwd() + '/public/data.json', 'utf8'));

describe('Breakout Finder', () => {
    it('shows the scan, position size and runs a live update', async () => {
        window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
        const live = { ...data, meta: { ...data.meta, generated: '2099-01-01T10:00:00Z' } };
        globalThis.fetch = vi.fn(async (url: string) => new Response(JSON.stringify(String(url).startsWith('/api/scan') ? live : data))) as never;
        render(<App />);
        const first = data.breakouts[0];
        expect(await screen.findByText(first.name)).toBeTruthy();
        expect(screen.getAllByText(/risk ₹/).length).toBe(data.breakouts.length);
        fireEvent.click(screen.getByRole('button', { name: /update/i }));
        await waitFor(() => expect(screen.getByText(/Updated with the latest prices/)).toBeTruthy());
        fireEvent.click(screen.getAllByRole('link', { name: /settings/i })[0]);
        fireEvent.click(await screen.findByText('Position sizing'));
        // Separate page: change capital and the quantities update
        const box = await screen.findByLabelText('Trading capital');
        fireEvent.click(screen.getByRole('button', { name: /Fixed amount/ }));
        expect(await screen.findByLabelText('Amount per trade')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: /Risk-based/ }));
        fireEvent.change(await screen.findByLabelText('Trading capital'), { target: { value: '1000000' } });
        expect(JSON.parse(localStorage.getItem('bf-sizing')!).capital).toBe(1000000);
        expect(box).toBeTruthy();
    });
});
