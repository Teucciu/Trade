import json,numpy as np,pandas as pd,pickle
O={k:v for k,v in json.load(open('presse.json')).items() if v and v['n']>5000};D=pd.DataFrame(O).T.astype(float);D.index=pd.to_datetime(D.index);D=D.sort_index().asfreq('D');print('jours',len(D),'vides',int(D.n.isna().sum()),D[['art','ton','peur','joie','rumeur']].groupby(D.index.year).mean().round(2).to_string())
a=np.log((D.art+1)/D.n*1e5);m=lambda x,k:x.rolling(k,min_periods=max(1,k//2)).mean()
def G(cols):return pd.DataFrame(cols)
V=G({f'v{i}_{j}':m(a,i)-m(a,j) for i,j in((1,7),(1,30),(3,30),(7,90))});To=G(dict(t1=D.ton,t3=m(D.ton,3),t1_30=D.ton-m(D.ton,30),t3_30=m(D.ton,3)-m(D.ton,30),neg=D.neg/D.art-m(D.neg/D.art,30),mo=D.monde-m(D.monde,30),dt=D.ton.diff()))
Wd={}
for k in('peur','joie','rumeur','etat'):
    q=D[k]/D.art;Wd[k+'1']=q-m(q,30);Wd[k+'3']=m(q,3)-m(q,60);Wd[k+'n']=np.log((D[k]+1)/D.n*1e5)-m(np.log((D[k]+1)/D.n*1e5),30)
Wd['solde']=(D.joie-D.peur)/D.art;Wd['solde3']=m(Wd['solde'],3)-m(Wd['solde'],60);Wd=G(Wd);T=np.arange(1501545600,1797897600,3600);tj=V.index.values.astype('datetime64[s]').astype(np.int64)+86400   # connu le lendemain à 0 h
def X(F,dec=0):
    i=np.searchsorted(tj+dec*86400,T,'right')-1;x=np.where(i[:,None]>=0,F.values[np.maximum(i,0)],np.nan);x[(T-tj[np.maximum(i,0)]-dec*86400)>3*86400]=np.nan;return x
al=pd.concat([V,To,Wd],axis=1);R={'presse : nombre d articles':X(V),'presse : ton':X(To),'presse : mots (peur, hausse, rumeur)':X(Wd),'presse, tout':X(al),'témoin : presse décalée de 60 j':X(al,60)}
for c in('BTC','ETH'):pickle.dump((T,R),open(f'b11-{c}.pkl','wb'))
