# zones recalculées partout (chaque heure, chaque profondeur) avec les formules évoluées ; puis zone touchée → réussite, et compte ALL IN en 5 min
import os,sys,pickle;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r26');sys.path.insert(0,'../r22')
from lib import *;import pandas as pd;from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,'../fenetres');import feat
co=json.load(open('cols.json'));OPS=[lambda a,b:a*b,lambda a,b:np.maximum(a,b),lambda a,b:np.minimum(a,b),lambda a,b:np.abs(a-b),lambda a,b:a+b,lambda a,b:a-b,lambda a,b:np.where(b>0,a,-a),lambda a,b:a*(b>.5),lambda a,b:np.sin(3*a+b),lambda a,b:np.exp(-4*(a*a+b*b)),lambda a,b:np.tanh(3*a)*np.tanh(3*b)]
import re
LONG=re.compile(r'^(lo|hi|vw|rng|eff|buy|vol|al|ah)(1440|2160|4320|8760)(_l)?$')
KE=[i for i,k in enumerate(co) if k not in('t','D','W','S1','S1.5','S2','S3','S5','app')]
CO=[i for i in KE if not LONG.match(co[i])];SEL=[KE.index(i) for i in CO]
def val(f,M):return M[:,f] if isinstance(f,(int,np.integer)) else OPS[f[0]](val(f[1],M),val(f[2],M))
def prepare(a):   # échelle des rangs et des formules, réapprise sur le passé de chaque année (mêmes tirages que l'évolution)
    y0,tag=a;A=np.vstack([np.load(f'F-{s}.npy') for s in('BTC','ETH')]);A=A[(A[:,co.index('W')]<6)&(A[:,1]<=4)];t=A[:,0];ap=np.clip(A[:,co.index('app')]/100,.01,.99);cut=pd.Timestamp(f'{y0}-01-01').timestamp();tr=np.isfinite(ap)&(t<cut-80*3600);V=np.nan_to_num(A[:,CO]).astype(np.float32);q=np.sort(V[np.random.default_rng(0).choice(np.flatnonzero(tr),4000)],0);F=[(s,f) for s,f,_ in pickle.load(open(f'../r28/gc-{tag}{y0}.pkl','rb'))['fFalse']]
    U=rank(V[tr],q);P=[];S=0
    for s,f in F:x=val(f,U)*s;P.append((x.mean(),x.std()));S=S+(x-P[-1][0])/P[-1][1]
    return y0,(q,F,P,S.std())
def rank(V,q):
    U=np.empty_like(V)
    for j in range(V.shape[1]):U[:,j]=np.searchsorted(q[:,j],V[:,j])/2000-1
    return U
def coin(a):
    s,M=a;B=feat.build(s,1);k=(B['t']>=1640995200);yr=pd.to_datetime(B['t'][k],unit='s').year.values;C=B['C'][k].copy();O=np.zeros((k.sum(),len(GR)));LV=np.column_stack([B['LV'][z][k] for z in B['LV']]);W=np.column_stack([B['W'][z][k] for z in B['W']]);sg=B['sg'][k][:,None];o=B['o'][k][:,None]
    for j,d in enumerate(GR):
        dd=min(d,4.);X=np.c_[np.full(k.sum(),float(s=='ETH')),feat.shift(B['x'][k],dd),(o*(1-dd/100)/LV-1)*100/sg,W];X=np.nan_to_num(X[:,SEL]).astype(np.float32)
        for y0,(q,F,P,sd) in M.items():
            m=yr==y0
            if m.any():
                U=rank(X[m],q);S=0
                for (g,f),(mu,si) in zip(F,P):S=S+(val(f,U)*g-mu)/si
                O[m,j]=S/sd
    return s,B['t'][k],B['o'][k],C,O
if __name__=='__main__':
    tag=sys.argv[1];os.environ['OMP_NUM_THREADS']='1'
    with ProcessPoolExecutor(3) as e:M=dict(e.map(prepare,[(y0,tag) for y0 in range(2022,2027)]))
    with ProcessPoolExecutor(2) as e:R=list(e.map(coin,[(s,M) for s in('BTC','ETH')]))
    pickle.dump(R,open(f'../r28/zones-{tag}.pkl','wb'));print('fini',[(r[0],r[4].shape,round(r[4].std(),2)) for r in R])
