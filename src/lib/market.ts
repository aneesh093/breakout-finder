// Everything that differs between the Indian and US markets. A symbol says which market it is in:
// US symbols are stored as "US:AAPL", Indian ones as plain "TCS" (so saved watchlists and trades keep working).
export type Market = 'IN' | 'US';

export const MARKETS = {
    IN: {
        label: 'India', cur: '₹', locale: 'en-IN', tz: 'Asia/Kolkata', listName: 'Nifty 500',
        index: '^NSEI', indexName: 'Nifty 50', index2: '^NSEMDCP50', index2Name: 'Nifty Midcap 50',
        open: 555, close: 930, closeText: '3:30 PM close', // minutes after local midnight
        advUnit: 1e7, minAdv: { L: 25, M: 25, S: 10 }, sectorRank: 5,
        source: 'Yahoo Finance daily prices; Nifty index lists from niftyindices.com',
        dataUrl: '/data.json', key: '',
    },
    US: {
        label: 'US', cur: '$', locale: 'en-US', tz: 'America/New_York', listName: 'S&P 500',
        index: '^GSPC', indexName: 'S&P 500', index2: '^IXIC', index2Name: 'Nasdaq Composite',
        open: 570, close: 960, closeText: '4:00 PM New York close',
        advUnit: 1e6, minAdv: { L: 25, M: 25, S: 10 }, sectorRank: 3, // 11 sectors, so only the top and bottom 3 count
        source: 'Yahoo Finance daily prices; S&P 500 list from github.com/datasets/s-and-p-500-companies',
        dataUrl: '/data-us.json', key: '-us',
    },
} as const;

export const marketOf = (sym: string): Market => (sym.startsWith('US:') ? 'US' : 'IN');
/** Symbol as people know it: "US:AAPL" -> "AAPL" */
export const ticker = (sym: string) => sym.replace(/^US:/, '');
export const yahooSymbol = (sym: string) => (marketOf(sym) === 'US' ? ticker(sym).replace('.', '-') : sym + '.NS');
export const VALID_SYM = /^(US:)?[A-Z0-9&.-]{1,20}$/;

/** Calendar date (YYYY-MM-DD) in the market's own time zone */
export const marketDate = (ms: number, m: Market) => new Intl.DateTimeFormat('en-CA', { timeZone: MARKETS[m].tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
export const marketMinutes = (ms: number, m: Market) => {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: MARKETS[m].tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms);
    const v = (t: string) => Number(p.find((x) => x.type === t)?.value);
    return v('hour') * 60 + v('minute');
};

/** Price or amount in the market's currency */
export const priceFmt = (m: Market) => (n: number) => {
    const d = m === 'US' ? (Math.abs(n) < 10000 ? 2 : 0) : n < 100 ? 2 : n < 10000 ? 1 : 0;
    return MARKETS[m].cur + Number(n).toLocaleString(MARKETS[m].locale, { maximumFractionDigits: d, minimumFractionDigits: m === 'US' || n < 100 ? d : 0 });
};
/** Profit or loss with its sign; cents matter on small dollar amounts */
export const pnlFmt = (m: Market) => (n: number) => {
    const d = m === 'US' && Math.abs(n) < 1000 ? 2 : 0;
    const abs = Math.abs(d ? n : Math.round(n));
    return (n >= 0 ? '+' : '−') + MARKETS[m].cur + abs.toLocaleString(MARKETS[m].locale, { minimumFractionDigits: d, maximumFractionDigits: d });
};
/** Average traded value a day: crore rupees or million dollars */
export const advFmt = (m: Market) => (n: number) => (m === 'US' ? `$${Math.round(n).toLocaleString('en-US')}M` : `₹${n} Cr`);
