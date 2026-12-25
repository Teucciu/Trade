import eq4;from eq4 import *;import eq3,sys
from eq3 import simr
def initS():
    initR();e=n1.E['base'].astype(bool);
    for h in(24,72,168):
        o=np.zeros_like(e);
        for s in(0,1):o[s]=pd.Series(e[s].astype(float)).rolling(h*12,1).max().values>0
        n1.E[f'r{h}']=o.astype(float)
CF.clear();CF['app seule']={}
for tp in(.02,.03,.04):CF[f'réveil marché haussier +{100*tp:.0f} sans perte']=dict(on=1,tp=tp,bull=1)
for h in(24,72,168):
    for lw in(75,78,80,82):CF[f'zone {lw} pendant {h} h après un réveil']=dict(low=lw,lo=1,m=f'r{h}')
eq3.CR.clear();CR=eq3.CR
CR['vente à +2 % toujours']=dict(on=9,tp=.02,fl=0.)
for m in('base','r24','r72'):
    for tp,fl,tr in((.04,.01,0.),(.06,.01,0.),(.1,.01,.02),(.1,.015,.03)):CR[f'courir si {m} vers +{100*tp:.0f} plancher {100*fl:.1f} suiveur {100*tr:.0f}']=dict(m=m,on=1,tp=tp,fl=fl,tr=tr)
if __name__=='__main__':
    for sc,sd in(('chaque heure',2),('8h 12h 16h 20h 24h',5)):
        print(sc)
        with ProcessPoolExecutor(3,initializer=initS) as e:
            A=list(e.map(jb,[(n,sc,d) for n in CF for d in range(sd)],chunksize=3));B=list(e.map(eq3.jr,[(n,sc,d) for n in CR for d in range(sd)],chunksize=3))
        for R,N in((A,CF),(B,CR)):
            for i,n in enumerate(N):
                X=R[i*sd:i*sd+sd];v=np.mean([x[1] for x in X],0);nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);w=np.array([[x[1][j+182]-x[1][j] for j in range(0,nd-182,7)] for x in X]).ravel();q=np.mean([x[2] for x in X],0);print(f"  {n:48s} {p.sum()/6.47:+6.0f}/an | "+' '.join(f'{p[y==k].sum():+6.0f}' for k in ys)+f' | 6 mois perdants {100*(w<0).mean():2.0f} % | ventes {q[0]/6.47:.0f}, spéciales {q[1]/6.47:.1f}')
