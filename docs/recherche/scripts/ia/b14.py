# deux horloges : volume échangé (barres de volume égal) et mouvements de prix (changements de direction de x %, Olsen) ; mesures par heure, passé seulement
import numpy as np,numba as nb,pickle,sys
def load(s):
    a=np.vstack([np.fromfile(f'b5-{s}USDT.bin').reshape(-1,8),np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8)]);_,i=np.unique(a[:,0],return_index=True);a=a[i];t=a[:,0];return t,a
@nb.njit
def volclock(ih,h,l,c,q,cq,cb,tg,NV):
    # pour chaque heure : remonter jusqu'à avoir tg x NV d'argent échangé
    out=np.full((len(ih),len(NV)*7),np.nan)
    for r in range(len(ih)):
        i=ih[r]   # première barre non connue
        for v in range(len(NV)):
            need=tg[r]*NV[v];j=np.searchsorted(cq,cq[i]-need)
            if j<=0 or need!=need:continue
            j=min(j,i-2);hi=-1.;lo=1e18;kl=j;kh=j;pv=0.;path=0.
            for k in range(j,i):
                if h[k]>hi:hi=h[k];kh=k
                if l[k]<=lo:lo=l[k];kl=k
                pv+=q[k]*c[k]
                if k>j:path+=abs(np.log(c[k]/c[k-1]))
            p=c[i-1];Q=cq[i]-cq[j];w=v*7
            out[r,w]=np.log((i-j)/288./NV[v]);out[r,w+1]=100*np.log(p/c[j]);out[r,w+2]=100*np.log(hi/lo);out[r,w+3]=(p-lo)/(hi-lo+1e-12);out[r,w+4]=abs(np.log(p/c[j]))/(path+1e-9);out[r,w+5]=(cq[i]-cq[kl])/Q;out[r,w+6]=100*np.log(p*Q/pv) if pv>0 else np.nan
    return out
@nb.njit
def dc(ih,h,l,c,ths):
    out=np.full((len(ih),len(ths)*7),np.nan);n=len(c)
    for a in range(len(ths)):
        th=ths[a];up=True;ext=c[0];ev=np.zeros(n,np.int32);evp=np.zeros(n);ne=0;r=0;st=0;os=np.zeros(n);sg=np.zeros(n,np.int8);dur=np.zeros(n);last=c[0];lastk=0
        for k in range(n):
            while r<len(ih) and ih[r]==k:
                if ne>30:
                    p=c[k-1];w=a*7;m=ne-1
                    j=m;c7=0;c30=0
                    while j>=0 and ev[j]>k-288*30:
                        c30+=1
                        if ev[j]>k-288*7:c7+=1
                        j-=1
                    o=0.;d=0.;b=0.
                    for z in range(m-19,m+1):
                        o+=os[z];d+=dur[z];b+=os[z]*sg[z]
                    out[r,w]=1. if up else -1.;out[r,w+1]=np.log(p/evp[m])/th;out[r,w+2]=np.log1p((k-ev[m])/288.);out[r,w+3]=c7-c30/4.3;out[r,w+4]=np.log1p(c30);out[r,w+5]=o/20;out[r,w+6]=b/20
                r+=1
            if up:
                if h[k]>ext:ext=h[k]
                if l[k]<=ext*(1-th):
                    if ne>0:os[ne-1]=np.log(ext/evp[ne-1])/th;dur[ne-1]=k-ev[ne-1]
                    evp[ne]=ext*(1-th);ev[ne]=k;sg[ne]=-1;ne+=1;up=False;ext=l[k]
            else:
                if l[k]<ext:ext=l[k]
                if h[k]>=ext*(1+th):
                    if ne>0:os[ne-1]=np.log(evp[ne-1]/ext)/th;dur[ne-1]=k-ev[ne-1]
                    evp[ne]=ext*(1+th);ev[ne]=k;sg[ne]=1;ne+=1;up=True;ext=h[k]
    return out
if __name__=='__main__':
    for s in('BTC','ETH'):
        t,a=load(s);h,l,c=a[:,2],a[:,3],a[:,4];q=a[:,5]*c;cq=np.r_[0,np.cumsum(q)];g=np.arange(np.ceil(t[0]/3600)*3600+90*86400,t[-1],3600);ih=np.searchsorted(t,g)
        tg=(cq[ih]-cq[np.maximum(ih-288*60,0)])/60   # argent échangé par jour, moyenne des 60 derniers jours
        V=volclock(ih,h,l,c,q,cq,cq,tg,np.array([.25,1.,3.,7.,14.,30.]));Dn=dc(ih,h,l,c,np.array([.01,.02,.03,.05,.08]))
        pickle.dump((g-3600,{'horloge au volume':V,'horloge au prix (Olsen)':Dn,'les deux':np.c_[V,Dn]}),open(f'../r25/horloge-{s}.pkl','wb'));print(s,V.shape,np.isfinite(V).mean().round(3),np.isfinite(Dn).mean().round(3),np.nanmedian(V[:,7:14],0).round(2),np.nanmedian(Dn[:,7:14],0).round(2))
        for w in(60,):   # témoin : décalé de 60 jours
            pickle.dump((g-3600,{'témoin (décalé de 60 j)':np.roll(np.c_[V,Dn],24*w,0)}),open(f'../r25/horlogex-{s}.pkl','wb'))
