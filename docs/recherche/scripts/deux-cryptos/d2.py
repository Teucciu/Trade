# au lieu de refuser : chance exigée un peu plus basse là où les ordres rapportent le plus, plus haute là où ils ne rapportent rien ; seuils de la mesure appris sur 2020-22 ; témoins décalés
import d1;from d1 import *
def job(a):
    md,hs,f,q,lo_,hi_,shf=a;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if md not in G:G[md]=G['ZX'] if md=='actuel' else r8.zx(md)
    if 'loc' not in G:G['loc']=pd.to_datetime(T5,unit='s',utc=True).tz_convert('Europe/Paris').hour.values
    loc=G['loc'];day=(loc>=7)&(loc<24);m=np.zeros(24,np.bool_);m[list(hs)]=1
    if 'q' not in G:G['q']=np.stack([np.searchsorted(lines(v/100,.5*np.nanmin(C[c]),2*np.nanmax(C[c])),C[c],'right') for c,v in((0,2),(1,3))])
    ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));ZZ=G[md]
    if lo_ or hi_:
        if G.get('fm')!=md:G['f']=feats(md);G['fm']=md
        x=G['f'][f];tr=ok&np.isfinite(x)&(T5<1672531200);s=np.zeros(ok.shape,np.int64)
        for c in(0,1):a_,b_=np.quantile(x[c][tr[c]],[q,1-q]);s[c]=np.where(x[c]<a_,lo_,np.where(x[c]>b_,hi_,0))
        if shf:s=np.roll(s,shf*288,1)
        ix=np.clip(np.arange(19)[None,:,None]+s[:,None],0,18);ZZ=np.take_along_axis(ZZ,ix,1)
    R=[]
    for o,p,s in RN:
        lk=lk9(loc,m,C,G['q'],s,.1,12,0.)[0];Q=ZZ*np.float32(1+o/100);r=[]
        for w in WS:i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);r.append(s11(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],Q[:,:,i:j],ok[:,i:j],lk[i:j],day[i:j],O[:,i:j],4,4,0,p,s*1000+w.month+w.year))
        R.append(r)
    return np.array(R)
nm=lambda v:'règle' if not(v[2] or v[3]) else f'{FE[v[0]]} {100*v[1]:.0f} % : bas {v[2]:+d} hauts {v[3]:+d}'+(f' (décalé {v[4]} j)' if v[4] else '')
if __name__=='__main__':
    d1.job=job;VA=[(0,0,0,0,0)]+[(f,.35,a,b,0) for f in(0,1,2,3,7,8,11) for a,b in((0,-1),(0,-2),(0,-3),(2,0),(2,-2),(-2,2))]
    go(VA,nm)
