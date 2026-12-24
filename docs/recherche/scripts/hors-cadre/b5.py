import numpy as np,pandas as pd,pickle,json
S=pd.Series;T=np.arange(1501545600,1797897600,3600)
b=np.load('oc-btc.npy');e=np.load('oc-eth.npy',mmap_mode='r');et=np.asarray(e[:,0]);k=np.floor(et/3600).astype(np.int64);h0=T[0]//3600;m=(k>=h0)&(k<h0+len(T));k=k[m]-h0;n=len(T)
bc=lambda w:np.bincount(k,np.asarray(w),n)
cnt=np.bincount(k,minlength=n).astype(float);gu=bc(e[:,2][m]);gl=bc(e[:,3][m]);tx=bc(e[:,1][m]);bf=np.nan_to_num(np.asarray(e[:,4][m]));fee=bc(bf)/np.maximum(cnt,1);fee[fee==0]=np.nan;lf=S(np.log(fee))
full=bc((np.asarray(e[:,2][m])>.95*np.asarray(e[:,3][m]))*1.)/np.maximum(cnt,1)
R=lambda x,N:S(x).rolling(N,min_periods=max(1,N//2))
F={}
for N in(1,6,24,72):
    F[f'plein{N}']=R(gu,N).sum()/R(gl,N).sum();F[f'sature{N}']=R(full,N).mean()-R(full,720).mean();F[f'frais{N}']=lf.rolling(N,min_periods=1).mean()-lf.rolling(720,min_periods=200).mean();F[f'tx{N}']=np.log(R(tx,N).mean()/R(tx,720).mean())
F['fraismax']=lf.rolling(24,min_periods=1).max()-lf.rolling(720,min_periods=200).mean();F['dfrais']=lf-lf.shift(6)
eth=np.column_stack([np.asarray(x,float) for x in F.values()])
kb=np.floor(b[:,0]/3600).astype(np.int64)-h0;mb=(kb>=0)&(kb<n);kb=kb[mb];b=b[mb];q=lambda w:np.bincount(kb,w,n);nb_=q(np.ones(len(kb)));btx=q(b[:,1]);sz=q(b[:,3]);df=S(np.r_[b[:,4],[]],index=b[:,0].astype(np.int64)).groupby(kb).last().reindex(range(n)).ffill().values
G={}
for N in(6,24,72,168):
    G[f'blocs{N}']=R(nb_,N).sum()/N/6;G[f'btx{N}']=np.log(R(btx,N).sum()/N/(R(btx,720).sum()/720));G[f'plein{N}']=R(sz,N).sum()/R(nb_,N).sum()/4e6;G[f'txb{N}']=R(btx,N).sum()/R(nb_,N).sum()/3000
hr=S(nb_*df);G['minage7']=np.log(hr.rolling(168).mean()/hr.rolling(1440).mean());G['minage30']=np.log(hr.rolling(720).mean()/hr.rolling(1440).mean());G['ruban']=np.log(hr.rolling(168).mean()/hr.rolling(720).mean());G['diff']=np.log(S(df)/S(df).shift(336))
btc=np.column_stack([np.asarray(x,float) for x in G.values()])
for x in(eth,btc):x[~np.isfinite(x)]=np.nan
print('jours BTC/ETH, dernière heure',time if False else pd.to_datetime(T[np.flatnonzero(cnt)[-1]],unit='s'),'exemple frais ETH 2021-05-19 13h (gwei)',fee[(1621429200-T[0])//3600] ,'plein',F['plein1'][(1621429200-T[0])//3600])
for c in('BTC','ETH'):pickle.dump((T,{'blockchain Ethereum (frais, saturation)':eth,'blockchain Bitcoin (blocs, minage)':btc,'blockchain, les deux':np.c_[eth,btc]}),open(f'b5-{c}.pkl','wb'))
