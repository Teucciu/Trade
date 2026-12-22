# « À quel prix le rebond devient-il probable ? » modèle sur les ordres limites touchés, profondeur variable, walk-forward
import numpy as np,pandas as pd,numba as nb,warnings,pickle; warnings.filterwarnings('ignore')
from q3 import D,sim,show,sh; from sklearn.linear_model import LogisticRegression,Ridge; from sklearn.metrics import roc_auc_score
FEE=.001; GRID=np.array([1.5,2,3,4,5,6,7,8,9,10,12,14,16])
@nb.njit(cache=True)
def fills(o,h,l,c,H,grid,tp,T):
    I=[];K=[];R=[];Y=[];M=[]; n=len(c); G=(1+tp)/(1-FEE)**2
    for i in range(30,n-T-1):
        if not H[i]>0: continue
        for k in range(len(grid)):
            L=H[i]*(1-grid[k]/100)
            if o[i]>L and l[i]<=L:
                x=-1.;t=L*G;lo=l[i]
                for j in range(i+1,i+T+1):
                    if h[j]>=t: x=t;break
                    lo=min(lo,l[j])
                y=x>0
                if x<0: x=c[i+T]
                I.append(i);K.append(grid[k]);R.append(x/L*(1-FEE)**2-1);Y.append(y);M.append(lo/L-1)
    return np.array(I),np.array(K),np.array(R),np.array(Y),np.array(M)
def zfeat(F,d):
    # F : valeurs connues avant la bougie (déjà décalées)
    lv=np.log(F['vol24'].clip(lower=.1)); ld=np.log(F['vold'].clip(lower=.3))
    return np.c_[np.log(d),lv,ld,F['tr200']/100,F['volr24'].clip(.2,6).pipe(np.log),(F['stL']==4).astype(float),F['rsid']/50-1,F['clv7'],(F['dip72r'])/10]
N=['ln profondeur','ln vol24','ln vol jour','tr200','ln volume rel','stage4 30s','RSI jour','clv7','repli 3j']
def data(tp,T):
    A=[]
    for s in D:
        p,F,t=D[s]; Q=F[['vol24','vold','tr200','volr24','stL','rsid','clv7','hi24p']].shift(1); Q['hi24p']=F.hi24p; Q['dip72r']=(F.hi24p/pd.Series(p[1]).shift(1).rolling(72).max()-1)*100
        I,K,R,Y,M=fills(*p,F.hi24p.values,GRID,tp,T); X=zfeat(Q.iloc[I].reset_index(drop=True),K); A.append(pd.DataFrame(X,columns=N).assign(s=s,i=I,t=t[I],d=K,r=R,y=Y,m=M))
    return pd.concat(A,ignore_index=True).replace([np.inf,-np.inf],np.nan).dropna()
if __name__=='__main__':
    for tp,T in((.015,48),(.01,24),(.02,72)):
        A=data(tp,T); print(f'\nTP {tp*100}% {T}h n={len(A)}'); g=A.groupby('d'); print(' '.join(f'-{d}%:{100*q.y.mean():.0f}%/{100*q.r.mean():+.2f}' for d,q in g)); print(' depuis 2023', ' '.join(f'-{d}%:{100*q.y.mean():.0f}%/{100*q.r.mean():+.2f}' for d,q in A[A.t>1672531200].groupby('d')))
        A['p']=np.nan
        for y in np.arange(2019,2027,.5):
            a=pd.Timestamp(f'{int(y)}-{1 if y%1==0 else 7}-01').timestamp(); b=a+184*86400
            tr=A[A.t<a-4*86400]; te=(A.t>=a)&(A.t<b); m=LogisticRegression(C=1,max_iter=500).fit(tr[N],tr.y)
            if te.any(): A.loc[te,'p']=m.predict_proba(A.loc[te,N])[:,1]
        B=A[A.p.notna()]; print(' AUC hors échantillon %.3f'%roc_auc_score(B.y,B.p)); yy=pd.to_datetime(B.t,unit='s').dt.year
        for lo,hi in((0,.5),(.5,.6),(.6,.7),(.7,.75),(.75,.8),(.8,.85),(.85,.9),(.9,1)):
            q=B[(B.p>=lo)&(B.p<hi)]
            if len(q): print(f'  prédit {lo:.2f}-{hi:.2f}: n {len(q):5d} réel {100*q.y.mean():.0f}% gain moyen {100*q.r.mean():+.2f}% creux médian {100*q.m.median():.1f}% | '+' '.join(f'{k%100}:{100*q.y[yy==k].mean():.0f}%/{100*q.r[yy==k].mean():+.1f}({(yy==k).sum()})' for k in range(2019,2027) if (yy==k).any()))
        m=LogisticRegression(C=1,max_iter=500).fit(A[N],A.y); print(' final',dict(zip(['biais']+N,np.r_[m.intercept_,m.coef_[0]].round(3))))
