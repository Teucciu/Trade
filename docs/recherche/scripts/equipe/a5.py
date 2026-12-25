# ordre posé au prix de la zone (13 seuils de l'app), valable 6 h ; si touché : +2 % net en 72 h ? selon l'avis de l'équipe au moment de poser l'ordre
import json;from a3q import *
M=np.mean([R[f] for f in F],0);TT=[72,75,77,78,79,80,81,82,83,84,85,86,88];out=[]
for e,s in enumerate(('BTC','ETH')):
    z=np.fromfile(f'../r29/zz-{s}.bin').reshape(-1,14);z=pd.DataFrame(z[:,1:],index=z[:,0].astype(int))
    d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))).drop_duplicates('time').set_index('time');d=d.reindex(np.arange(d.index[0],d.index[-1]+1,3600)).ffill();i=I[e];tt=t[i];zz=z.reindex(tt).values   # zone calculée à la clôture de l'heure tt
    j=np.searchsorted(d.index.values,tt);lo=d.low.values;hi=d.high.values;n=len(lo)
    fm=pd.Series(hi)[::-1].rolling(72).max()[::-1].values
    for c,th in enumerate(TT):
        P=zz[:,c];hit=np.full(len(tt),-1)
        for k in range(6,0,-1):
            jj=np.minimum(j+k,n-1);hit=np.where(lo[jj]<=P,k,hit)
        g=(hit>0)&(j+80<n);jj=j[g]+hit[g];suc=fm[np.minimum(jj+1,n-1)]>=P[g]*1.022
        out.append(pd.DataFrame(dict(th=th,e=e,t=tt[g],M=M[i][g],S=S[i][g],y=suc)))
Z=pd.concat(out);Z['yr']=pd.to_datetime(Z.t,unit='s').dt.year;Z.to_pickle('a5.pkl')
Z['q']=pd.cut(Z.M,[0,.35,.45,.55,.65,1])
for lb,g in(('20-23',Z[Z.yr<2024]),('24-26',Z[Z.yr>=2024])):
    print(lb);print((100*g.pivot_table(index='q',columns='th',values='y')).round(0).to_string());print(g.pivot_table(index='q',columns='th',values='y',aggfunc='size').iloc[:,[0,5,9,12]].to_string())
