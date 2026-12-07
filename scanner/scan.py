"""Daily breakout scan of Nifty 100 + Midcap 150 + Smallcap 250.
Writes scanner/scan_result.json, then build.py turns it into docs/index.html."""
import json, os, sys, datetime as dt
import numpy as np, pandas as pd, yfinance as yf

D = os.path.dirname(os.path.abspath(__file__))
U = json.load(open(os.path.join(D, 'universe.json')))
CAP = {s: c for s, _, _, c in U}
MIN_ADV = {'L': 25, 'M': 25, 'S': 10}

def rsi(c):
    c = np.asarray(c[-120:], float); d = np.diff(c)
    g = d[:14].clip(min=0).mean(); l = (-d[:14]).clip(min=0).mean()
    for x in d[14:]:
        g = (g * 13 + max(x, 0)) / 14; l = (l * 13 + max(-x, 0)) / 14
    return 100.0 if l == 0 else 100 - 100 / (1 + g / l)

def metrics(df):
    df = df.dropna(subset=['Close', 'High', 'Low'])
    n = len(df) - 1
    if n < 210: return None
    c, h, lo, v = (df[k].to_numpy(float) for k in ('Close', 'High', 'Low', 'Volume'))
    v = np.nan_to_num(v)
    C, H, L, V = c[n], h[n], lo[n], v[n]
    av20 = v[n-20:n].mean()
    return dict(d=str(df.index[n].date()), C=round(C, 2), chg=round((C / c[n-1] - 1) * 100, 2),
        hi20=round(c[n-20:n].max(), 2), hi52=round(h[max(0, n-250):n].max(), 2),
        volX=round(V / av20, 2) if av20 else 0, adv=round((c[n-20:n] * v[n-20:n]).mean() / 1e7, 1),
        s20=c[n-19:n+1].mean(), s50=c[n-49:n+1].mean(), s200=c[n-199:n+1].mean(), s200p=c[n-219:n-19].mean(),
        rsi=round(rsi(c), 1), cp=round((C - L) / (H - L), 2) if H > L else 1.0,
        r21=round((C / c[n-21] - 1) * 100, 2), r5=round((C / c[n-5] - 1) * 100, 2))

def download(tickers):
    data = yf.download(tickers, period='2y', interval='1d', group_by='ticker', auto_adjust=False,
                       threads=True, progress=False)
    out = {}
    for t in tickers:
        try:
            df = data[t] if isinstance(data.columns, pd.MultiIndex) else data
            if df['Close'].notna().sum() > 0: out[t] = df
        except KeyError:
            pass
    return out

def main():
    syms = [s for s, *_ in U]
    raw = download([s + '.NS' for s in syms] + ['^NSEI', '^NSEMDCP50'])
    M = {}
    for s in syms:
        df = raw.get(s + '.NS')
        if df is None: continue
        x = metrics(df)
        if x: M[s] = dict(cap=CAP[s], **x)
    if not M: sys.exit('No data downloaded')
    date = pd.Series([x['d'] for x in M.values()]).mode()[0]
    ix = {}
    for t in ('^NSEI', '^NSEMDCP50'):
        x = metrics(raw[t]) if t in raw else None
        if x: ix[t] = dict(C=x['C'], s20=round(x['s20']), s50=round(x['s50']), r21=x['r21'], r5=x['r5'])
    br = dict(above50=sum(x['C'] > x['s50'] for x in M.values()), n=len(M))
    bo, near, missed = [], [], []
    for s, x in M.items():
        if x['d'] != date: continue
        trend = x['C'] > x['s50'] and (x['s50'] > x['s200'] or x['s200'] >= x['s200p'] * 0.995)
        if not trend or x['adv'] < MIN_ADV[x['cap']]: continue
        major, st = x['C'] > x['hi52'], x['C'] > x['hi20']
        if major or st:
            lvl = x['hi52'] if major else x['hi20']; ext = round((x['C'] / lvl - 1) * 100, 2)
            if x['volX'] >= 1.5 and x['cp'] >= 0.667 and x['rsi'] >= 55:
                row = [s, x['cap'], x['C'], '52W' if major else '20D', lvl, ext, x['volX'], x['rsi'], x['cp'], x['adv'], x['hi52'], x['chg']]
                (missed if ext > 4 else bo).append(row)
        else:
            d20 = (x['hi20'] / x['C'] - 1) * 100; d52 = (x['hi52'] / x['C'] - 1) * 100
            u52 = d52 <= 2; d = d52 if u52 else d20
            if d <= 2: near.append([s, x['cap'], x['C'], '52W' if u52 else '20D', x['hi52'] if u52 else x['hi20'], round(d, 2)])
    near.sort(key=lambda r: r[5])
    res = dict(date=date, scanned=len(M), universe=len(U), ix=ix, br=br, bo=bo, near=near, missed=missed,
               r21={s: x['r21'] for s, x in M.items()})
    json.dump(res, open(os.path.join(D, 'scan_result.json'), 'w'), default=float)
    print(f"{date}: scanned {len(M)}, breakouts {len(bo)}, near {len(near)}, missed {len(missed)}")

if __name__ == '__main__':
    main()
