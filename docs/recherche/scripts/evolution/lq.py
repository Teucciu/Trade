# carte des liquidations estimée : positions ouvertes (futures Binance, 5 min) × leviers 5 à 100 ; les niveaux traversés sont effacés
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r25');from ev import *
LV=np.array([5.,10.,20.,25.,50.,100.]);WL=np.array([.12,.24,.22,.2,.14,.08])
@nb.njit
def carte(P,Hh,Ll,OI,at,N,B0,dl,LV,WL,dec):   # grille en log : N cases de pas dl
    lo=np.zeros(N);sh=np.zeros(N);out=np.zeros((len(at),2,400));px=np.zeros(len(at));j=0;fl=np.zeros((len(at),2));cl=0.;cs=0.
    for k in range(1,len(P)):
        while j<len(at) and at[j]<=k:   # état connu AVANT la bougie k
            c=int((np.log(P[k-1])-B0)/dl);px[j]=P[k-1];s=OI[k-1]
            for u in range(400):
                if c-u>=0:out[j,0,u]=lo[c-u]/s
                if c+u<N:out[j,1,u]=sh[c+u]/s
            fl[j,0]=cl/s;fl[j,1]=cs/s;j+=1
        d=OI[k]-OI[k-1];f=dec*(min(1.,OI[k]/OI[k-1]) if OI[k-1]>0 else 1.)
        if k%12==0 or d<0:
            g=f if k%12==0 else f/dec
            for u in range(N):lo[u]*=g;sh[u]*=g
        cl*=.9965;cs*=.9965
        if d>0:
            m=(Hh[k]+Ll[k]+P[k])/3
            for a in range(len(LV)):
                b=int((np.log(m*(1-1/LV[a]+.004))-B0)/dl);e=int((np.log(m*(1+1/LV[a]-.004))-B0)/dl)
                if 0<=b<N:lo[b]+=d*WL[a]
                if 0<=e<N:sh[e]+=d*WL[a]
        b=int((np.log(Ll[k])-B0)/dl)
        for u in range(max(0,b),min(N,b+260)):cl+=lo[u];lo[u]=0
        e=int((np.log(Hh[k])-B0)/dl)
        for u in range(max(0,e-260),min(N,e+1)):cs+=sh[u];sh[u]=0
    return out,px,fl
if __name__=='__main__':
    dl=.002;X=np.full((len(t),30),np.nan)
    for s,m in(('BTC',~eth),('ETH',eth)):
        M=pd.read_pickle(f'../r15/data/{s}USDTmet.pkl');tm=pd.to_datetime(M['create_time']).values.astype('datetime64[s]').astype(np.int64);q=pd.Series(M['sum_open_interest'].astype(float).values,index=tm);q=q[~q.index.duplicated()].sort_index();q=q[q>0]
        T,O,Hh,Ll,C=m5(s);_,i=np.unique(T,return_index=True);T,Hh,Ll,C=T[i],Hh[i],Ll[i],C[i];oi=q.reindex(T.astype(np.int64),method='ffill',tolerance=7200).values;a=np.flatnonzero(np.isfinite(oi))[0];T,Hh,Ll,C,oi=T[a:],Hh[a:],Ll[a:],C[a:],pd.Series(oi[a:]).ffill().values
        u,inv=np.unique(t[m],return_inverse=True);at=np.searchsorted(T,u);B0=np.log(Ll.min())-.3;N=int((np.log(Hh.max())+.3-B0)/dl);ca,px,fl=carte(C,Hh,Ll,oi,at,N,B0,dl,LV,WL,.5**(1/(24*10)))
        good=(u>=T[0]+30*86400)&(u<=T[-1]);S=np.cumsum(ca,2);o=C[np.minimum(at-1,len(C)-1)];d0=D[m]/100;r=inv;cz=np.clip((-np.log(1-d0)/dl).astype(int),0,200);n=np.arange(len(r));F=[]
        cu=lambda side,k:S[r,side,np.clip(k,0,399)]
        F.append(cu(0,cz))   # effacé d'ici le prix d'achat
        for w in(5,10,20,40,80,150):F.append(cu(0,cz+w)-cu(0,cz))   # positions acheteuses éjectées juste sous l'achat (1 à 30 %)
        for w in(5,10,20,40,80,150):F.append(cu(1,np.full(len(r),w)));
        F+=[F[2]/(F[3]+1e-6),F[1]/(F[4]+1e-6),F[3]/(F[9]+1e-6),np.log((F[4]+1e-3)/(F[10]+1e-3)),fl[r,0],fl[r,1],fl[r,0]-fl[r,1]]
        bas=ca[:,0,:150];hau=ca[:,1,:150];F+=[bas.argmax(1)[r]*dl*100-d0*100,hau.argmax(1)[r]*dl*100,bas.max(1)[r],hau.max(1)[r]]
        z=np.array(F).T;z[~good[r]]=np.nan;X[np.flatnonzero(m)[:,None],np.arange(z.shape[1])]=z
    X=X[:,:z.shape[1]];print('mesures',X.shape,'remplies',np.isfinite(X[:,0]).mean().round(3));GR2['carte des liquidations']=X;GR2['  dessous et dessus seulement']=X[:,:13]
    # témoin : la même carte prise 45 jours plus tôt
    o=np.full(len(t),-1)
    for m in(~eth,eth):
        w=np.flatnonzero(m);key=t[m]*10+D[m];srt=np.argsort(key,kind='stable');kk=key[srt];i=np.searchsorted(kk,(t[m]-45*86400)*10+D[m]);i=np.minimum(i,len(kk)-1);o[m]=w[srt[i]]
    GR2['témoin : carte d il y a 45 j']=X[o];np.save('../r27/lq.npy',X.astype(np.float32));R=run(list(GR2),4);report(R);np.savez('../r27/lqR.npz',**{str(i):v for i,v in enumerate(R.values())});print('fin')
