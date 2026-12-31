import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../store';
import { SubPage } from '../components/SubPage';
import { MARKETS } from '../lib/market';
import { scanTime } from '../lib/utils';

const Section = ({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) => (
    <section id={id} className="bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-gray-100 dark:border-slate-800 p-5 scroll-mt-4">
        <h3 className="font-bold mb-3">{title}</h3>
        <div className="text-sm text-gray-600 dark:text-gray-300 space-y-2 leading-relaxed">{children}</div>
    </section>
);
const Rule = ({ k, v }: { k: string; v: string }) => (
    <div className="flex gap-3 py-1.5 border-b border-gray-50 dark:border-slate-800 last:border-0"><span className="w-28 shrink-0 text-xs font-semibold text-gray-400 pt-0.5">{k}</span><span className="text-sm">{v}</span></div>
);

export function HowItWorks() {
    const { data, market } = useStore();
    const { hash } = useLocation();
    useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
    return (
        <SubPage title="Criteria" subtitle="What every section means and how it is worked out">
            <Section title="Data">
                <p>Every stock in the Nifty 100 (Large cap), Nifty Midcap 150 (Mid cap) and Nifty Smallcap 250 (Small cap), and every stock in the S&P 500 for the US (all treated as Large cap). Switch market at the top of the app.{data && ` The last ${MARKETS[market].label} scan covered ${data.meta.scanned} of them${data.meta.generated ? ` at ${scanTime(data.meta.generated)}` : ''}.`}</p>
                <p>Daily prices come from Yahoo Finance. A scan runs automatically every weekday after each market closes (3:30 PM in India, 4:00 PM in New York), and the Update button runs one on demand. During market hours the results use live prices and can change by the close.</p>
            </Section>
            <Section title="Breakouts">
                <Rule k="Price" v="Closes above its highest close of the last 20 sessions, or above its 52-week high" />
                <Rule k="Volume" v="At least 1.5× the 20-day average" />
                <Rule k="Trend" v="Above the 50-DMA, and the 50-DMA above the 200-DMA (or the 200-DMA flat or rising)" />
                <Rule k="Momentum" v="RSI(14) of 55 or more; above 75 is marked Watch as extended" />
                <Rule k="Strong close" v="In the top third of the day's range" />
                <Rule k="Not chased" v="No more than 4% above the breakout level; further than that goes to Missed" />
                <Rule k="Liquidity" v="Average daily traded value of ₹25 crore (Large, Mid) or ₹10 crore (Small); $25 million for US stocks" />
            </Section>
            <Section title="At support">
                <Rule k="Trend" v="Above the 200-DMA, with the 50-DMA above the 200-DMA or the 200-DMA rising" />
                <Rule k="Pullback" v="3% to 15% below the 20-day high, RSI(14) between 35 and 60" />
                <Rule k="Support" v="Today's low touched the 20, 50 or 200-DMA or the recent swing low (within 1.5%) and the close held, no more than 3% above it" />
                <Rule k="Take" v="Bounced: a green close in the top half of the day's range" />
            </Section>
            <Section title="Near a breakout">
                <p>Stocks in an uptrend with enough liquidity that closed within 2% below their 20-day or 52-week high. They are price-alert candidates, not trades yet.</p>
            </Section>
            <Section title="Missed, wait for a retest">
                <p>Stocks that broke out but closed more than 4% past the breakout level. Chasing them puts the stop too far away, so wait for a pullback into the retest zone.</p>
            </Section>
            <Section title="Stop-loss and targets">
                <Rule k="Stop-loss" v="Fixed % below entry: 5% Large, 7% Mid, 8% Small cap" />
                <Rule k="Target 1" v="Entry + 2× the risk (the minimum 1:2)" />
                <Rule k="Target 2" v="Entry + 3× the risk, or the 52-week high, whichever is lower" />
                <Rule k="1:2 rule" v="If the 52-week high sits below Target 1, the trade is marked Watch" />
                <p className="pt-2">Not checked automatically: upcoming results dates for either market, and NSE/BSE ASM and GSM surveillance lists and circuit limits for Indian stocks. Check these before you trade.</p>
            </Section>
            <Section title="Watchlist">
                <p>Add any Nifty 500 or S&P 500 stock, or tap ★ on a scan card. Each stock gets its own analysis, worked out from daily prices with fixed rules:</p>
                <Rule k="Support" v="Swing lows from the last year (merged when within 1.5%), the 20, 50 and 200-DMA and the 52-week low, below the price" />
                <Rule k="Resistance" v="Swing highs, the 50 and 200-DMA and the 52-week high, above the price" />
                <Rule k="Setup" v="Breakout, Near breakout, At support, Extended (RSI above 75 or more than 10% above the 20-DMA), Downtrend or No clear setup" />
                <Rule k="Trade plan" v="Same stop-loss and target rules as the scan; not valid if resistance sits below Target 1" />
                <Rule k="News" v="Headlines from Google News for the last 60 days, newest first" />
            </Section>
            <Section id="trades" title="My trades">
                <Rule k="Swing" v="Held for days or weeks. Quick-fill uses your cap's fixed % stop with 2R and 3R targets" />
                <Rule k="Intraday" v="Buy first or short sell. Quick-fill uses a 1% stop. Still open at the end of the day: squared off at that day's close" />
                <Rule k="Auto P/L" v="A trade moves to P/L when the day's high or low touches its booking target (T1 or T2) or its stop-loss. If both are touched the same day, the stop counts" />
                <Rule k="Two markets" v="Indian and US trades are kept apart, each in its own currency, so totals never mix rupees and dollars" />
                <Rule k="Storage" v="Trades are saved on this device only. Export them as CSV from the P/L tab" />
            </Section>
            <Section id="disclaimer" title="Disclaimer">
                <p><b>Not investment advice.</b> This app is research to support your own decisions. Claude is not a SEBI-registered investment advisor or research analyst. Prices may be delayed or differ from your broker, and breakouts can fail. You place and manage every trade yourself.</p>
            </Section>
        </SubPage>
    );
}
