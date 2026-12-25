# le trait du milieu : qui prévoit le mieux le prix à 1…6 h ? contre « le prix ne bouge pas »
import numpy as np,pandas as pd,lightgbm as lgb,warnings;warnings.filterwarnings('ignore')
from sklearn.linear_model import Ridge;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline;from concurrent.futures import ProcessPoolExecutor
d=pd.read_pickle('d1.pkl');yr=pd.to_datetime(d.t,unit='s').dt.year.values;sg=np.exp(d.pk288.values)*100;F=[c for c in d if c[0] in 'moqv' and c[1:].isdigit()]+['hs','hc','we','eth'];V=[c for c in d if c.startswith(('pk','se','sp'))];sh=np.vstack([np.load('sh-BTC.npy'),np.load('sh-ETH.npy')]);t=d.t.values
Xf=d[F].values.astype(np.float32);Xa=d[F+V].values.astype(np.float32);Y=np.stack([d[f'y{j}'].values for j in range(1,7)],1);Z=np.clip(Y/(sg[:,None]*np.sqrt(np.arange(1,7))),-4,4)
def job(a):
    nm,y=a;c=pd.Timestamp(f'{y}-01-01').timestamp();tr=t<c-7*3600;te=yr==y;P=np.zeros((te.sum(),6))
    if nm=='ridge':P=make_pipeline(StandardScaler(),Ridge(3e4)).fit(Xf[tr],Z[tr]).predict(Xf[te])
    if nm=='tendance':P[:]=Z[tr].mean(0)
    if nm.startswith('arbres'):
        for j in(0,2,5):
            p=lgb.train(dict(objective='regression_l1' if nm.endswith('L1') else 'regression',learning_rate=.02,num_leaves=6,min_data_in_leaf=1500,feature_fraction=.3,bagging_fraction=.5,bagging_freq=1,lambda_l2=50,verbose=-1,num_threads=1),lgb.Dataset(Xa[tr],Z[tr,j]),150).predict(Xa[te]);P[:,j]=p
        P[:,1]=(P[:,0]*1.41/2+P[:,2]*1.73/2)/1.41;P[:,3]=(P[:,2]*1.73*2/3+P[:,5]*2.45/3)/2;P[:,4]=(P[:,2]*1.73/3+P[:,5]*2.45*2/3)/2.236
    if nm.startswith('semblables'):
        k=int(nm.split()[1]);A=sh[tr];Q=sh[te];s=(A**2).sum(1)
        for i in range(0,len(Q),500):
            D=s-2*Q[i:i+500]@A.T;ix=np.argpartition(D,k,1)[:,:k];P[i:i+500]=Z[tr][ix].mean(1)
    return nm,y,np.flatnonzero(te),P
if __name__=='__main__':
    NM=['tendance','ridge','arbres','arbres L1','semblables 50','semblables 300','semblables 2000'];R={n:np.full(Z.shape,np.nan) for n in NM}
    with ProcessPoolExecutor(4) as e:
        for nm,y,ix,P in e.map(job,[(n,y) for n in NM for y in range(2022,2027)]):R[n:=nm][ix]=P
    R['mélange']=(R['ridge']+R['arbres']+R['semblables 2000'])/3;pd.to_pickle(R,'c1.pkl');wk=t//(7*86400);wk-=wk.min();ok=yr>=2022;S=sg[:,None]*np.sqrt(np.arange(1,7))
    def tt(z):s=np.bincount(wk[ok],z-z.mean());return z.mean()/(np.sqrt((s**2).sum())/len(z))
    for n in R:
        P=R[n]*S;o=[]
        for j in(0,2,5):e0=np.abs(Y[ok,j]);e1=np.abs(Y[ok,j]-P[ok,j]);z=e0-e1;hit=(np.sign(P[ok,j])==np.sign(Y[ok,j]));big=np.abs(R[n][ok,j])>=np.quantile(np.abs(R[n][ok,j]),.8);o.append(f'{j+1} h : erreur {100*(e1.mean()/e0.mean()-1):+.2f} % (t {tt(z):+.1f}) bon sens {100*hit.mean():.1f} %, 20 % plus nets {100*hit[big].mean():.1f}')
        print(f'{n:16s}',' | '.join(o),'| 6 h par an',' '.join(f'{100*(np.abs(Y-P)[yr==y,5].mean()/np.abs(Y[yr==y,5]).mean()-1):+.2f}' for y in range(2022,2027)))
