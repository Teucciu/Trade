# prix juste sous un plafond testé au moins 2 fois : acheter tout de suite, à la cassure, au retour après cassure, ou attendre la zone à 80 % ; BTC et ETH, 5 min, 2018/20-2026
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r26');from c1 import *;from t3 import deepzone
G2=1.02/F2
@nb.njit
def win(H,k,f,n):   # barres jusqu'à +2 % net ; -1 si pas dans n
    for j in range(k+1,min(len(H),k+n)):
        if H[j]>=f*G2:return j-k
    return -1
def tests(h,i,R,tol):   # sommets distincts (24 h d'écart) à moins de tol sous R, sur 14 jours
    w=h[i-336:i];ix=np.flatnonzero(w>=R*(1-tol));n=0;last=-99
    for a in ix:
        if a-last>24:n+=1
        last=a
    return n
def lines(tag,rows):
    A_=np.array(rows,float)
    return A_
ALL={}
for s in('BTC','ETH'):
    T,O,H,L,C=m5u(s);t,o,x,Cc=load(s);Hh=h1(s);th=Hh['t'];hh=Hh['h'];cz=pd.Series(o*(1-deepzone(Cc,80.)/100),index=t);p0=pd.Series(Cc[:,0],index=t);ev=[];nxt=0;base=[]
    for i in range(760,len(th)-24*31):
        if th[i]<T[0]+86400 or th[i]>T[-1]-31*86400:continue
        k=np.searchsorted(T,th[i]);p=O[k];R=hh[i-336:i].max();r=p/R-1
        if i%7==0:base.append((th[i],win(H,k,p,288*31),p0.get(th[i],np.nan)))
        if i<nxt or not(-.025<=r<=-.003) or hh[i-6:i].max()>=R:continue
        n=tests(hh,i,R,.012)
        if n<2:continue
        nxt=i+24;dd=p/hh[i-720:i].max()-1
        up=np.flatnonzero(H[k:k+864]>=R*1.003);dn=np.flatnonzero(L[k:k+864]<=p*(1-(R*1.003/p-1)));b=k+up[0] if len(up) else -1;fb=max(R*1.003,O[b]) if b>=0 else np.nan
        wb=win(H,b,fb,288*31) if b>=0 else -2;rt=-2;frt=np.nan
        if b>=0:
            q=np.flatnonzero(L[b+1:b+864]<=R*.998)
            if len(q):kr=b+1+q[0];frt=min(R*.998,O[kr]);rt=win(H,kr,frt,288*31)
        fake=b>=0 and (L[b+1:b+289].min()<=R*.98)
        ev.append((th[i],n,dd,r,win(H,k,p,288*31),b>=0,wb,rt,fake,(up[0] if len(up) else 9e9)<(dn[0] if len(dn) else 9e9),p0.get(th[i],np.nan)))
    ALL[s]=(np.array(ev,float),np.array(base,float))
def se_(z,t):return 200*se(z,t)
E_=np.vstack([ALL[s][0] for s in ALL]);B_=np.vstack([ALL[s][1] for s in ALL]);cut=1704067200
def show_(nm,m):
    e=E_[m];w=lambda c,n:100*np.mean((e[e[:,c]!=-2,c]>=0)&(e[e[:,c]!=-2,c]<=n));bl=lambda c:100*np.mean(e[e[:,c]!=-2,c]==-1)
    print(f'{nm:44s} n {len(e):3d} | casse le plafond en 3 j {100*e[:,5].mean():3.0f} %, avant une baisse égale {100*e[:,9].mean():3.0f} % | acheter tout de suite : +2 % en 3 j {w(4,864):3.0f} %, >30 j {bl(4):3.0f} % | à la cassure : {w(6,864):3.0f} %, >30 j {bl(6):3.0f} % | faux départ (-2 % sous le plafond en 24 h) {100*e[e[:,5]>0,8].mean():3.0f} % | au retour sur le plafond : {w(7,864):3.0f} % (n {int((e[:,7]!=-2).sum())}), >30 j {bl(7):3.0f} %')
print('témoin, n importe quand : +2 % en 3 j',' / '.join(f'{100*((b[:,1]>=0)&(b[:,1]<=864)).mean():.0f} % (>30 j {100*(b[:,1]<0).mean():.0f} %)' for b in(B_[B_[:,0]<cut],B_[B_[:,0]>=cut])),'(avant / depuis 2024)')
show_('tous',E_[:,0]>0);show_('avant 2024',E_[:,0]<cut);show_('depuis 2024',E_[:,0]>=cut);show_('marché en baisse (-15 % sous le haut 30 j)',E_[:,2]<-.15);show_('   dont depuis 2024',(E_[:,2]<-.15)&(E_[:,0]>=cut));show_('3 tests ou plus',E_[:,1]>=3);show_('BTC seul',np.arange(len(E_))<len(ALL['BTC'][0]))
m=np.isfinite(E_[:,10])&(E_[:,10]>=55)&(E_[:,10]<67);show_('chance de l app entre 55 et 67 %',m)
