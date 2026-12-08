# usage: python3 scanner/build.py [scan_result.json] -> writes docs/index.html and docs/data.json
import json,os,sys,statistics,datetime as dt
d=os.path.dirname(os.path.abspath(__file__))
u={x[0]:x for x in json.load(open(os.path.join(d,'universe.json')))}
R=json.load(open(sys.argv[1] if len(sys.argv)>1 else os.path.join(d,'scan_result.json')))
out_dir=os.path.join(d,'..','docs'); os.makedirs(out_dir,exist_ok=True)
SL={'L':.05,'M':.07,'S':.08}
sec={}
for s,v in R['r21'].items():
    if s in u: sec.setdefault(u[s][2],[]).append(v)
sr=sorted([[k,round(statistics.median_low(v),2)] for k,v in sec.items() if len(v)>=3],key=lambda x:-x[1])
lead=dict(sr[:5]); lag=dict(sr[-5:])
strength=lambda k:'Leading' if k in lead else ('Lagging' if k in lag else 'Neutral')
nm=lambda s:u[s][1] if s in u else s
sc=lambda s:u[s][2] if s in u else ''
out=[]
for s,cap,C,t,lvl,ext,vx,rsi,cp,adv,hi52,chg in R['bo']:
    p=SL[cap]; sl=round(C*(1-p),2); r=C-sl; t1=round(C+2*r,2); t2=round(C+3*r,2)
    res=hi52 if (t=='20D' and hi52>C) else None
    valid=not (res and res<t1)
    if res and valid: t2=round(min(t2,res),2)
    ss=strength(sc(s))
    if not valid: v='Watch'; note=f'52-week high ₹{res:,.2f} sits below Target 1, so the 1:2 rule fails. Wait for a close above it.'
    elif rsi>75: v='Watch'; note='RSI above 75: extended. Wait for a pause or small pullback.'
    else: v='Take'; note='Passes every filter.'+(' No overhead resistance (fresh 52-week high).' if t=='52W' else f' Next resistance ₹{res:,.2f} (52-week high) is above Target 1.')
    score=min(vx,4)+{'Leading':1.5,'Neutral':.75,'Lagging':0}[ss]+(1.5 if t=='52W' else max(0,1.5-(hi52/C-1)*10))+(2 if valid else 0)+(.3 if cap=='M' else 0)
    out.append(dict(sym=s,name=nm(s),sector=sc(s),strength=ss,cap=cap,close=C,chg=chg,type=t,level=round(lvl,2),ext=ext,volx=vx,rsi=rsi,closepos=cp,adv=adv,entry=C,entryLo=round(lvl,2),sl=sl,slPct=round(p*100),t1=t1,t2=t2,res=res,valid=valid,verdict=v,note=note,score=round(score,2)))
out.sort(key=lambda x:(x['verdict']!='Take',-x['score']))
near=[dict(sym=s,name=nm(s),sector=sc(s),cap=c,close=C,trigType=t,trigger=round(tr,2),dist=dd) for s,c,C,t,tr,dd in R['near']]
missed=[dict(sym=s,name=nm(s),sector=sc(s),cap=cap,close=C,level=round(lvl,2),ext=ext,volx=vx,rsi=rsi) for s,cap,C,t,lvl,ext,vx,rsi,cp,adv,hi52,chg in R['missed']]
n=R['ix'].get('^NSEI',{}); mc=R['ix'].get('^NSEMDCP50',{})
def pos(x): return 'above' if x['C']>x['s20'] and x['C']>x['s50'] else ('below' if x['C']<x['s20'] and x['C']<x['s50'] else 'mixed against')
mk=f"Nifty 50 closed at {n['C']:,.0f}, {pos(n)} its 20-DMA ({n['s20']:,}) and 50-DMA ({n['s50']:,}); {n['r21']:+.1f}% over the past month and {n['r5']:+.1f}% this week. Nifty Midcap 50 is {pos(mc)} both averages. {R['br']['above50']} of {R['br']['n']} stocks in the universe are above their 50-DMA." if n and mc else ''
now=dt.datetime.now(dt.timezone(dt.timedelta(hours=5,minutes=30)))
prov=(R['date']==now.date().isoformat() and (now.hour,now.minute)<(15,30))
if prov: mk='Market is still open, so these are live prices and the list may change by the 3:30 PM close. '+mk
if n and pos(n)=='below': mk+=' Breakouts fail more often when the market is below these averages.'
meta=dict(date=R['date'],generated=now.isoformat(timespec='seconds'),provisional=prov,scanned=R['scanned'],universe=R['universe'],source="Yahoo Finance daily OHLCV (2 years), Nifty index lists from niftyindices.com",market=mk,lead=sr[:3],lag=sr[-3:])
data=dict(meta=meta,breakouts=out,near=near,missed=missed)
json.dump(data,open(os.path.join(out_dir,'data.json'),'w'),ensure_ascii=False)
html=open(os.path.join(d,'tpl.html')).read().replace('__DATA__',json.dumps(data,ensure_ascii=False).replace('<','\\u003c'))
open(os.path.join(out_dir,'index.html'),'w').write(html)
print(R['date'],'breakouts',len(out),'take',sum(x['verdict']=='Take' for x in out),'near',len(near),'missed',len(missed))
