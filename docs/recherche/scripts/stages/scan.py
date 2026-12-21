import pickle,numpy as np,pandas as pd,warnings; warnings.filterwarnings('ignore')
O=pickle.load(open('data/all.pkl','rb')); SP=pd.Timestamp('2023-01-01').timestamp()
S={}
def st(name,f): S[name]=('etat',f)
def ev(name,f): S[name]=('evt',f)
for nm,t in (('stL','30 sem.'),('stM','50 j'),('stS','20 j')):
    for k in (1,2,3,4): st(f'Stage {k} ({t})',lambda F,nm=nm,k=k:F[nm]==k)
    st(f'Stage 1 ou 2 ({t})',lambda F,nm=nm:F[nm].isin([1,2]))
    ev(f'passage Stage 1→2 ({t})',lambda F,nm=nm:(F[nm]==2)&(F[nm].shift(24)==1)&(F.hour==0))
st('Stage 2 (30 sem.) + repli −5 % 7 j',lambda F:(F.stL==2)&(F.roc168<-5))
st('Stage 2 (50 j) + repli −3 % 3 j',lambda F:(F.stM==2)&(F.roc72<-3))
st('Stage 1 (30 sem.) + bas de range 20 j',lambda F:(F.stL==1)&(F.pos20<.25))
st('Stage 4 (30 sem.) + bas de range 20 j',lambda F:(F.stL==4)&(F.pos20<.25))
for k,a in ((24,3),(168,5),(720,10)):
    st(f'momentum {k} h > +{a} %',lambda F,k=k,a=a:F[f'roc{k}']>a); st(f'momentum {k} h < −{a} %',lambda F,k=k,a=a:F[f'roc{k}']<-a)
st('momentum 7 j négatif mais s\'améliore',lambda F:(F.roc168<0)&(F.acc7>3)); st('momentum 7 j négatif et s\'aggrave',lambda F:(F.roc168<0)&(F.acc7<-3))
st('MACD 1D histogramme > 0',lambda F:F.macdD>0); st('MACD 1D monte (sous 0)',lambda F:(F.macdD<0)&(F.macdDd>0)); st('MACD 4h > 0',lambda F:F.macd4>0); st('MACD 4h monte (sous 0)',lambda F:(F.macd4<0)&(F.macd4d>0))
st('RSI 1D < 35',lambda F:F.rsid<35); st('RSI 1D > 65',lambda F:F.rsid>65)
st('tendance propre 7 j (eff > 0,15)',lambda F:F.eff7>.15); st('range 7 j (eff < 0,04)',lambda F:F.eff7<.04)
st('accumulation : range 20 j serré',lambda F:F.tight20<.7); st('accumulation : range serré après −20 % / 1 an',lambda F:(F.tight20<.8)&(F.dd365<-20)&(F.stL.isin([1,4])))
st('absorption 7 j (achats nets, prix à plat/baisse)',lambda F:F.absorb7>1.5); st('absorption 24 h',lambda F:F.absorb1>1.5); st('distribution 7 j (ventes nettes, prix monte)',lambda F:F.absorb7<-1.5)
st('delta 7 j positif',lambda F:F.del168>0); st('delta 24 h > +3 %',lambda F:F.del24>3); st('delta 24 h < −5 %',lambda F:F.del24<-5)
st('volume sec (24 h < 60 % du mois)',lambda F:F.volr24<.6); st('volume fort (24 h > 180 %)',lambda F:F.volr24>1.8); st('CLV 7 j > 0,1',lambda F:F.clv7>.1)
ev('AMD : bas asiatique balayé puis repris',lambda F:(F.amdL==1)); ev('AMD bas + Stage 2 (50 j)',lambda F:(F.amdL==1)&(F.stM==2)); ev('AMD bas + Stage 1 (50 j)',lambda F:(F.amdL==1)&(F.stM==1)); ev('AMD bas, 7-10h UTC (Londres)',lambda F:(F.amdL==1)&F.hour.between(7,10)); ev('AMD bas, 12-16h UTC (New York)',lambda F:(F.amdL==1)&F.hour.between(12,16))
ev('AMD bas + range asiatique serré',lambda F:(F.amdL==1)&(F.asiaR<F.vol24*1.6)); ev('AMD haut balayé puis rejeté (piège)',lambda F:F.amdH==1)
for w in ('1','7','20'):
    ev(f'balayage du plus bas {w} j (mèche)',lambda F,w=w:F['sweep'+w]==1); ev(f'spring {w} j (reprise ≤ 6 h)',lambda F,w=w:F['spring'+w]==1)
    ev(f'spring/balayage {w} j + Stage 2 (50 j)',lambda F,w=w:((F['spring'+w]==1)|(F['sweep'+w]==1))&(F.stM==2)); ev(f'spring/balayage {w} j + Stage 1 (50 j)',lambda F,w=w:((F['spring'+w]==1)|(F['sweep'+w]==1))&(F.stM==1))
    ev(f'spring/balayage {w} j + absorption',lambda F,w=w:((F['spring'+w]==1)|(F['sweep'+w]==1))&(F.absorb1>1))
