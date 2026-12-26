# la zone se juge sur ses résultats récents déjà connus : seuil relevé (ou baissé) quand les dernières zones touchées ont raté
import sys;sys.path[:0]=['../r35','../r37']
from g0 import *;import r8,warnings;warnings.filterwarnings('ignore')
MD=['actuel','app','s2','s3','s4','multi'];RN=[(0.,.3,0),(-.5,0.,1),(1.,.3,2)]
@nb.njit
def past(H,L,Z,w):   # à chaque bougie : part des réussites parmi les zones touchées dont le sort est connu, sur w bougies ; nombre
    n=len(H);res=np.zeros(n,np.int8);know=np.full(n,-1,np.int64);last=-999
    ev_t=np.zeros(n//12+2,np.int64);ev_r=np.zeros(n//12+2);m=0
    k=0
    while k<n-1:
        z=Z[k]
        if z==z and k>last:
            j=-1
            for a in range(k,min(k+72,n)):
                if L[a]<=z:j=a;break
            if j>=0:
                ok=0;e=min(j+864,n-1)
                for a in range(j+1,min(j+865,n)):
                    if H[a]>=z*1.02/F2:ok=1;e=a;break
                ev_t[m]=e;ev_r[m]=ok;m+=1;last=j+72   # un épisode toutes les 6 h au plus
        k+=12
    o=np.argsort(ev_t[:m]);t=ev_t[:m][o];r=ev_r[:m][o];R=np.full(n,np.nan);N=np.zeros(n);a=0;b=0;s=0.
    for k in range(n):
        while b<m and t[b]<k:s+=r[b];b+=1
        while a<b and t[a]<k-w:s-=r[a];a+=1
        N[k]=b-a
        if b>a:R[k]=s/(b-a)
    return R,N
def job(a):
    md,kind,days,lim,up=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    K0=G['ZX'];ZX=G[md];ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));Y=ZX
    if days:
        key=(md,days)
        if key not in G:
            q=[past(H[c],L[c],ZX[c,[3,3][c]],days*288) for c in(0,1)]   # jugé sur les zones à 77 % : plus nombreuses
            R=np.stack([x[0] for x in q]);N=np.stack([x[1] for x in q]);al=np.nansum(R*N,0)/np.maximum(N.sum(0),1);G[key]=(R,N,np.where(N.sum(0)>=3,al,np.nan))
        R,N,al=G[key];V=np.where(N>=3,R,np.nan) if kind.endswith('chacun') else np.stack([al,al])
        hit=(V<lim) if kind.startswith('raté') else (V>=lim);Y=ZX.copy()
        for c in(0,1):
            for l in range(19):Y[c,l]=np.where(hit[c],ZX[c,max(0,min(18,l+up))] if up<9 else np.nan,ZX[c,l])
    G['ZX']=Y;r=run(ok,runs=RN);G['ZX']=K0;return r
if __name__=='__main__':
    CF=[('règle',0,0,0)]+[(k,d,l,u) for k in('raté chacun','raté ensemble') for d in(14,30,60,120) for l in(.5,.65,.8) for u in(2,4,99)]+[('réussi '+k,d,l,u) for k in('chacun','ensemble') for d in(14,30,60) for l in(.8,.95) for u in(-3,-2)]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=12))).reshape(6,len(CF),3,len(WS),4)
    np.save('a3.npy',X);g=100*X[...,0].mean(2)/12;d=g-g[:,:1];print('règle',np.round(g[:,0].mean(1),2))
    for i in np.argsort(-d.mean((0,2)))[:14].tolist()+np.argsort(d.mean((0,2)))[:4].tolist():
        c=CF[i];print(f'{c[0]:16s} {c[1]:3d} j, limite {100*c[2]:.0f} %, seuil {c[3]:+d} : {d[:,i].mean():+.2f} | '+' '.join(f'{x:+.2f}' for x in d[:,i].mean(1))+f' | 20-22 {d[:,i][:,WY<2023].mean():+.2f} 23-25 {d[:,i][:,WY>=2023].mean():+.2f} | mieux {100*(d[:,i]>.01).mean():.0f} moins {100*(d[:,i]<-.01).mean():.0f} | 7 pires {np.mean([np.sort(x)[:7].mean() for x in g[:,i]])-np.mean([np.sort(x)[:7].mean() for x in g[:,0]]):+.2f}')
    a=d[:,1:,WY<2023].mean((0,2));b=d[:,1:,WY>=2023].mean((0,2));print('corrélation des réglages 20-22 / 23-25 %.2f'%np.corrcoef(a,b)[0,1],'| choisi sur 20-22 → 23-25 %+.2f'%b[a.argmax()],'| choisi sur 23-25 → 20-22 %+.2f'%a[b.argmax()])
