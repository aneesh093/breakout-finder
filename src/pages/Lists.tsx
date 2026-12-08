import { useState } from 'react';
import { useStore } from '../store';
import { BreakoutCard, Empty, MissedCard, NearCard, SupportCard } from '../components/Cards';
import { Filters, emptyFilters, matches } from '../components/Filters';

export function NearList() {
    const { data } = useStore();
    const [f, setF] = useState(emptyFilters);
    if (!data) return <Empty>Loading…</Empty>;
    const list = data.near.filter((x) => matches(f, x));
    return (
        <div className="pb-12">
            <div className="flex items-baseline justify-between"><h2 className="text-lg font-bold">Near a breakout</h2><span className="text-xs text-gray-500">{data.near.length} stocks</span></div>
            <p className="text-xs text-gray-500 mb-3">Within 2% of their 20-day or 52-week high, in an uptrend. Set a price alert above the trigger.</p>
            <Filters f={f} set={setF} />
            <div className="space-y-3">{list.length ? list.map((x) => <NearCard key={x.sym} x={x} />) : <Empty>No stocks match.</Empty>}</div>
        </div>
    );
}

export function MissedList() {
    const { data } = useStore();
    if (!data) return <Empty>Loading…</Empty>;
    return (
        <div className="pb-12">
            <h2 className="text-lg font-bold">Missed, wait for a retest</h2>
            <p className="text-xs text-gray-500 mb-3">Broke out but closed more than 4% above the level. Chasing them puts the stop too far away; wait for a pullback into the retest zone.</p>
            <div className="space-y-3">{data.missed.length ? data.missed.map((x) => <MissedCard key={x.sym} x={x} />) : <Empty>None today.</Empty>}</div>
        </div>
    );
}

export function Picks() {
    const { data, stars } = useStore();
    if (!data) return <Empty>Loading…</Empty>;
    const bo = data.breakouts.filter((x) => stars.has(x.sym));
    const nr = data.near.filter((x) => stars.has(x.sym));
    const sp = (data.support ?? []).filter((x) => stars.has(x.sym) && !bo.some((b) => b.sym === x.sym));
    const gone = [...stars].filter((s) => !bo.some((x) => x.sym === s) && !nr.some((x) => x.sym === s) && !sp.some((x) => x.sym === s));
    return (
        <div className="pb-12 space-y-3">
            <h2 className="text-lg font-bold">My picks</h2>
            {!stars.size && <Empty>Tap ★ on a stock to keep it here.</Empty>}
            {bo.map((x) => <BreakoutCard key={x.sym} x={x} />)}
            {sp.map((x) => <SupportCard key={x.sym} x={x} />)}
            {nr.map((x) => <NearCard key={x.sym} x={x} />)}
            {gone.length > 0 && <p className="text-xs text-gray-500">Not in today's scan: {gone.join(', ')}</p>}
        </div>
    );
}

export function SupportList() {
    const { data } = useStore();
    const [f, setF] = useState(emptyFilters);
    if (!data) return <Empty>Loading…</Empty>;
    if (!data.support) return <Empty>Tap Update to run a scan that includes support levels.</Empty>;
    const list = data.support.filter((x) => matches(f, x));
    const take = data.support.filter((x) => x.verdict === 'Take').length;
    return (
        <div className="pb-12">
            <div className="flex items-baseline justify-between"><h2 className="text-lg font-bold">At support</h2><span className="text-xs text-gray-500">{take} Take · {data.support.length - take} Watch</span></div>
            <p className="text-xs text-gray-500 mb-3">Stocks in an uptrend that pulled back 3 to 15% and are holding their 20, 50 or 200-day average or a recent swing low. Take means it bounced today and passes the 1:2 rule.</p>
            <Filters f={f} set={setF} verdicts />
            <div className="space-y-3">{list.length ? list.map((x) => <SupportCard key={x.sym} x={x} />) : <Empty>{data.support.length ? 'No stocks match these filters.' : 'No stocks are sitting on support today.'}</Empty>}</div>
        </div>
    );
}
