# compte ALL IN et zones touchées : app actuelle contre app + formules évoluées (dose fixée), 2022-2026, 5 min
import os,sys,pickle;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r26')
from c1 import *;from t3 import deepzone
Z_=[pickle.load(open(f'../r28/zones-{x}.pkl','rb')) for x in sys.argv[1].split(',')];lg=lambda c:np.log(np.clip(c/100,.005,.995)/(1-np.clip(c/100,.005,.995)))
def curve(i,k):   # chance recalculée, rendue croissante avec la profondeur comme l'app
    s,t,o,C,_=Z_[0][i];O=sum(z[i][4] for z in Z_)/len(Z_);return t,o,100/(1+np.exp(-(lg(C)+k*O)))
def ladder(k,th):
    Y=[];T5=None
    for i in range(2):
        s=Z_[0][i][0];t,o,C=curve(i,k);q,O5,H5,L5,C5=m5u(s);Y.append((t,o*(1-deepzone(C,th)/100),q,O5,H5,L5,C5));T5=q if T5 is None else np.intersect1d(T5,q)
    T5=T5[(T5>=Y[0][0][0])];r=[]
    for t,z,q,O5,H5,L5,C5 in Y:i=np.searchsorted(q,T5);j=np.clip(np.searchsorted(t,T5,'right')-1,0,len(t)-1);r.append((O5[i],H5[i],L5[i],C5[i],np.where(T5-t[j]<7200,z[j],np.nan)))
    return T5,*[np.array([a[v] for a in r]) for v in range(5)]
@nb.njit
def first(O,H,L,Z,q,gap,T,G):   # chaque arrivée dans la zone (une toutes les `gap` barres au plus) : barres jusqu'à +2 % net
    out=[];nxt=0;n=O.shape[1]
    for k in range(n):
        if k<nxt or not(L[q,k]<=Z[q,k]):continue
        f=min(Z[q,k],O[q,k]);r=-1
        for j in range(k+1,min(n,k+T)):
            if H[q,j]>=f*G:r=j-k;break
        if k+T<n or r>=0:out.append((k,r,f))
        nxt=k+gap
    return out
if __name__=='__main__':
    G_=1.02/F2;W=pd.date_range('2022-01-01','2025-12-01',freq='MS');yr=np.array([w.year for w in W]);print('dose, seuil | arrivées dans la zone (1 par 12 h et par crypto) : n, +2 % en 3 j, bloquées > 30 j : 2022-23 || 2024-26 | ALL IN 1 an (48 départs, 25 % ratés) : départs 2022-23 || 2024-25, 5 pires')
    base=None
    for th in((80.,81.) if 'w' not in sys.argv[1] else (80.,)):
        for k in((0.,.05,.08,.12) if th==80 else (.05,.08)):
            T5,O,H,L,C,Z=ladder(k,th);o=[]
            ev=[(q,)+e for q in range(2) for e in first(O,H,L,Z,q,144,288*31,G_)];tt=np.array([T5[e[1]] for e in ev]);r=np.array([e[2] for e in ev])
            for m in(tt<1704067200,tt>=1704067200):s=((r[m]>=0)&(r[m]<=864))*1.;o.append(f'{m.sum():4d}, {100*s.mean():.1f} % ±{200*se(s,tt[m]):.1f}, {100*(r[m]<0).mean():.1f} %')
            v=np.array([sim(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z,Z,0.,1,0,0.,0,0,1.,40,.25).mean(0) for w in W]);base=v if base is None else base;d=v[:,0]-base[:,0]
            print(f'{k:.2f}, {th:.0f} % |',' || '.join(o),f'| {v[yr<2024,0].mean():+5.0f} || {v[yr>=2024,0].mean():+5.0f}, pires {np.sort(v[:,0])[:5].mean():+5.0f} | ventes/an {v[:,2].mean():.0f} | mieux {100*(d>0).mean():.0f} % | latent moy {v[:,4].mean():+.0f}',flush=True)
