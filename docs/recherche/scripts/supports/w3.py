# poser l'ordre sur le support voisin de la zone à 80 % au lieu de la zone : exécution 5 min, et blocage long
import os,sys;sys.path.insert(0,os.getcwd());import sr;os.chdir('../r21');sys.path.insert(0,'.');from lib import *;from t3 import deepzone;from concurrent.futures import ProcessPoolExecutor
def job(a):
    s,w=a;t,o,x,C=load(s);H=h1(s);T5,O5,H5,L5,C5=m5(s);k=(t>=1593561600)&(t<T5[-1]-86400*38);t,o,C=t[k],o[k],C[k];d=deepzone(C,80);k=np.isfinite(d)&(d<=8);t,o,d=t[k][::2],o[k][::2],d[k][::2];z=o*(1-d/100)
    i=np.searchsorted(H['t'],t);PL,PH=sr.piv(H['l'],w,-1.),sr.piv(H['h'],w,1.);il,ih=np.flatnonzero(PL),np.flatnonzero(PH);rng=np.random.default_rng(5)
    dn=np.full(len(t),np.nan);up=dn.copy()
    for q in range(len(t)):
        a1=il[(il+w<i[q])&(il>=i[q]-2160)];a2=ih[(ih+w<i[q])&(ih>=i[q]-2160)];v=np.r_[H['l'][a1],H['h'][a2]]/z[q]-1
        b=v[(v<=0)&(v>-.012)];c=v[(v>0)&(v<.012)&(z[q]*(1+v)<=o[q])]
        if len(b):dn[q]=b.max()
        if len(c):up[q]=c.min()
    j=np.searchsorted(T5,t);R={}
    def run(L,m):W,S,D,_=touch(O5,H5,L5,C5,j[m],L[m],72,12*24*30,G);return W,S,D
    # hasard : même écart que le support, mais emprunté à un autre moment
    for nm,sh in(('support juste dessous',dn),('support juste dessus',up)):
        m=np.isfinite(sh);r=sh.copy();r[m]=rng.permutation(sh[m]);r[(z*(1+r)>o)]=0
        for lb,L in(('zone seule',z),(nm,z*(1+sh)),('même décalage au hasard',z*(1+r)),('support +0,1 %',z*(1+sh)*1.001)):W,S,D=run(L,m);R[nm,lb]=np.c_[t[m],W,S,D]
    m=~np.isfinite(dn)&~np.isfinite(up);W,S,D=run(z,m);R['aucun support à ±1,2 %','zone seule']=np.c_[t[m],W,S,D];return w,R
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e:Q=list(e.map(job,[(s,w) for w in(12,48) for s in('BTC','ETH')]))
    for w in(12,48):
        print(f'supports = creux ou sommets sur {2*w//24} j autour, 90 derniers jours')
        for k in Q[0][1]:
            v=np.vstack([r[k] for ww,r in Q if ww==w]);o=[]
            for p in(v[:,0]<1704067200,v[:,0]>=1704067200):
                h=p&(v[:,1]>=0);S=v[h,2];ok=(S>=0)&(S<=864);o.append(f'touché {100*h.sum()/p.sum():4.1f} % | +2 % en 3 j {100*ok.mean():.1f} ±{196*se(ok*1.,v[h,0]):.1f} | bloqué >14 j {100*((S<0)|(S>4032)).mean():4.1f} % >30 j {100*(S<0).mean():4.1f} %')
            print(f'  {k[0]:24s} {k[1]:24s}',' || '.join(o))
