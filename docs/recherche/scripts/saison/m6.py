from m3 import *;from numba import njit
@njit(cache=True)
def ac2(O,H,L,lv,lw,a,b,K,gaps,dts,cap,G,out,step,sz):
    C=5500.;E=np.zeros((2,8));Q=np.zeros((2,8));B=np.zeros((2,8),np.int64);nb=np.zeros(2,np.int64);cash=0.;f=.998001;n=0;w=0;last=np.full(2,-10**9)
    for i in range(a,b):
        for s in range(2):
            q=0
            while q<nb[s]:
                T=E[s,q]*(1+G)/f
                if i>B[s,q] and H[s,i]>=T:
                    cash+=Q[s,q]*(max(T,O[s,i])/E[s,q]*f-1);n+=1
                    for z in range(q,nb[s]-1): E[s,z]=E[s,z+1];B[s,z]=B[s,z+1];Q[s,z]=Q[s,z+1]
                    nb[s]-=1
                else: q+=1
        for s in range(2):
            while nb[0]+nb[1]<K and nb[s]<cap:
                k=nb[s]
                if k==0:
                    p=lv[s,i]
                    if L[s,i]>p: break
                else:
                    if lw[s,i]<=0 or i-last[s]<dts[k]: break
                    p=1e18
                    for z in range(k): p=min(p,E[s,z])
                    p=min(p*(1-gaps[k]),lw[s,i])
                    if L[s,i]>p: break
                p=min(p,O[s,i]);E[s,k]=p;B[s,k]=i;Q[s,k]=C*sz[nb[0]+nb[1]];nb[s]+=1;last[s]=i
        if (i-a)%step==0 and w<len(out):
            la=0.
            for s in range(2):
                for z in range(nb[s]): la+=Q[s,z]*(O[s,i]/E[s,z]*f-1)
            out[w,0]=cash+la;out[w,1]=(nb[0]+nb[1])==K;w+=1
    return n
g=lambda *x:np.array([0,*x]+[x[-1]]*8,float);e3=np.full(8,1/3)
V={'actuel 2/2':dict(),'max 2 par crypto':dict(cap=2),'2% puis 4%':dict(gaps=g(.02,.04)),'2% puis 6%':dict(gaps=g(.02,.06)),'2% puis 10%':dict(gaps=g(.02,.10)),'3% 3%':dict(gaps=g(.03,.03)),'4% 4%':dict(gaps=g(.04,.04)),'5% 5%':dict(gaps=g(.05,.05)),'4% 8%':dict(gaps=g(.04,.08)),
 '6 h entre':dict(dts=g(72,72)),'24 h entre':dict(dts=g(288,288)),'48 h entre':dict(dts=g(576,576)),'72 h entre':dict(dts=g(864,864)),'7 j entre':dict(dts=g(2016,2016)),'0 puis 7 j':dict(dts=g(0,2016)),'24 h puis 7 j':dict(dts=g(288,2016)),'4 paliers max 2/crypto':dict(K=4,cap=2,sz=np.full(8,.25)),'4 pal. max 3, 24 h':dict(K=4,cap=3,sz=np.full(8,.25),dts=g(288,288)),'max 2/crypto, 24 h':dict(cap=2,dts=g(288,288))}
def job(a):
    n,th=a;P=PS[n];A1,B1=lvl(P,th),lvl(P,th-.05);r={}
    for k,v in V.items():
        o=np.zeros((N,2));p=dict(K=3,gaps=g(.02,.02),dts=g(0,0),cap=8,sz=e3);p.update(v);c=ac2(A['o'],A['h'],A['l'],A1,B1,a0,len(t),p['K'],p['gaps'],p['dts'],p['cap'],.02,o,288,p['sz']);r[k]=np.array(st(o)+[o[-1,0],o[-1,0]-o[K0,0],o[-1,0]-o[-183,0],c])
    return r
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: R=list(ex.map(job,[(n,th) for n in PS for th in(.78,.79,.80,.81,.82,.83,.84)]))
    b=np.array([r['actuel 2/2'] for r in R])
    for k in V:
        z=np.array([r[k] for r in R]);m=z.mean(0);print(f'{k:24s} total {m[10]:+6.0f} (mieux {100*(z[:,10]>b[:,10]).mean():3.0f}%) 2024+ {m[11]:+6.0f} (mieux {100*(z[:,11]>b[:,11]).mean():3.0f}%) | 2020+ perd {m[1]:2.0f}% p5 {m[2]:+5.0f} creux {m[3]:4.0f} | 2024+ perd {m[5]:2.0f}% p5 {m[6]:+5.0f} | pire total {z[:,10].min():+.0f} | 6 mois {m[12]:+.0f} | bloqué {m[8]:.0f}/{m[9]:.0f}% {m[13]:.0f} v')
