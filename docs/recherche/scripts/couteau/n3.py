# contrôles avec les zones exactes de l'app v47 (formules évoluées comprises) : écart apparié et marge, témoins décalés, 5 regards par jour, 1 ordre
import n1,n2;from n2 import *
def init7():
    init();T5=n1.D[0];Z={}
    for j,th in((5,75.),(6,80.),(7,84.)):
        o=[]
        for s in('BTC','ETH'):a=np.fromfile(f'../r29/z1-{s}.bin').reshape(-1,8);i=np.clip(np.searchsorted(a[:,0],T5,'right')-1,0,len(a)-1);o.append(np.where(T5-a[i,0]<3600,a[i,j],np.nan))
        Z[th]=np.array(o)
    n1.Z7=Z
def day(c):
    v,sc,th,filt,shift,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,bool);hs[n1.SCH[sc]]=1;ok=(ag|bu) if filt else np.ones_like(ag);ok=np.roll(ok,shift*2016,1) if shift else ok;return sim(0,len(T5),O,H,L,C,(n1.Z7 if v==47 else Z)[th],ok,looks(T5,hr,hs,sd,.15),0.,0,1,.02,True)[3]*5000
if __name__=='__main__':
    K=[(v,s,t,f,0) for v in(46,47) for s in('8h 12h 16h 20h 24h','8h 23h','chaque heure') for t,f in((80.,0),(80.,1),(84.,0),(84.,1))];sh=[(47,'8h 12h 16h 20h 24h',84.,1,int(x)) for x in np.random.default_rng(8).integers(4,330,30)]
    J=[k+(sd,) for k in K for sd in range(12)]+[k+(sd,) for k in sh for sd in range(4)]
    with ProcessPoolExecutor(3,initializer=init7) as e:R=list(e.map(day,J,chunksize=6))
    M=[np.mean(R[12*i:12*i+12],0) for i in range(len(K))];S=[np.mean(R[12*len(K)+4*i:12*len(K)+4*i+4],0) for i in range(len(sh))];nd=len(M[0]);y=pd.date_range('2020-07-01',periods=nd).year.values;rng=np.random.default_rng(0)
    for i,k in enumerate(K):
        p=np.diff(M[i],prepend=0);b=np.diff(M[i//4*4],prepend=0);d=(p-b)[:nd//91*91].reshape(-1,91).sum(1);bs=np.array([d[rng.integers(0,len(d),len(d))].mean() for _ in range(2000)])*365/91;dd=(M[i]-np.maximum.accumulate(np.maximum(M[i],0))).min();print(f'v{k[0]} {k[1]:20s} {k[2]:.0f} % {"filtre" if k[3] else "      "} {p.sum()/6.45:+6.0f}/an | écart {d.mean()*365/91:+5.0f} (de {np.quantile(bs,.05):+.0f} à {np.quantile(bs,.95):+.0f}, mieux dans {100*(bs>0).mean():.0f} % des tirages) | pire creux {dd:+6.0f} | '+' '.join(f'{p[y==q].sum():+6.0f}' for q in ys))
    t=np.array([s[-1]/6.45 for s in S]);r=M[K.index((47,'8h 12h 16h 20h 24h',84.,1,0))][-1]/6.45;print(f'témoins (filtre décalé) : {np.median(t):+.0f} (de {t.min():+.0f} à {t.max():+.0f}), vrai {r:+.0f}, rang {1+(t>r).sum()} sur {len(t)+1}')
