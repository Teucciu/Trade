# un ordre armé sur chaque crypto (ordre à déclenchement, l'argent n'est pas bloqué) contre un seul ordre ; le premier touché prend tout ; avec ou sans alertes ; aussi : armer la 2e seulement si elle est à moins de x % plus loin
import d1;from d1 import *
@nb.njit
def s2o(O,H,L,C,Z,ok,lk,day,two,gap,inz,pm,seed):
    cur=-1;last=0
    np.random.seed(seed);n=O.shape[1];tot=0.;q=-1;f=0.;kl=0;v=0;no=-1;xt=-1;lv=np.array([7,9]);P=np.full(2,np.nan);mv=0
    for k in range(n):
        if q>=0 and k>kl:
            t=f*1.02/F2
            if H[q,k]>=t:
                tot+=max(t,O[q,k])/f*F2-1;v+=1;q=-1;P[:]=np.nan
                cur=-1
                if day[k]:xt=k+np.random.randint(1,12)
        if q<0:
            if lk[k] or k==xt:
                kept=np.zeros(2,np.bool_)
                for s in range(2):
                    a=lv[s];z=Z[s,a,k];keep=False
                    if not(ok[s,k] and z==z):
                        lo=Z[s,a-4,k];hi=Z[s,a+4,k]
                        P[s]=np.nan;continue
                    if P[s]==P[s]:lo=Z[s,a-4,k];hi=Z[s,a+4,k];keep=lo==lo and P[s]<=lo and (hi!=hi or P[s]>=hi) and O[s,k]>z
                    kept[s]=keep
                    if not keep:P[s]=z;mv+=1
                x0=1-P[0]/O[0,k] if P[0]==P[0] else 9.;x1=1-P[1]/O[1,k] if P[1]==P[1] else 9.
                if two==0:
                    if x0<=x1:P[1]=np.nan
                    else:P[0]=np.nan
                elif two==2:   # rester sur la crypto de l'ordre déjà posé tant qu'il est bon, sauf si l'autre est plus proche de plus de gap
                    kp=cur>=0 and kept[cur]
                    if kp:
                        o_=1-cur;xc=x0 if cur==0 else x1;xo=x1 if cur==0 else x0
                        if xc-xo>gap:kp=False
                    if kp:w=cur
                    elif cur<0 and inz>=2:
                        c0=0 if inz>=4 else last;w=c0 if (x0 if c0==0 else x1)<9 else 1-c0
                    elif gap<9. or cur<0:w=0 if x0<=x1 else 1
                    else:   # fidélité : même quand l'ordre est à refaire, rester sur la même crypto sauf si l'autre est nettement plus proche
                        o_=1-cur;xc=x0 if cur==0 else x1;xo=x1 if cur==0 else x0;w=o_ if xc-xo>gap-9. else cur
                    if inz%2==1 and kp and cur>=0 and (x1 if cur==0 else x0)<=0:w=1-cur   # l'autre crypto est dans sa zone maintenant
                    P[1-w]=np.nan;cur=w if P[w]==P[w] else -1
                elif abs(x0-x1)>gap:
                    if x0<x1:P[1]=np.nan
                    else:P[0]=np.nan
            if k>no:
                b=-1;bd=9e9
                for s in range(2):
                    if P[s]==P[s] and L[s,k]<=P[s]:
                        d=(O[s,k]-P[s])/(O[s,k]-L[s,k]+1e-9)
                        if d<bd:bd=d;b=s
                if b>=0:
                    if np.random.random()<pm:no=k+576;P[b]=np.nan;cur=-1
                    else:q=b;f=min(P[b],O[b,k]);kl=k;last=b
    return tot+(C[q,-1]/f*F2-1 if q>=0 else 0.),v,mv
def job(a):
    md,hs,al,two,gap,inz=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1
    if 'q' not in G:G['q']=np.stack([np.searchsorted(lines(v/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') for c,v in((0,2),(1,3))]);G['q0']=G['q']*0
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q' if al else 'q0'],s,.1,12,0.)[0];Q=G[md]*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s2o(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],Q[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],two,gap,inz,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
BA=[(8,20),(8,),(8,13,20),(7,19),(9,21),(12,23),(20,),tuple(range(7,24))]
NV=[('v63 : la plus proche (0,5 pt)',9.005,1),('v62 : règle d avant',10.,1),('v63, mais au 1er ordre on prend la crypto affichée',9.005,3),('v63, mais au 1er ordre toujours BTC',9.005,5),('v62, au 1er ordre la crypto affichée',10.,3),('v62, au 1er ordre toujours BTC',10.,5)]
if __name__=='__main__':
    VA=[(al,2,g_,z) for al in(1,0) for _,g_,z in NV];CF=[(b,)+v for v in VA for b in BA]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=16))).reshape(6,len(VA),len(BA),len(RN),len(WS),3)
    g=100*X[...,0].mean(3)/12
    for al in(0,6):
        b=g[:,al];print('avec alertes' if al==0 else 'sans alerte')
        for i in range(6):
            v=g[:,al+i];d=v-b;print('  '+NV[i][0].ljust(72)+f'{v.mean():+.2f} | contre la v63 {d.mean():+.2f} | par modèle',' '.join(f'{z:+.2f}' for z in d.mean((1,2))),f'| 20-22 {d[...,WY<2023].mean():+.2f} 23-25 {d[...,WY>=2023].mean():+.2f} | par an',' '.join(f'{d[...,WY==y].mean():+.2f}' for y in range(2020,2026)),f'| départs mieux {100*(d.mean((0,1))>.01).mean():.0f} % moins {100*(d.mean((0,1))<-.01).mean():.0f} % | 7 pires {np.sort(v.mean(1),1)[:,:7].mean():+.2f}')
            if i in(0,3):print('       par rythme',' '.join(f'{str(b_) if len(b_)<5 else "chaque heure"} {z:+.2f}' for b_,z in zip(BA,d.mean((0,2)))))
