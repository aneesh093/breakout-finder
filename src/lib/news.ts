// Headlines for one stock from Google News (India or US edition, by market). Only titles and links are shown;
// tapping a headline opens the publisher's article.
import { INFO } from './scan.js';
import { marketOf, ticker } from './market.js';
import type { NewsItem } from './types.js';

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const tag = (s: string, t: string) => { const m = s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? decode(m[1]).trim() : ''; };

export function newsQuery(sym: string) {
    const name = (INFO.get(sym) as { name: string } | undefined)?.name ?? sym;
    const main = name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
    if (marketOf(sym) === 'US') return `("${main}" OR "${ticker(sym)} stock") (share OR shares OR stock OR earnings OR NYSE OR Nasdaq) when:60d`;
    const alt = name.match(/\((.*?)\)/)?.[1];
    const terms = [main, alt].filter(Boolean).map((t) => `"${t}"`).join(' OR ');
    return `(${terms}) (share OR shares OR stock OR results OR NSE) when:60d`;
}

export function parseRss(xml: string): NewsItem[] {
    return xml.split('<item>').slice(1).map((raw) => {
        const it = raw.split('</item>')[0];
        const source = tag(it, 'source');
        let title = tag(it, 'title');
        if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
        const d = new Date(tag(it, 'pubDate'));
        return { title, link: tag(it, 'link'), source, date: isNaN(+d) ? '' : d.toISOString() };
    }).filter((x) => x.title && /^https:\/\//.test(x.link))
        .sort((a, b) => b.date.localeCompare(a.date));
}

export async function fetchNews(sym: string): Promise<NewsItem[]> {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(newsQuery(sym))}&${marketOf(sym) === 'US' ? 'hl=en-US&gl=US&ceid=US:en' : 'hl=en-IN&gl=IN&ceid=IN:en'}`;
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' } });
    if (!r.ok) throw new Error('News feed returned ' + r.status);
    const seen = new Set<string>();
    return parseRss(await r.text()).filter((x) => { const k = x.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 30);
}
