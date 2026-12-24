# profondeur du carnet (futures, ±1 à ±5 %) : prédit-elle le sens à 1-7 jours, et la réussite des zones, au-delà de l'app ? 2023-24 pour apprendre, 2025-26 pour juger, puis l'inverse
import sys,os;os.chdir('../r21');sys.path.insert(0,'.');sys.argv=['x'];from t2 import *
from scipy.stats import spearmanr
B=np.load('../r22/book.npz');X={}
for s in('BTC','ETH'):
    k=sorted(x for x in B.files if x.startswith(s));T=np.concatenate([pd.Timestamp(x[3:]).timestamp()+3600*np.arange(24) for x in k]);V=np.vstack([B[x] for x in k]);D=pd.DataFrame(V,index=T).reindex(np.arange(T[0],T[-1]+1,3600)).ffill(limit=6);F={}
    im=lambda a,b:np.log(D[a]/D[b]);bid={1:4,2:3,5:0};ask={1:5,2:6,5:9}
    for w in(1,6,24,72,168):
        for d in(1,2,5):F[f'desequ{d}_{w}']=im(bid[d],ask[d]).rolling(w,min_periods=w//2+1).mean()
        F[f'prof2_{w}']=np.log((D[3]+D[6]).rolling(w,min_periods=w//2+1).mean()/(D[3]+D[6]).rolling(720,min_periods=300).mean());F[f'pente_{w}']=np.log((D[4]+D[5])/(D[0]+D[9])).rolling(w,min_periods=w//2+1).mean()
    for d in(1,2,5):x=im(bid[d],ask[d]);F[f'z{d}']=(x.rolling(24).mean()-x.rolling(720,min_periods=300).mean())/x.rolling(720,min_periods=300).std()
    F=pd.DataFrame(F).shift(1);H=h1(s);H=pd.DataFrame(H).set_index('t');c=np.log(H.c);R=pd.DataFrame({h:(c.shift(-h+1)-np.log(H.o))*100 for h in(24,72,168)});F=F.join(R);X[s]=F
N=[c for c in X['BTC'].columns if isinstance(c,str)];A1=(1.672e9,1735689600);A2=(1735689600,9e18)
print('corrélation de rang avec le rendement futur (24 h, 3 j, 7 j), t par semaine : 2023-24 || 2025-26 (BTC et ETH ensemble)')
rows=[]
for n in N:
    o=[]
    for lo,hi in(A1,A2):
        for h in(24,72,168):
            z=pd.concat([X[s].loc[(X[s].index>=lo)&(X[s].index<hi),[n,h]].dropna().rank(pct=True)-.5 for s in X]);p=(z[n]*z[h]).values*12;o.append((p.mean(),p.mean()/se(p,z.index.values)))
    rows.append((n,o))
rows.sort(key=lambda r:-abs(r[1][0][1]+r[1][1][1]+r[1][2][1]))
for n,o in rows:print(f'{n:12s}',' '.join(f'{a:+.3f} (t {b:+.1f})' for a,b in o[:3]),'||',' '.join(f'{a:+.3f} (t {b:+.1f})' for a,b in o[3:]))
# ajout au modèle : cas touchés du jeu app
eth=A[:,ix['eth_']]>0;Q=np.full((len(t),len(N)),np.nan)
for s,m in(('BTC',~eth),('ETH',eth)):Q[m]=X[s][N].reindex(t[m]).values
ok=np.isfinite(Q[:,0])&(t>1.675e9);l=np.log(app/(1-app));pp=np.full(len(t),np.nan);from sklearn.linear_model import LogisticRegression as LR
for tr,te in((ok&(t<A1[1]-80*3600),ok&(t>=A1[1])),(ok&(t>=A1[1]+80*3600),ok&(t<A1[1]))):
    G_=sum(lgb.train(P|dict(num_iterations=80,num_leaves=5,min_data_in_leaf=500,seed=q,num_threads=4),lgb.Dataset(np.c_[Q[tr],A[tr][:,[ix['D'],ix['fv']]]],y[tr],init_score=l[tr])).predict(np.c_[Q[te],A[te][:,[ix['D'],ix['fv']]]],raw_score=True) for q in(1,2,3))/3+l[te];p=1/(1+np.exp(-G_));y_=y[te];a_=app[te]
    z=-(y_*np.log(a_)+(1-y_)*np.log(1-a_))+(y_*np.log(p)+(1-y_)*np.log(1-p));q=lambda v:100*y_[v>=np.quantile(v,.85)].mean();print(f'jugé sur {pd.Timestamp(t[te].min(),unit="s").year}-{pd.Timestamp(t[te].max(),unit="s").year} n {te.sum()} AUC app {auc(y_,a_):.4f} → + carnet {auc(y_,p):.4f}, gain {z.mean()*1e4:+.1f}e-4 (t {z.mean()/se(z,t[te]):+.1f}), 15 % meilleurs {q(a_):.1f} → {q(p):.1f}')
