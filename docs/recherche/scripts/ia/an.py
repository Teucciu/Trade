# gains du compte ALL IN par année et par seuil, zones exactes, 5 regards par jour et chaque heure ; ordre gardé à ±4 points
import sys;sys.path.insert(0,'../objectif');from m5 import *;import m5 as MM
SC=['8h 12h 16h 20h 24h','chaque heure']
def ja(c):
    sc,th,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=MM.ZX;pk=lambda a:ZX[:,max(0,min(18,th-74+a))];hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1
    r=s4(O,H,L,C,pk(0),pk(-4),pk(4),ag|bu,looks(T5,hr,hs,sd,.15),n1.mo,n1.mo[-1]+1);return r[0],r[2],r[3],np.array([(q,a,b) for q,a,b in r[4]])
if __name__=='__main__':
    n1.TH[:]=[84.];ND=int(sys.argv[1]);TT=range(78,88);CF=[(s,x) for s in SC for x in TT]
    with ProcessPoolExecutor(4,initializer=ini5) as e:R=list(e.map(ja,[c+(d,) for c in CF for d in range(ND)],chunksize=4))
    V=np.array([r[0] for r in R]).reshape(len(CF),ND,-1);d=pd.date_range('2020-07-01',periods=V.shape[-1]);y=d.year.values;P=np.diff(V,axis=-1,prepend=0);np.savez('an.npz',V=V)
    print('gain en % de la mise par année (valeur du compte) ; ventes par an')
    for i,c in enumerate(CF):
        n=[];
        for r in R[ND*i:ND*i+ND]:x=r[3];yy=2020+(x[:,1]/288+181)/365.25 if len(x) else np.array([]);n.append(np.bincount(yy.astype(int)-2020,minlength=7)[:7])
        print(f'{c[0]:20s} {c[1]} %',' '.join(f'{a}:{100*P[i][:,y==a].sum(1).mean():+5.0f}' for a in range(2020,2027)),f'| par mois {100*30.4*P[i].mean():+.2f} | achats',' '.join(f'{v:4.1f}' for v in np.mean(n,0)),f'| 2026 juil+ {100*P[i][:,d>="2026-07-01"].sum(1).mean():+.0f}',flush=True)
