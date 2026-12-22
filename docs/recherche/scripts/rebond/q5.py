# Localisateur : à l'instant i, pour chaque prix x % plus bas, chance de rebond +tp net en T h si ce prix est touché dans les 24 h
import numpy as np,pandas as pd,numba as nb,warnings,pickle,sys; warnings.filterwarnings('ignore')
from q3 import D,show; from sklearn.linear_model import LogisticRegression; from sklearn.metrics import roc_auc_score
FEE=.001; GRID=np.array([0,.5,1,1.5,2,3,4,5,6,7,8,10,12,15.])
@nb.njit(cache=True)
def snap(o,h,l,c,idx,grid,tp,T,W):
    m=len(idx);g=len(grid);R=np.full((m,g),np.nan);Y=np.full((m,g),np.nan);n=len(c);G=(1+tp)/(1-FEE)**2
    for a in range(m):
        i=idx[a]; P=o[i]                         # prix connu à l'ouverture de i
        if i+W+T+1>=n: continue
        for k in range(g):
            L=P*(1-grid[k]/100); q=-1
            for j in range(i,i+W):
                if l[j]<=L: q=j;break
            if q<0: break
            t=L*G; x=-1.
            for j in range(q+1,q+T+1):
                if h[j]>=t: x=t;break
            Y[a,k]=x>0; R[a,k]=(x if x>0 else c[q+T])/L*(1-FEE)**2-1
    return R,Y
N=['ln profondeur','ln écart','ln vol24','ln vol jour','prof/vol24','tr200','ln volume','stage4','RSI jour','clv7','repli 3j']
def base(s):
    p,F,t=D[s]; Q=pd.DataFrame({k:F[k].shift(1) for k in('vol24','vold','tr200','volr24','stL','rsid','clv7','vol6')}); Q['hi']=F.hi24p; Q['h3']=pd.Series(p[1]).shift(1).rolling(72).max(); Q['o']=p[0]; return Q
def fx(Q,d):
    L=Q.o*(1-d/100); dep=((1-L/Q.hi)*100).clip(lower=.1)
    return np.c_[np.log(dep+1),np.full(len(Q),np.log(d+1)),np.log(Q.vol24.clip(lower=.1)),np.log(Q.vold.clip(lower=.3)),(dep/Q.vol24.clip(lower=.1)).clip(upper=25)/10,Q.tr200/100,np.log(Q.volr24.clip(.2,6)),(Q.stL==4)*1.,Q.rsid/50-1,Q.clv7,(1-Q.hi/Q.h3)*10]
Bq={s:base(s) for s in D}
def table_(tp,T,step=3):
    A=[]
    for s in D:
        p,F,t=D[s]; idx=np.arange(4900,len(t),step); R,Y=snap(*p,idx,GRID,tp,T,24); Q=Bq[s].iloc[idx]
        for k,d in enumerate(GRID):
            m=~np.isnan(Y[:,k]); A.append(pd.DataFrame(fx(Q[m],d),columns=N).assign(s=s,i=idx[m],t=t[idx[m]],d=d,r=R[m,k],y=Y[m,k]))
    return pd.concat(A,ignore_index=True).replace([np.inf,-np.inf],np.nan).dropna()
def edges(): return [pd.Timestamp(f'{y}-{m}-01').timestamp() for y in range(2020,2027) for m in('01','07')]+[9e18]
def fit(tr): 
    w=1/tr.groupby('d').y.transform('size'); return LogisticRegression(C=1,max_iter=600).fit(tr[N],tr.y,sample_weight=w/w.mean())
def wf(tp,T):
    A=table_(tp,T); A['p']=np.nan; E=edges(); M=[]
    for a,b in zip(E[:-1],E[1:]):
        m=fit(A[A.t<a-5*86400]); M.append((a,m)); te=(A.t>=a)&(A.t<b)
        if te.any(): A.loc[te,'p']=m.predict_proba(A.loc[te,N].values)[:,1]
    return A,M
def series(M):
    # p[s] : (heures × grille) hors échantillon
    out={}
    for s in D:
        t=D[s][2]; Q=Bq[s]; Pm=np.full((len(t),len(GRID)),np.nan); E=edges()
        for (a,m),b in zip(M,E[1:]):
            z=(t>=a)&(t<b); q=Q[z]
            if not z.any(): continue
            for k,d in enumerate(GRID):
                X_=np.nan_to_num(fx(q,d)); Pm[z,k]=m.predict_proba(X_)[:,1]
        out[s]=Pm
    return out
if __name__=='__main__':
    for tp,T in((.015,48),(.02,72)):
        A,M=wf(tp,T); B=A[A.p.notna()]; yy=pd.to_datetime(B.t,unit='s').dt.year; print(f'\nTP {tp*100}%/{T}h n={len(B)} AUC {roc_auc_score(B.y,B.p):.3f}')
        for lo,hi in((0,.5),(.5,.6),(.6,.7),(.7,.75),(.75,.8),(.8,.85),(.85,.9),(.9,1)):
            q=B[(B.p>=lo)&(B.p<hi)]; g=yy[q.index]; print(f'  prédit {lo:.2f}-{hi:.2f}: n {len(q):6d} réel {100*q.y.mean():.0f}% gain {100*q.r.mean():+.2f}% | '+' '.join(f'{k%100}:{100*q.y[g==k].mean():.0f}/{100*q.r[g==k].mean():+.1f}({(g==k).sum()})' for k in range(2020,2027) if (g==k).any()))
        m=fit(A); print('  final',dict(zip(['b']+N,[float(v) for v in np.r_[m.intercept_,m.coef_[0]].round(3)])))
        S=series(M); pickle.dump((tp,T,S),open(f'data/loc{int(tp*1000)}.pkl','wb'))
        from q3 import sim
        for th in(.7,.75,.8,.82,.85):
            out=[]
            for s in D:
                p,F,t=D[s]; Pm=S[s]; ok=Pm>=th; any_=ok.any(1); k=ok.argmax(1); lim=p[0]*(1-GRID[k]/100); 
                e,x,r,w=sim(*p,np.where(any_,lim,1.),any_&~np.isnan(Pm[:,0]),tp,T,0); out.append(pd.DataFrame(dict(s=s,t=t[e],h=x-e,r=r,w=w)))
                if s=='BTC': z=t>1672531200; print(f'   seuil {th}: zone existante {100*any_[z].mean():.0f}% du temps (BTC 2023+), écart médian {np.median(GRID[k][z&any_]):.1f}%')
            show(f'localisateur p≥{th} TP{tp*100}%',pd.concat(out),2020)
