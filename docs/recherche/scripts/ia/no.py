# ordre du dernier regard (il reste posé toute la nuit) : autre seuil que le jour ? et zone lissée dans le temps ; zones exactes de l'app
import sys;sys.path.insert(0,'../objectif');from m5 import *;import m5 as MM
S='8h 12h 16h 20h 24h'
def lag(a,h,f):   # zone la plus basse / haute / moyenne des h dernières heures (12 barres par heure)
    s=pd.DataFrame(a.T).rolling(h*12,min_periods=1);return getattr(s,f)().values.T.astype(np.float32)
def jn(c):
    kind,x,y_,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,np.bool_);hs[n1.SCH[S]]=1;ZX=MM.ZX
    if kind=='nuit':
        n=(hr==0)|(hr<8);pk=lambda a:np.where(n[None],ZX[:,min(18,x-74+a)],ZX[:,min(18,y_-74+a)])
    else:pk=lambda a:lag(ZX[:,min(18,x-74+a)],y_,kind)
    r=s4(O,H,L,C,pk(0),pk(-4),pk(4),ag|bu,looks(T5,hr,hs,sd,.15),n1.mo,n1.mo[-1]+1);return r[0],r[2],r[3]
if __name__=='__main__':
    n1.TH[:]=[84.];ND=int(sys.argv[2]);CF=[('nuit',a,b) for a in(80,82,84,86,88) for b in(80,82,84,86)] if sys.argv[1]=='n' else [(k,x,h) for k in('min','max','mean') for x in(82,84) for h in(3,6,12,24)]+[('min',84,1)]
    with ProcessPoolExecutor(int(sys.argv[3]),initializer=ini5) as e:R=list(e.map(jn,[c+(d,) for c in CF for d in range(ND)],chunksize=ND))
    V=np.array([r[0] for r in R]).reshape(len(CF),ND,-1);nd=V.shape[-1];y=pd.date_range('2020-07-01',periods=nd).year.values;P=np.diff(V,axis=-1,prepend=0);print('gain par mois en % de la mise : tout | 2020-22 | 2023-26 | écart entre tirages')
    for c,p in zip(CF,P):print(c,' | '.join(f'{100*30.4*p[:,m].mean():+.2f}' for m in(y>0,y<2023,y>=2023)),f'| ±{2*100*30.4*p.mean(1).std()/ND**.5:.2f}',flush=True)
