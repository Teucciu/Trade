# carte BTC x ETH avec les zones EXACTES de l'app, au point près, 3 rythmes, 12 tirages chacun ; en % du capital par mois, valeur du compte
from m4 import *
import glob
def ini5():
    global ZX,LK;init();T5,O,H,L,C,Z,hr,ag,bu=n1.D;d=pd.to_datetime(T5,unit='s');n1.mo=((d.year-d.year[0])*12+d.month-d.month[0]).values.astype(np.int64);o=[]
    for s in('BTC','ETH'):
        a=np.concatenate([np.fromfile(f).reshape(-1,20) for f in sorted(glob.glob(f'./ze-{s}-*.bin'))]);i=np.clip(np.searchsorted(a[:,0],T5,'right')-1,0,len(a)-1);o.append(np.where(T5[:,None]-a[i,:1]<3600,a[i,1:],np.nan).T.astype(np.float32))
    ZX=np.stack(o)   # (2, 19, n)
def j5(c):
    sc,tb,te,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;pk=lambda a:np.stack([ZX[0,min(18,tb-74+a)],ZX[1,min(18,te-74+a)]]);hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1
    r=s4(O,H,L,C,pk(0),pk(-4),pk(4),ag|bu,looks(T5,hr,hs,sd,.15),n1.mo,n1.mo[-1]+1);return r[0],r[2],r[3]
if __name__=='__main__':
    n1.TH[:]=[84.];SC=['8h 12h 16h 20h 24h','8h 23h','chaque heure'];TB=range(78,88);TE=range(82,88);J=[(s,a,b,d) for s in SC for a in TB for b in TE for d in range(12)]
    with ProcessPoolExecutor(3,initializer=ini5) as e:R=list(e.map(j5,J,chunksize=12))
    V=np.array([r[0] for r in R]).reshape(3,len(TB),len(TE),12,-1).mean(3);np.save('m5.npy',V);nd=V.shape[-1];y=pd.date_range('2020-07-01',periods=nd).year.values;P=np.diff(V,axis=-1,prepend=0)
    for lab,m in(('tout',y>0),('2020-22',y<2023),('2023-26',y>=2023)):
        X=100*P[...,m].mean(-1)*30.4;print(f'\n{lab} : % par mois, moyenne des 3 rythmes (lignes BTC, colonnes ETH {list(TE)})')
        for i,a in enumerate(TB):print(a,' '.join(f'{v:5.2f}' for v in X.mean(0)[i]),'  | 5 regards :',' '.join(f'{v:5.2f}' for v in X[0][i]))
