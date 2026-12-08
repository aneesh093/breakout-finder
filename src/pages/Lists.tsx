import { useState } from 'react';
import { useStore } from '../store';
import { BreakoutCard, Empty, MissedCard, NearCard } from '../components/Cards';
import { Filters, emptyFilters, matches } from '../components/Filters';

export function NearList() {
    const { data } = useStore();
    const [f, setF] = useState(emptyFilters);
    if (!data) return <Empty>Loading…</Empty>;
    const list = data.near.filter((x) => matches(f, x));
    return (
        <div className="pb-12">
            <h2 className="text-lg font-bold">Near a breakout</h2>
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
    const gone = [...stars].filter((s) => !bo.some((x) => x.sym === s) && !nr.some((x) => x.sym === s));
    return (
        <div className="pb-12 space-y-3">
            <h2 className="text-lg font-bold">My picks</h2>
            {!stars.size && <Empty>Tap ★ on a stock to keep it here.</Empty>}
            {bo.map((x) => <BreakoutCard key={x.sym} x={x} />)}
            {nr.map((x) => <NearCard key={x.sym} x={x} />)}
            {gone.length > 0 && <p className="text-xs text-gray-500">Not in today's scan: {gone.join(', ')}</p>}
        </div>
    );
}
