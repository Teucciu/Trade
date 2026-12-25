# Direct.reach avec l'heure de la semaine : même forme, l'échelle est multipliée par l'agitation habituelle des heures à venir
import os,sys;os.environ['OMP_NUM_THREADS']='1';sys.path.insert(0,'../r14')
import numpy as np,pandas as pd,pickle;from m1 import load,bars,state,hit,LV,YR,ST,LogisticRegression,ProcessPoolExecutor,auc
sys.path.pop(0)
def load(s): a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);return dict(zip(('t','o','h','l','c','v','tb','nt'),a.T.copy()))
TS=np.array([1,2,3,6,12,24,48,72,120,168]);PR=pd.read_pickle('prof.pkl');H0=1577836800//3600
def season(t,s):   # → cumul (0…168 h) du profil à venir, et sp3, sp6 passés
    k=t//3600;W=PR[s][np.clip((k-H0)//168,0,len(PR[s])-1)];a=np.arange(len(t));now=(k+72)%168;ro=W[a[:,None],(now[:,None]+np.arange(168))%168];cu=np.cumsum(ro,1);pa=np.stack([.5*np.log(W[a[:,None],(now[:,None]-1-np.arange(w))%168].mean(1)) for w in(3,6)],1);return cu,pa
def data(seed=3,rep=3,step=1):
    g=np.random.default_rng(seed);R=[]
    for s in('BTC','ETH'):
        d=load(s);b=bars(d,12);F=state(b,1.*(s=='ETH'));i5=np.searchsorted(d['t'],b.t.values);ok=np.where((np.arange(len(b))>760)&(i5+2016<len(d['t'])))[0][::step];U,D=hit(d['o'],d['h'],d['l'],i5[ok],LV,2016);t=b.t.values[ok].astype(np.int64);cu,pa=season(t,s);k=np.arange(len(ok))
        for r in range(rep):
            a=g.integers(0,len(LV),len(ok));T=TS[g.integers(0,len(TS),len(ok))];R.append((F.values[ok],LV[a],T,.5*np.log(cu[k,T-1]/T),pa,(U[k,a]<T*12)*1,(D[k,a]<T*12)*1,t))
    return [np.concatenate([r[j] for r in R]) for j in range(8)]
def design(F,x,T,se=None,pa=None):
    s=np.exp(F[:,0]);k=s*np.sqrt(T)*(1 if se is None else np.exp(se));z=x/k;lz=np.log(z);lt=np.log(T/24);A=[lz,z,z*z,lz*lz,lt,lt*lz,lt*z,lt*lt]+([] if se is None else [se,se*lz,pa[:,0],pa[:,1],pa[:,1]*lz])
    return np.column_stack(A+[F]+[F[:,q]*lz for q in(0,1,3,4,5,14,15,16)])
def fit(A,y):
    m,s=A.mean(0),A.std(0)+1e-9;g=LogisticRegression(C=.02,max_iter=300).fit((A-m)/s,y);k=g.coef_[0]/s;return np.r_[g.intercept_[0]-(k*m).sum(),k]
P=lambda w,A:np.clip(1/(1+np.exp(-(w[0]+A@w[1:]))),1e-4,1-1e-4);ll=lambda y,p:-(y*np.log(p)+(1-y)*np.log(1-p))
def job(a):
    nm,sd,y=a;F,x,T,se,pa,up,dn,t=G;Y=up if sd=='up' else dn;tr=t<YR(y)-170*3600;te=(t>=YR(y))&(t<YR(y+1));q=(None,None) if nm=='ancien' else (se,pa);A=design(F,x,T,*q);return nm,sd,np.flatnonzero(te),P(fit(A[tr],Y[tr]),A[te])
if __name__=='__main__':
    globals()["G"]=data();print(len(G[1]));R={}
    with ProcessPoolExecutor(4) as e:
        for nm,sd,ix,p in e.map(job,[(n,s,y) for n in('ancien','semaine') for s in('up','dn') for y in range(2022,2027)]):R.setdefault((nm,sd),np.full(len(G[1]),np.nan))[ix]=p
    pickle.dump(R,open('u1.pkl','wb'));T,t=G[2],G[7];yr=pd.to_datetime(t,unit='s').year.values
    for sd in('up','dn'):
        Y=G[5] if sd=='up' else G[6];a,b=R['ancien',sd],R['semaine',sd];ok=np.isfinite(a);L=lambda m:100*(ll(Y[m],b[m]).mean()/ll(Y[m],a[m]).mean()-1)
        print(sd,f'total {L(ok):+.2f} % | par durée',' '.join(f'{q}h {L(ok&(T==q)):+.1f}' for q in TS),'| par an',' '.join(f'{L(yr==y):+.1f}' for y in range(2022,2027)),'| AUC',round(auc(Y[ok],a[ok]),4),round(auc(Y[ok],b[ok]),4))
        print('   annoncé→réel',' '.join(f'{100*b[m].mean():.0f}→{100*Y[m].mean():.0f}' for q in range(10) for m in[ok&((b*10).astype(int).clip(0,9)==q)]),'| 6 h',' '.join(f'{100*b[m].mean():.0f}→{100*Y[m].mean():.0f}' for q in range(5) for m in[ok&(T==6)&((b*5).astype(int).clip(0,4)==q)]))
