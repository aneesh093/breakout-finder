import { describe, expect, it } from 'vitest';
import { analyseBars } from '../lib/analyse';
import { newsQuery, parseRss } from '../lib/news';
import { demoBars } from './fixtures/bars';

describe('stock analysis', () => {
    it('finds a breakout, support below and a valid plan', () => {
        const a = analyseBars('DEMO', { name: 'Demo', sector: 'IT', cap: 'M' }, demoBars())!;
        expect(a.setup).toBe('Breakout');
        expect(a.supports.length).toBeGreaterThan(0);
        expect(a.supports.every((s) => s.price < a.close)).toBe(true);
        expect(a.resistances.every((s) => s.price > a.close)).toBe(true);
        expect(a.plan.sl).toBeCloseTo(a.plan.entry * 0.93, 1);
        expect(a.plan.t1).toBeCloseTo(a.plan.entry + 2 * (a.plan.entry - a.plan.sl), 1);
        expect(a.spark).toHaveLength(120);
    });
    it('needs enough history', () => {
        expect(analyseBars('X', { name: 'X', sector: 'IT', cap: 'L' }, demoBars().slice(0, 100))).toBeNull();
    });
});

describe('news', () => {
    it('parses Google News RSS', () => {
        const xml = `<rss><channel><item><title>Stock to buy today: Star Health (₹604) &amp; more - BusinessLine</title><link>https://news.google.com/rss/articles/abc?oc=5</link><pubDate>Tue, 08 Dec 2026 01:00:00 GMT</pubDate><source url="https://x">BusinessLine</source></item><item><title>Newer - Univest</title><link>https://news.google.com/rss/articles/def?oc=5</link><pubDate>Tue, 08 Dec 2026 04:04:00 GMT</pubDate><source url="https://y">Univest</source></item></channel></rss>`;
        const items = parseRss(xml);
        expect(items).toHaveLength(2);
        expect(items[0]).toMatchObject({ title: 'Newer', source: 'Univest' });
        expect(items[1].title).toBe('Stock to buy today: Star Health (₹604) & more');
    });
    it('builds a query from the company name', () => {
        expect(newsQuery('MEDANTA')).toContain('"Global Health" OR "Medanta"');
    });
});
