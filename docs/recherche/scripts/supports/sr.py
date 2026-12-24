# supports et résistances vus d'un prix d'achat donné, avec les seules bougies 1 h terminées avant le calcul
import numpy as np,numba as nb
NM=[f'{n}{N}' for N in(168,720,2160,8760) for n in('vol','volhaut','volbas','visites','tenus','creux_n','sommet_n','creux_dist','sommet_haut','retour','n_haut')]
@nb.njit
def piv(x,w,sg):   # extrême sur w bougies de chaque côté
    n=len(x);r=np.zeros(n,nb.boolean)
    for i in range(w,n-w):
        ok=True
        for j in range(i-w,i+w+1):
            if (x[j]-x[i])*sg>0:ok=False;break
        r[i]=ok
    return r
@nb.njit(parallel=False)
def feats(h,l,c,v,PL,PH,w,ih,lev,b):
    WN=(168,720,2160,8760);R=np.full((len(ih),44),np.nan)
    for q in range(len(ih)):
        i=ih[q];L=lev[q]
        if not L==L or i<8760:continue
        lo,hi,T,U=L*(1-b),L*(1+b),L*1.022,L*(1-.022);wi=0
        va=vt=vh=vb=0.;vis=ten=per=0;pl=ph=nh=0;dl=99.;dh=99.;rev=0;k=i-1;st=0
        while k>=i-8760:
            rg=max(h[k]-l[k],c[k]*1e-5);vt+=v[k]
            va+=v[k]*max(0.,min(hi,h[k])-max(lo,l[k]))/rg;vh+=v[k]*max(0.,min(T,h[k])-max(L,l[k]))/rg;vb+=v[k]*max(0.,min(L,h[k])-max(U,l[k]))/rg
            # en remontant le temps : ce qui a suivi la bougie k (1 : +2 % atteint après, 2 : -2 % atteint après)
            if l[k]<=hi and h[k]>=lo:
                if st>0:
                    vis+=1;ten+=st==1;st=0
            if h[k]>=T:st=1
            elif l[k]<=U:st=2
            if k+w<i:
                if PL[k]:
                    d=l[k]/L-1
                    if abs(d)<=b:pl+=1
                    if -.05<d<=b and abs(d)<abs(dl):dl=d
                if PH[k]:
                    d=h[k]/L-1
                    if abs(d)<=b:ph+=1
                    if d>b and d<dh:dh=d
                    if b<d<=.022:nh+=1
            if i-k==WN[wi]:
                r=R[q];z=wi*11;m=vt+1e-12;r[z]=va/m;r[z+1]=vh/m;r[z+2]=vb/m;r[z+3]=vis;r[z+4]=(ten+1.)/(vis+2.);r[z+5]=pl;r[z+6]=ph;r[z+7]=dl*100 if dl<50 else np.nan;r[z+8]=min(dh*100,20);r[z+9]=ten-(vis-ten);r[z+10]=nh;wi+=1
                if wi==4:break
            k-=1
    return R
