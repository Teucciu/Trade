# « réveil » dans le compte ALL IN : achat au marché quand le signal est là au regard ; plusieurs sorties
import eq1;from eq1 import *
import d5
QS={}
def initR():
    p1.initz();T5=n1.D[0];os.chdir('.');n1.E={}
    fs=[]
    for s in('BTC','ETH'):d=d5.load(s);fs.append((d.index.values+3600,d5.feats(d)))
    def sg(q,e,v):
        o=[]
        for tt,f in fs:m=d5.sig(f,q,e,v);j=np.searchsorted(tt,T5,'right')-1;o.append(np.where(T5-tt[j]<3600,m[j],False))
        return np.array(o).astype(float)
    n1.E['base']=sg(.4,.8,0.)
    for q in(.3,.5):n1.E[f'q{q}']=sg(q,.8,0.)
    for e in(.6,1.):n1.E[f'e{e}']=sg(.4,e,0.)
    for v in(-.1,.1):n1.E[f'v{v}']=sg(.4,.8,v)
CF.clear();CF['app seule']={}
for tp,sl,h in((.02,0,0),(.03,0,0),(.04,0,0),(.02,.02,0),(.04,.03,0),(.06,.04,0),(.1,.05,0),(9,0,72*12),(9,.04,72*12),(9,.05,120*12),(9,.04,168*12)):
    nm=f"{'+'+format(100*tp,'.0f') if tp<9 else 'sortie '+str(h//12)+' h'}{'/−'+format(100*sl,'.0f') if sl else ' sans perte' if tp<9 else ''}"
    CF['réveil seul '+nm]=dict(alone=1,on=1,tp=tp,sl=sl,hold=h);CF['app + réveil '+nm]=dict(on=1,tp=tp,sl=sl,hold=h)
def show4(CFn,S,sds):
    J=[(n,s,d) for s in S for n in CFn for d in range(sds)]
    with ProcessPoolExecutor(3,initializer=initR) as e:R=list(e.map(jb,J,chunksize=4))
    i=0
    for s in S:
        print(s)
        for n in CFn:
            X=R[i:i+sds];i+=sds;v=np.mean([x[1] for x in X],0);nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);w=np.array([[x[1][j+182]-x[1][j] for j in range(0,nd-182,7)] for x in X]).ravel();q=np.mean([x[2] for x in X],0);dd=np.mean([(x[1]-np.maximum.accumulate(np.maximum(x[1],0))).min() for x in X])
            print(f"  {n:36s} {p.sum()/6.47:+6.0f}/an | "+' '.join(f'{p[y==k].sum():+6.0f}' for k in ys)+f' | 6 mois perdants {100*(w<0).mean():2.0f} %, 5 % pires {np.quantile(w,.05):+6.0f}, creux {dd:+6.0f} | ventes {q[0]/6.47:.0f}, réveil {q[1]/6.47:.0f} ({100*q[3]/max(q[1],1):.0f} % gagnants, {100*q[2]/max(q[1],1):+.2f} %), placé {100*q[4]:.0f} %',flush=True)
if __name__=='__main__':show4(CF,['chaque heure','8h 12h 16h 20h 24h'],3)
