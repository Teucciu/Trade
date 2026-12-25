# par-dessus l'app actuelle (formules évoluées comprises), 2022-2026 : correction apprise en partant de l'app + formules, avec 3 témoins décalés
import sys;sys.path.insert(0,__import__('os').environ.get('EV','../evolution'));import os;os.chdir(__import__('os').environ.get('EV','../evolution'));import ev;from ev import *
import numpy as np
S=np.load('../r33/d.npz')['S'];base_=lo_+.06*S;load_('horloge')
H={}
for s in('BTC','ETH'):
    T,O=pickle.load(open(f'../r25/horloge-{s}.pkl','rb'));Tb,B=pickle.load(open(f'../r25/b1-{s}.pkl','rb'));a5=np.vstack([np.fromfile(f'../r33/b5-{s}USDT.bin').reshape(-1,8),np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8)]);_,i=np.unique(a5[:,0],return_index=True);a5=a5[i];h=pd.DataFrame(dict(v=a5[:,5],n=a5[:,7],c=a5[:,4])).groupby((a5[:,0]//3600).astype(int)*3600).agg(dict(v='sum',n='sum',c='last'));u={}
    for w in(1,6,24,72):u[f's{w}']=np.log((h.v.rolling(w).sum()/h.n.rolling(w).sum())/(h.v.rolling(720).sum()/h.n.rolling(720).sum()));u[f'n{w}']=np.log(h.n.rolling(w).mean()/h.n.rolling(720).mean())
    d_=pd.to_datetime(h.index,unit='s');fr=h.c.where((d_.dayofweek==4)&(d_.hour==20)).ffill();u['ven']=100*np.log(h.c/fr);u['ven2']=100*np.log(h.c/fr.shift(168));tz=pd.DataFrame(u).replace([np.inf,-np.inf],np.nan).reindex(T).values
    sg_=pd.DataFrame(B['signature de chemin'],index=Tb).reindex(T).values;H[s]=(T,{'tout':np.c_[O['les deux'],sg_,tz].astype(np.float32),'signature + taille':np.c_[sg_,tz].astype(np.float32)})
del GR2['horloge au volume'],GR2['horloge au prix (Olsen)'],GR2['les deux']
def add(nm,key,w):
    X=None
    for s,m in(('BTC',~eth),('ETH',eth)):
        T,O=H[s];z=np.roll(O[key],24*w,0);i=np.minimum(np.searchsorted(T,t[m]-3600),len(T)-1);x=z[i].copy();x[T[i]!=t[m]-3600]=np.nan
        if X is None:X=np.full((len(t),x.shape[1]),np.nan,np.float32)
        X[m]=x
    GR2[nm]=X
add('tout, zones hautes','tout',0);add('tout, partout','tout',0);add('signature + taille, zones hautes','signature + taille',0)
for w in(60,120,200):add(f'témoin {w} j, zones hautes','tout',w)
WT=np.where(app>=.72,1.,.15)
def go4(a):
    g,q=a;X=GR2[g];tr=(t<E[q]-80*3600);te=(t>=E[q])&(t<E[q+1]);Z=np.c_[X,ctx,lo_].astype(np.float32);p=0
    for sd,c in enumerate(CF):p=p+lgb.train(P|c|dict(seed=sd+10,feature_fraction=.3,num_threads=1),lgb.Dataset(Z[tr],y[tr],init_score=lo_[tr],weight=WT[tr] if 'hautes' in g else None),100).predict(Z[te],raw_score=True)/3
    return g,te,p
if __name__=='__main__':
    R={g:np.full(len(t),np.nan) for g in GR2};yr=pd.to_datetime(t,unit='s').year.values;sg=lambda z:1/(1+np.exp(-z));ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));wk=np.unique(t//(14*86400),return_inverse=True)[1];K_=wk.max()+1;rb=np.random.default_rng(0)
    with ProcessPoolExecutor(4) as e:
        for g,te,p in e.map(go4,[(g,q) for g in GR2 for q in range(1,len(E)-1)]):R[g][te]=p
    np.savez('../r33/b17.npz',**{k.replace(' ','_'):v for k,v in R.items()});z0=ll(sg(base_));print('gain sur l app actuelle (e-4) | écart de réussite, autant d achats qu à 80 % puis 84 %')
    for g in R:
        q=base_+.5*R[g];d=z0-ll(sg(q));o=[]
        for m in((yr>=2021)&(yr<2024),yr>=2024,yr>=2021):
            u=[]
            for th in(.8,.84):
                L=np.log(th/(1-th));s0=m&(base_>=L);c=np.sort(q[m])[-s0.sum()];s1=m&(q>=c);n0,n1,h0,h1_=[np.bincount(wk[x],w,K_) for x,w in((s0,None),(s1,None),(s0,y[s0]),(s1,y[s1]))];b=[]
                for _ in range(200):i=rb.integers(0,K_,K_);b.append(100*(h1_[i].sum()/n1[i].sum()-h0[i].sum()/n0[i].sum()))
                u.append(f'{100*(y[s1].mean()-y[s0].mean()):+.2f} ±{2*np.std(b):.2f}')
            o.append(f'{1e4*d[m].mean():+5.1f} (t {d[m].mean()/se(d[m],t[m]):+.1f}) [zones {1e4*d[m&(app>=.76)].mean():+.1f}] {u[0]} ; {u[1]}')
        print(f'{g:28s}',' || '.join(o),'|',' '.join(f'{1e4*d[yr==a].mean():+4.0f}' for a in range(2021,2027)),flush=True)
