# L'équipe : chaque spécialiste apprend seulement ses mesures, sur le passé, année par année ; puis vote et avis partagés
import json,sys,os,numpy as np,pandas as pd,lightgbm as lgb,warnings;warnings.filterwarnings('ignore')
from sklearn.metrics import roc_auc_score as auc
from concurrent.futures import ProcessPoolExecutor
SY=('BTC','ETH');L=[]
def news(t):
    p=json.load(open('../r25/presse.json'));d=pd.DataFrame({k:v for k,v in p.items() if v}).T.astype(float);d.index=pd.to_datetime(d.index)
    F=pd.DataFrame(index=d.index);a=d.art.replace(0,.5)
    for c in('art','peur','joie','rumeur','etat','neg'):x=d[c]/d.n*1e4;F['n_'+c]=np.log((x+.05)/(x.rolling(60,20).mean()+.05));F['n3_'+c]=np.log((x.rolling(3).mean()+.05)/(x.rolling(60,20).mean()+.05))
    F['n_ton']=(d.ton-d.monde).ffill();F['n_net']=(d.joie-d.peur)/a
    f=json.load(open('../r25/fng.json'));f=pd.Series({pd.to_datetime(int(k),unit='s').normalize():v for k,v in f.items()}).sort_index();F['fng']=f.reindex(F.index).ffill();F['fng7']=F.fng-F.fng.shift(7);F['fng30']=F.fng-F.fng.shift(30)
    j=np.searchsorted(F.index.values.astype('datetime64[s]').astype(np.int64)+86400*1+6*3600,t,'right')-1   # connu le lendemain à 6 h
    return F.iloc[np.maximum(j,0)].reset_index(drop=True)
def scan(s,t):
    d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))).drop_duplicates('time').set_index('time');v=d.volume.replace(0,np.nan);n=d.nt.replace(0,np.nan);F=pd.DataFrame(index=d.index);hh=(d.index//3600)%24;r=np.log(d.close/d.open)
    for nm,x in(('v',v),('n',n)):
        m=x.groupby(hh).transform(lambda q:q.rolling(30,10).median().shift(1));F['a_'+nm]=np.log(x/m)
        for w in(3,6,24):F[f'a_{nm}{w}']=np.log(x.rolling(w).sum()/m.rolling(w).sum())
    F['a_max24']=F.a_v.rolling(24).max();F['a_dir']=F.a_v*np.sign(r);F['a_ts']=np.log((v/n)/(v/n).rolling(720).median());F['a_buy']=(d.tb/v-.5)*np.exp(F.a_v.clip(-2,3));z=F.a_v>np.log(3);F['a_n3']=z.rolling(72).sum();F['a_up3']=(z*np.sign(r)).rolling(72).sum()
    return F.reindex(t).reset_index(drop=True)
for s in SY:
    X=pd.read_pickle(f'../r29/X-{s}.pkl');t=X.index.values;X=X.reset_index(drop=True);X=pd.concat([X,scan(s,t).astype(np.float32),news(t).astype(np.float32)],axis=1);d=pd.DataFrame(json.load(open(f'../r13/data/data9/{s}USDT1h.json'))).drop_duplicates('time').set_index('time').reindex(np.arange(t[0],t[-1]+1,3600)).ffill()
    # cible : +2 % net avant -2 % (72 h), et variation 24 h
    o=d.open.shift(-1).values;h=d.high.values;l=d.low.values;n=len(o);fst=np.zeros(n,np.int8);suc=np.zeros(n,np.int8);U=o*1.022;V=o*.98;dn=np.zeros(n,bool)
    for k in range(1,73):
        i=np.arange(n-k);op=fst[i]==0;hu=h[i+k]>=U[i];hl=l[i+k]<=V[i];suc[i]|=hu;fst[i]=np.where(op,np.where(hu&~hl,1,np.where(hl&~hu,-1,np.where(hu&hl,2,0))),fst[i])
    q=np.searchsorted(d.index.values,t);X['Y1']=fst[q];X['Y2']=suc[q];X['Y24']=pd.read_pickle(f'../r29/Y-{s}.pkl').y24.values;X['t']=t;X['eth']=float(s=='ETH');L.append(X.iloc[:-80])
D=pd.concat(L,ignore_index=True);c=[x for x in D.columns if x not in('Y1','Y2','Y24','t','eth')]
FAM={'scanner':[x for x in c if x.startswith(('a_','vol','buy')) or x in('ts','wick','jump')],'news':[x for x in c if x.startswith(('n_','n3_','fng')) or x in('ds','dc','dom')],'graphique':[x for x in c if x[0]=='r' or x.startswith(('pos','eff','sk','ac','vwr','v')) and not x.startswith('vol')]+['s0'],'contrats':[x for x in c if x.startswith('f_')],'marché':[x for x in c if x.startswith(('x_','alt'))]}
yr=pd.to_datetime(D.t,unit='s').dt.year.values;t=D.t.values
def fit(a):
    f,y0,tg=a;cut=pd.Timestamp(f'{y0}-01-01').timestamp();ok=np.isin(D.Y1.values,(1,-1)) if tg=='Y1' else np.ones(len(D),bool);y=(D[tg].values==1).astype(int);tr=np.flatnonzero(ok&(t<cut-80*3600)&((t//3600)%5==0));te=np.flatnonzero(yr==y0);cl=(FAM[f] if f in FAM else sum(FAM.values(),[]))+['eth'];P=0
    for sd in range(2):P=P+lgb.LGBMClassifier(n_estimators=160,learning_rate=.025,num_leaves=8,min_child_samples=max(150,len(tr)//80),subsample=.5,subsample_freq=1,colsample_bytree=.4,reg_lambda=50,n_jobs=1,verbose=-1,random_state=sd).fit(D[cl].values[tr],y[tr]).predict_proba(D[cl].values[te])[:,1]/2
    return f,tg,te,P
if __name__=='__main__':
    N=list(FAM)+['tout'];print({k:len(v) for k,v in FAM.items()});P={(f,g):np.full(len(D),np.nan) for f in N for g in('Y1','Y2')}
    with ProcessPoolExecutor(4) as e:
        for f,g,te,p in e.map(fit,[(f,y,g) for f in ['tout']+list(FAM) for y in range(2020,2027) for g in('Y1','Y2')]):P[f,g][te]=p
    D['P']=0.;O=pd.DataFrame({f'{f}|{g}':v for (f,g),v in P.items()});O['t']=t;O['eth']=D.eth;O['Y1']=D.Y1;O['Y2']=D.Y2;O['Y24']=D.Y24;O.to_pickle('a1.pkl')
