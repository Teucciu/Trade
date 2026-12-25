# d'où vient l'effet du jour : les 72 h qui suivent contiennent-elles le week-end ? et sur 7 jours ? puis correction par l'agitation habituelle des 72 h à venir
from z3 import *;import z3,h1
PR=pd.read_pickle('prof.pkl')
def seT(N,T):
    t=N[:,0].astype(np.int64);o=np.zeros(len(N));now=(t//3600+72)%168;wk=np.clip((t//3600-1577836800//3600)//168,30,len(PR['BTC'])-1)
    for e,s in enumerate(('BTC','ETH')):
        W=np.c_[np.zeros(len(PR[s])),np.cumsum(np.c_[PR[s],PR[s]],1)];m=N[:,2]==e;o[m]=.5*np.log((W[wk[m],now[m]+T]-W[wk[m],now[m]])/T)
    return o[:,None]
if __name__=='__main__':
    N=load(1);N=N[N[:,0]>=pd.Timestamp('2019-01-01').timestamp()];wd=pd.to_datetime(N[:,0],unit='s').dayofweek.values
    # même achats, 7 jours pour revendre
    o7=[]
    for e,s in enumerate(('BTC','ETH')):
        y=np.vstack([np.fromfile(f'{B}r21/y-{s}-{p}.bin').reshape(-1,75) for p in(0,1)]);j=json.load(open(f'{B}r13/data/data9/{s}USDT1h.json'));a=np.array([[k['time'],k['open'],k['high'],k['low']] for k in j],float);ix=np.searchsorted(a[:,0],y[:,0]).astype(np.int64)
        for T in(72,168,336):Y=touch(a[:,1],a[:,2],a[:,3],ix,GR,U,T,6);w=pd.to_datetime(y[:,0],unit='s').dayofweek.values;yr=pd.to_datetime(y[:,0],unit='s').year.values;z=(y[:,66]>75)&(yr>=2019)&np.isfinite(Y[:,3]);print(s,f'{T//24} jours, achat 1,5 % plus bas, chance ≥ 75 : réussite par jour',' '.join(f'{100*Y[z&(w==d),3].mean():5.1f}' for d in range(7)))
    N=N[(N[:,0]//3600%2==0)];zt=2.2/(np.exp(N[:,6])*np.sqrt(72))
    s72,s96=seT(N,72),seT(N,96);print('agitation à venir 72 h par jour',' '.join(f'{s72[(pd.to_datetime(N[:,0],unit="s").dayofweek.values==d),0].mean():+.3f}' for d in range(7)))
    V={'semaine 1':lambda N:four(N[:,0],0,1),'agitation 72 h':lambda N:s72,'agitation 72 h × distance':lambda N:np.c_[s72,s72*zt[:,None]],'agitation 24+72':lambda N:np.c_[seT(N,24),s72],'agitation 48+72+96':lambda N:np.c_[seT(N,48),s72,s96],'jour de semaine':lambda N:np.eye(7)[pd.to_datetime(N[:,0],unit='s').dayofweek.values],'72 h + semaine 1':lambda N:np.c_[s72,four(N[:,0],0,1)]}
    for n,f in V.items():show(N,wf(N,f,20. if 'agit' not in n else 1.),n)
