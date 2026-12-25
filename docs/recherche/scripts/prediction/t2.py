# chance de toucher un prix : l'app (Direct.reach) contre une version avec heure de la semaine + agitation 5 min
import numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
from concurrent.futures import ProcessPoolExecutor
from sklearn.linear_model import LogisticRegression
U=np.array([.3,.5,.8,1.2,1.8,2.5,3.5,5]);R=np.vstack([np.fromfile(f't1-{s}.bin').reshape(-1,38) for s in('BTC','ETH')])
b=pd.read_pickle('d3h.pkl');k=pd.Series(np.arange(len(b)),index=pd.MultiIndex.from_arrays([b.t.values,b.eth.values.astype(int)]))
ix=k.reindex(pd.MultiIndex.from_arrays([R[:,0].astype(int),R[:,1].astype(int)])).values;ok=np.isfinite(ix);R=R[ok];b=b.iloc[ix[ok].astype(int)].reset_index(drop=True);t=b.t.values;yr=pd.to_datetime(t,unit='s').year.values
VF=[c for c in b if c.startswith(('pk','rv','ph','sp'))]+['eth'];PR=pd.read_pickle('prof.pkl')
# saison des 24 h : somme de la journée type
hh=(t//3600+72)%168;H0=1577836800//3600
def se24():
    o=np.zeros(len(b))
    for e,s in enumerate(('BTC','ETH')):
        m=b.eth.values==e;wk=np.minimum((t[m]//3600-H0)//168,len(PR[s])-1);o[m]=.5*np.log(np.mean([PR[s][wk,(hh[m]+q)%168] for q in range(24)],0))
    return o
b['se24']=se24()
# cible 24 h : amplitude parcourue (max - min) comme mesure d'agitation
def ridge(X,y,l=30):
    m,s=X.mean(0),X.std(0)+1e-9;Q=(X-m)/s;w=np.linalg.solve(Q.T@Q+l*np.eye(Q.shape[1]),Q.T@(y-y.mean()))/s;return X@0+0 if 0 else (w,y.mean()-m@w)
ll=lambda y,p:-(y*np.log(p)+(1-y)*np.log(1-p))
def feats(z,extra):
    lz=np.log(z);return np.column_stack([lz,z,z*z,lz*lz]+extra+[e*lz for e in extra])
def job(a):
    T,side,y=a;c=2 if T==6 else 20;hit=R[:,c+(0 if side>0 else 1)];app=np.clip(R[:,c+2+(0 if side>0 else 1)::2][:,:8]/100,1e-4,1-1e-4)
    rng=np.log(1+(R[:,c]-R[:,c+1]))  # taille parcourue
    tr=t<pd.Timestamp(f'{y}-01-01').timestamp()-25*3600;te=yr==y;X=b[VF+['se6' if T==6 else 'se24']].values;w,k0=ridge(X[tr],np.log(np.maximum(.02,R[:,c]-R[:,c+1]))[tr]);sg=np.exp(X@w+k0);o=[]
    EX={'agitation seule':[],'+ élans':['m12','m72','m288','m864','q288','q2016']}
    P={}
    for n,cs in EX.items():
        ex=[np.repeat(b[c_].values,8) for c_ in cs];z=(np.log1p(U/100*(1 if side>0 else -1))*100*(1 if side>0 else -1))[None,:]/sg[:,None];F=feats(z.ravel(),ex);Y=(((hit[:,None]*side)>=np.abs(np.log1p(side*U/100)*100))*1).ravel();m=np.repeat(tr,8);mt=np.repeat(te,8);s=F[m].std(0);L=LogisticRegression(C=10,max_iter=400).fit((F[m]/s)[::3],Y[m][::3]);P[n]=np.clip(L.predict_proba(F[mt]/s)[:,1],1e-4,1-1e-4)
    Y=Y[mt].reshape(-1,8);return T,side,y,Y,app[te],{n:p.reshape(-1,8) for n,p in P.items()}
if __name__=='__main__':
    out=[];
    with ProcessPoolExecutor(4) as e:
        for r in e.map(job,[(T,s,y) for T in(6,24) for s in(1,-1) for y in range(2022,2027)]):out.append(r)
    pd.to_pickle(out,'t2.pkl')
    for T in(6,24):
        for s in(1,-1):
            q=[r for r in out if r[0]==T and r[1]==s];Y=np.vstack([r[3] for r in q]);A=np.vstack([r[4] for r in q]);bas=ll(Y,A)
            print(T,'h',{1:'monte',-1:'descend'}[s],'app perte',round(bas.mean(),4),'|',' | '.join(f'{n} {100*(ll(Y,np.vstack([r[5][n] for r in q])).mean()/bas.mean()-1):+.2f} % (par an {" ".join(f"{100*(ll(r[3],r[5][n]).mean()/ll(r[3],r[4]).mean()-1):+.1f}" for r in q)})' for n in q[0][5]))
            print('   distance  ',' '.join(f'{u:6.1f}' for u in U));print('   réel      ',' '.join(f'{100*v:6.1f}' for v in Y.mean(0)));print('   app       ',' '.join(f'{100*v:6.1f}' for v in A.mean(0)));print('   nouvelle  ',' '.join(f'{100*v:6.1f}' for v in np.vstack([r[5]['agitation seule'] for r in q]).mean(0)))
