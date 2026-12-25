# correction « heure de la semaine » posée sur la chance finale de l'app (comme evo.js) ; apprise chaque semestre sur le passé seulement
import sys;sys.path.insert(0,'../r35')
import numpy as np,pandas as pd,json,pickle,time;from h1 import touch,GR,B,U,auc,FS,I
sig=lambda x:1/(1+np.exp(-x));lg=lambda p:np.log(p/(1-p))
def load(step=1):
    o=[]
    for e,s in enumerate(('BTC','ETH')):
        y=np.vstack([np.fromfile(f'{B}r21/y-{s}-{p}.bin').reshape(-1,75) for p in(0,1)]);y=y[(y[:,0]//3600%step==0)&np.isfinite(y[:,63:]).all(1)&(y[:,63]>0)];j=json.load(open(f'{B}r13/data/data9/{s}USDT1h.json'));a=np.array([[k['time'],k['open'],k['high'],k['low']] for k in j],float);ix=np.searchsorted(a[:,0],y[:,0]).astype(np.int64);Y=touch(a[:,1],a[:,2],a[:,3],ix,GR,U,72,6)
        for q in range(8):m=np.isfinite(Y[:,q]);o.append(np.c_[y[m,0],np.full(m.sum(),q),np.full(m.sum(),e),Y[m,q],np.clip(y[m,63+q]/100,.02,.98),y[m,2+I['vol24']],y[m,2+I['fv']]])
    return np.vstack(o)
def four(t,D,W,X=0):
    h=(t//3600)%24;w=(t//3600+72)%168;f=[]
    for k in range(1,D+1):f+=[np.sin(2*np.pi*k*h/24),np.cos(2*np.pi*k*h/24)]
    for k in range(1,W+1):f+=[np.sin(2*np.pi*k*w/168),np.cos(2*np.pi*k*w/168)]
    if X:we=(((t//86400)+4)%7%6==0)*1.;f+=[we]+[we*x for x in f[:2*D]]
    return np.stack(f,1)
def fit(F,off,y,w,lam):
    b=np.zeros(F.shape[1]+1);A=np.c_[np.ones(len(F)),F];L=np.eye(A.shape[1])*lam;L[0,0]=1e-6
    for _ in range(6):p=sig(off+A@b);g=A.T@(w*(y-p))-L@b;H=(A*(w*p*(1-p))[:,None]).T@A+L;b+=np.linalg.solve(H,g)
    return b
SEM=[pd.Timestamp(f'{y}-{m}-01').timestamp() for y in range(2021,2027) for m in('01','07')]+[9e18]
def wf(N,fe,lam,icpt=False):
    F=fe(N);off=lg(N[:,4]);y=N[:,3];q=N[:,1].astype(int);w=1/np.bincount(q)[q];w*=len(w)/w.sum()*1.;out=np.full(len(N),np.nan)
    for a,b in zip(SEM[:-1],SEM[1:]):
        tr=N[:,0]<a-80*3600;te=(N[:,0]>=a)&(N[:,0]<b)
        if tr.sum()<5000 or not te.any():continue
        m=F[tr].mean(0);c=fit(F[tr]-m,off[tr],y[tr],w[tr]/8,lam);out[te]=sig(off[te]+(F[te]-m)@c[1:]+(c[0] if icpt else 0))
    return out
def show(N,P,n):
    y=N[:,3];Yr=pd.to_datetime(N[:,0],unit='s').year.values;a0=N[:,4];ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));o=[]
    for a,b in((2021,2023),(2024,2026)):
        q=(Yr>=a)&(Yr<=b)&np.isfinite(P);df=(ll(a0)-ll(P))[q];wk=(N[q,0]//604800).astype(int);wk-=wk.min();s=np.bincount(wk,df-df.mean());tt=df.mean()/(np.sqrt((s**2).sum())/len(df)+1e-12);r=[]
        for th in(.75,.8,.82):k=int((a0[q]>=th).sum());r.append(f'{100*y[q][np.argsort(-a0[q])[:k]].mean():.1f}→{100*y[q][np.argsort(-P[q])[:k]].mean():.1f}')
        o.append(f'{a}-{b} AUC {auc(y[q],a0[q]):.4f}→{auc(y[q],P[q]):.4f} gain {1e4*df.mean():+.0f} (t {tt:+.1f}) 75/80/82 : {" ".join(r)}')
    print(f'{n:26s}',' | '.join(o),flush=True)
if __name__=='__main__':
    t0=time.time();N=load(2);N=N[N[:,0]>=pd.Timestamp('2018-01-01').timestamp()];print(len(N),pd.to_datetime(N[:,0].min(),unit='s'),round(time.time()-t0))
    zt=lambda N:(2.2/(np.exp(N[:,6])*np.sqrt(72)))[:,None]
    V={'jour 1':lambda N:four(N[:,0],1,0),'jour 2':lambda N:four(N[:,0],2,0),'jour 3':lambda N:four(N[:,0],3,0),'semaine 1':lambda N:four(N[:,0],0,1),'semaine 2':lambda N:four(N[:,0],0,2),'jour 2 + semaine 2':lambda N:four(N[:,0],2,2),'jour 2 × week-end':lambda N:four(N[:,0],2,0,1),'jour 2 × distance':lambda N:np.c_[four(N[:,0],2,0),four(N[:,0],2,0)*zt(N)]}
    for n,f in V.items():show(N,wf(N,f,20.),n)
    for l in(2.,100.,400.):show(N,wf(N,V['jour 2 + semaine 2'],l),f'jour 2 + sem 2, frein {l:.0f}')
    print(round(time.time()-t0))