ev('spring 20 j dans un range serré (Wyckoff)',lambda F:((F.spring20==1)|(F.sweep20==1))&(F.tight20<1))
st('alts : > 60 % au-dessus de MM50',lambda F:F.br50>.6); st('alts : < 20 % au-dessus de MM50',lambda F:F.br50<.2); st('alts 7 j < −10 %',lambda F:F.alt7<-.10); st('alts 7 j > +8 %',lambda F:F.alt7>.08)
def decl(idx,g):
    o=[];last=-10**9
    for i in idx:
        if i-last>=g:o.append(i);last=i
    return np.array(o,int)
def boot(x,mo,b,rng):
    # z par blocs de 30 jours
    g=pd.DataFrame({'x':x-b,'m':mo}).groupby('m').x.agg(['sum','count']); n=len(g)
    if n<4: return np.nan
    m=g['sum'].sum()/g['count'].sum(); r=g['sum']-m*g['count']; se=np.sqrt((r**2).sum()*n/(n-1))/g['count'].sum(); return m/se
rows=[]; base={}
for s in O:
    A=O[s]['A']; t=O[s]['d'].time.values
    for p,mk in (('IS',t<SP),('OOS',t>=SP)): base[s+p]=A[mk&A.hit7.notna()].mean()
for name,(k,f) in S.items():
    r={'n':name}
    for s in O:
        F,A,t=O[s]['F'],O[s]['A'],O[s]['d'].time.values; m=np.asarray(f(F).fillna(False))&A.hit7.notna().values; m[:5000]=False
        idx=decl(np.flatnonzero(m),24)
        for p in ('IS','OOS'):
            q=idx[(t[idx]<SP) if p=='IS' else (t[idx]>=SP)]; b=base[s+p]
            if len(q)<8: r[s+p]=None; continue
            a=A.iloc[q]; mo=t[q]//(30*86400)
            r[s+p]={'n':len(q),**{x:(a[x].mean()-b[x])*(100 if x!='pnl30' else 1) for x in ('hit7','blk','pnl30','mae')},**{'z'+x:boot(a[x].values,mo,b[x],None) for x in ('hit7','blk','pnl30','mae')}}
    rows.append(r)
print('base',{k:{x:round(v[x],3) for x in('hit7','blk','pnl30','mae')} for k,v in base.items()})
K=['BTCIS','BTCOOS','ETHIS','ETHOOS']
for x,good in (('hit7',1),('blk',-1),('pnl30',1)):
    pass
for r in rows:
    tag=''
    for x,g in (('hit7',1),('blk',-1),('pnl30',1),('mae',1)):
        v=[r[k] and r[k][x] for k in K]; zz=[r[k] and r[k]['z'+x] for k in K]
        if all(a is not None for a in v) and len({np.sign(a) for a in v})==1:
            zo=min(abs(zz[1]),abs(zz[3])); zs=np.sign(v[0])*g
            tag+=f" {x}{'+' if zs>0 else '-'}{'★' if zo>2 else '=' if sum(abs(a) for a in zz)/4>1 else '.'}"
    print(f"{r['n'][:46]:46s}|"+'|'.join('   --                      ' if not r[k] else f"{r[k]['hit7']:+5.1f}({r[k]['zhit7']:+.1f}) b{r[k]['blk']:+5.1f}({r[k]['zblk']:+.1f}) {r[k]['pnl30']:+5.0f}€ n{r[k]['n']:4d}" for k in K)+'|'+tag)
