# bandes : élargir selon le calme ; décaler avec le trait du milieu ; 6 heures d'un coup
import numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
from sklearn.linear_model import Ridge;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline
d=pd.read_pickle('d3h.pkl');yr=pd.to_datetime(d.t,unit='s').dt.year.values;t=d.t.values;M=pd.read_pickle('m1.pkl')[('tout','L1')]*np.exp(d.pk288.values)[:,None];V=[c for c in d if c.startswith(('pk','rv','ph','sp'))];q=np.array([.1,.25,.75,.9])
pb=lambda Y,P:np.maximum(q*(Y[:,None]-P),(q-1)*(Y[:,None]-P)).mean()
out={}
for j in range(1,7):
    X=d[V+['eth',f'se{j}']].values;Y=d[f'y{j}'].values/100/np.sqrt(j);r=d[f'r{j}'].values
    for y in range(2022,2027):
        c=pd.Timestamp(f'{y}-01-01').timestamp();tr=t<c-7*3600;te=yr==y;s=make_pipeline(StandardScaler(),Ridge(30)).fit(X[tr],r[tr]).predict(X);u=s-.5*(d.ph168+d.ph720).values
        k=np.quantile(Y[tr]/np.exp(s[tr]),q);out.setdefault(('fixe',j),[]).append(np.exp(s[te])[:,None]*k)
        a=np.abs(Y[tr])/np.exp(s[tr]);ks=np.quantile(a,[.8,.5]);sy=np.array([-ks[0],-ks[1],ks[1],ks[0]]);out.setdefault(('symétrique',j),[]).append(np.exp(s[te])[:,None]*sy)
        for l in(1,.5):out.setdefault((f'décalé ×{l}',j),[]).append(np.exp(s[te])[:,None]*sy+l*M[te,j-1][:,None])
        cut=np.quantile(s[tr],[1/3,2/3]);g=np.digitize(s,cut);K=np.array([np.quantile(np.abs(Y[tr])[g[tr]==i]/np.exp(s[tr][g[tr]==i]),[.8,.5]) for i in range(3)])
        # multiplicateur qui glisse avec le niveau (droite passant par les 3 groupes)
        mg=np.array([s[tr][g[tr]==i].mean() for i in range(3)]);z=np.clip(s[te],mg[0]-.3,mg[2]+.3);kk=np.stack([np.polyval(np.polyfit(mg,K[:,i],1),z) for i in range(2)],1);out.setdefault(('selon le calme',j),[]).append(np.exp(s[te])[:,None]*np.column_stack([-kk,kk[:,::-1]]))
ix=np.concatenate([np.flatnonzero(yr==y) for y in range(2022,2027)]);yy=yr[ix];lv=pd.qcut(d.pk288.values[ix],3,labels=False)
for n in('fixe','symétrique','décalé ×1','décalé ×0.5','selon le calme'):
    o=[]
    for j in(1,3,6):
        Y=(d[f'y{j}'].values/100/np.sqrt(j))[ix];P=np.vstack(out[(n,j)]);c8=(Y>P[:,0])&(Y<P[:,3]);c5=(Y>P[:,1])&(Y<P[:,2]);o.append(f'{j}h perte {1e5*pb(Y,P):.2f} 80→{100*c8.mean():.1f} ({" ".join(f"{100*c8[yy==y].mean():.0f}" for y in range(2022,2027))} ; {" ".join(f"{100*c8[lv==k].mean():.0f}" for k in range(3))}) 50→{100*c5.mean():.1f}')
    print(f'{n:15s}',' | '.join(o))
