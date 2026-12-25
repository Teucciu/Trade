# un seuil par crypto, mesuré avec un départ chaque mois et des achats ratés au hasard
from ha import *;import ha
def jb(c):
    sc,a,b,pm,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=MM.ZX;cl=lambda v:max(0,min(18,v));pk=lambda x:np.stack([ZX[0,cl(a-74+x)],ZX[1,cl(b-74+x)]]);z0,z1,z2=pk(0),pk(-4),pk(4);ok=(ag|bu).copy();hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1;lk=looks(T5,hr,hs,sd,.15);o=[]
    if b>95:ok[1]=False
    for w in WW:
        i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);g,v,x,D_=s5(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],z0[:,i:j],z1[:,i:j],z2[:,i:j],ok[:,i:j],lk[i:j],pm,sd*1000+w.month+w.year);o.append((g,v,x,sum(1 for q,_,_ in D_ if q==0),max([e-a_ for _,a_,e in D_]+[0])/288))
    return np.array(o)
WW=pd.date_range('2020-07-01','2025-12-01',freq='MS').append(pd.DatetimeIndex(['2025-12-21']))
if __name__=='__main__':
    n1.TH[:]=[84.];ND=int(sys.argv[1]);TB=range(76,87);TE=(83,84,85,86,87);w3=np.array([w.year for w in WW])
    CF=[(s,a,b,p) for s in SC for p in(0.,.3) for a in TB for b in TE]
    with ProcessPoolExecutor(4,initializer=ini6) as e:R=np.array(list(e.map(jb,[c+(d,) for c in CF for d in range(ND)],chunksize=8)))
    X=R.reshape(2,2,len(TB),len(TE),ND,len(WW),5);np.save('bt.npy',X);g=100*X[...,0]/12
    for lab,m in(('tous les départs',w3>0),('2020-22',w3<2023),('2023-25',w3>=2023),('derniers 12 mois (départ 21/12/25)',np.arange(len(WW))==len(WW)-1)):
        print(f'\n{lab} : gain moyen par mois, %, moyenne des 4 cas (5 regards ou chaque heure, 0 ou 30 % ratés) ; colonnes ETH {list(TE)} | puis dixième le plus bas')
        for i,a in enumerate(TB):v=g[:,:,i][...,m];print(f'BTC {a}',' '.join(f'{v[:,:,j].mean():+5.2f}' for j in range(len(TE))),' | ',' '.join(f'{np.quantile(v[:,:,j],.1):+5.2f}' for j in range(len(TE))),' | ventes/an, dont BTC (ETH 84) ',f'{X[:,:,i,1][...,m,1].mean():.0f}, {X[:,:,i,1][...,m,3].mean():.0f}',f'| plus longue attente moyenne {X[:,:,i,1][...,m,4].mean():.0f} j')
