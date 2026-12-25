# qu'apporte quoi ? bougies 1 h seules, + heure de la semaine, + bougies 5 min
from t2 import *
SETS={'1 h':['ph72','ph168','ph720','pk288','rv288','pk72','pk144','eth'],'1 h + semaine':['ph72','ph168','ph720','pk288','rv288','pk72','pk144','eth','sp6','sp24','SE'],'5 min':[c for c in VF if c[:2]!='sp'],'5 min + semaine':VF+['SE']}
def job3(a):
    n,T,side,y=a;c=2 if T==6 else 20;hit=R[:,c+(0 if side>0 else 1)];tr=t<pd.Timestamp(f'{y}-01-01').timestamp()-25*3600;te=yr==y;X=b[[('se6' if T==6 else 'se24') if q=='SE' else q for q in SETS[n]]].values;w,k0=ridge(X[tr],np.log(np.maximum(.02,R[:,c]-R[:,c+1]))[tr]);sg=np.exp(X@w+k0)
    d_=np.abs(np.log1p(side*U/100)*100);z=d_[None,:]/sg[:,None];F=feats(z.ravel(),[]);Y=((hit[:,None]*side>=d_)*1).ravel();m=np.repeat(tr,8);mt=np.repeat(te,8);s=F[m].std(0);L=LogisticRegression(C=10,max_iter=400).fit((F[m]/s)[::3],Y[m][::3]);p=np.clip(L.predict_proba(F[mt]/s)[:,1],1e-4,1-1e-4);app=np.clip(R[te][:,c+2+(0 if side>0 else 1)::2][:,:8].ravel()/100,1e-4,1-1e-4);return (T,side,n),ll(Y[mt],p).sum(),ll(Y[mt],app).sum()
if __name__=='__main__':
    S={}
    with ProcessPoolExecutor(4) as e:
        for k,p,a in e.map(job3,[(n,T,s,y) for n in SETS for T in(6,24) for s in(1,-1) for y in range(2022,2027)]):S.setdefault(k,[]).append((p,a))
    for k,v in S.items():v=np.array(v);print(k,f'{100*(v[:,0].sum()/v[:,1].sum()-1):+.2f} %',' '.join(f'{100*(x/y-1):+.1f}' for x,y in v))
