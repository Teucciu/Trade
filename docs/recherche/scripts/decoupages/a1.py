# moyenne des 4 découpages contre l'app (bougies à l'heure pile)
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');from lib import *;from t3 import deepzone;from sklearn.metrics import roc_auc_score as auc;import pandas as pd
T0=1593561600;Wf=M['W'];lo=lambda p:np.log(p/(1-p));sg=lambda z:1/(1+np.exp(-z))
def m5u(s):
    T,O,H,L,C=m5(s);_,i=np.unique(T,return_index=True);return T[i],O[i],H[i],L[i],C[i]
def allv(s):
    t,o,x,C=load(s);k=t>=T0;t,o,x,C=t[k],o[k],x[k],C[k];V={0:(t,o,x,C)}
    for m in(15,30,45):
        a=np.vstack([np.fromfile(f'../r24/p-{s}-{m}-{p}.bin',np.float32).reshape(-1,Wf) for p in range(4)]).astype(float);V[m]=(T0+a[:,0]*3600,a[:,1],a[:,2:2+NF],a[:,2+NF:])
    c=V[0][0]
    for m in(15,30,45):c=np.intersect1d(c,V[m][0])
    return c,{m:tuple(z[np.searchsorted(v[0],c)] for z in v) for m,v in V.items()}
if __name__=='__main__':
    Q=[];Zr=[]
    for s in('BTC','ETH'):
        t,V=allv(s);T5=m5u(s);j=np.searchsorted(T5[0],t);ok=(j<len(T5[0])-12*24*31);t,j=t[ok],j[ok];V={m:tuple(z[ok] for z in v) for m,v in V.items()};o=V[0][1]
        print(s,len(t),'prix égaux',max(np.abs(V[m][1]/o-1).max() for m in V),'corrélation des chances au prix actuel',[round(np.corrcoef(V[0][3][:,0],V[m][3][:,0])[0,1],4) for m in(15,30,45)],'écart type des écarts (pts)',[round((V[0][3][:,2]-V[m][3][:,2]).std(),2) for m in(15,30,45)])
        CC={'app (heure pile)':V[0][3],'découpage 15 seul':V[15][3],'découpage 30 seul':V[30][3],'moyenne de 2 (0, 30)':(V[0][3]+V[30][3])/2,'moyenne de 4':sum(V[m][3] for m in V)/4}
        for D in(0,1,2,3,4,6):
            W,S,_,_=touch(*T5[1:],j,o*(1-D/100),72,12*24*30,G);k=W>=0;y=((S>=0)&(S<=864))[k];Q.append((t[k],y,{n:C[k][:,list(GR).index(D)]/100 for n,C in CC.items()}))
        for th in(78,80,82):
            for n,C in CC.items():
                d=deepzone(C,th);k=np.isfinite(d);W,S,_,_=touch(*T5[1:],j[k],o[k]*(1-d[k]/100),72,12*24*30,G);h=W>=0;Zr.append((th,n,t[k][h],S[h],d[k][h]))
    t=np.concatenate([q[0] for q in Q]);y=np.concatenate([q[1] for q in Q])*1.;P={n:np.clip(np.concatenate([q[2][n] for q in Q]),.01,.99) for n in Q[0][2]};b=P['app (heure pile)'];ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));wk=np.unique(t//(14*86400),return_inverse=True)[1];rb=np.random.default_rng(0);K=wk.max()+1
    PR=(('2020-23',t<1704067200),('2024-26',t>=1704067200))
    for nm,m in PR:
        print(nm,m.sum());s0=m&(b>=.8)
        for n,p in P.items():
            z=(ll(b)-ll(p))[m];c=np.sort(p[m])[-s0.sum()];s1=m&(p>=c);n0,n1,h0,h1_=[np.bincount(wk[x],w,K) for x,w in((s0,None),(s1,None),(s0,y[s0]),(s1,y[s1]))];bs=[]
            for _ in range(400):i=rb.integers(0,K,K);bs.append(100*(h1_[i].sum()/n1[i].sum()-h0[i].sum()/n0[i].sum()))
            print(f'  {n:22s} AUC {auc(y[m],p[m]):.4f} gain {1e4*z.mean():+5.1f}e-4 (t {z.mean()/(se(z,t[m])+1e-12):+.1f}) | autant d achats qu à 80 % : {100*y[s1].mean():.2f} ({100*(y[s1].mean()-y[s0].mean()):+.2f} ±{2*np.std(bs):.2f})')
    print('zones posées, ordre 6 h, exécution 5 min : achats ; +2 % en 3 j ; bloqués > 14 j ; > 30 j')
    for th in(78,80,82):
        for n in P:
            r=[z for z in Zr if z[0]==th and z[1]==n];t_=np.concatenate([z[2] for z in r]);S=np.concatenate([z[3] for z in r]);d=np.concatenate([z[4] for z in r]);print(f'  {th} {n:22s}',' || '.join(f'{m.sum():5d} ; {100*((S[m]>=0)&(S[m]<=864)).mean():.1f} ; {100*((S[m]<0)|(S[m]>4032)).mean():.1f} ; {100*(S[m]<0).mean():.1f} (-{d[m].mean():.1f} %)' for m in(t_<1704067200,t_>=1704067200)))
