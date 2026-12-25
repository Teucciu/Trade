# préférence entre BTC et ETH, blocage croisé, surchauffe, bande où l'ordre est gardé
from g0 import *;import g0
def J(c):
    k,a=c[0],c[1:];ok=G['base'].copy();pen=None;kw={}
    T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if 'F' not in G:
        lc=[pd.Series(np.log(C[q])) for q in(0,1)];G['F']={'vol':[ (x.diff().rolling(288*7).std()*np.sqrt(288)).shift(1).values for x in lc]};
        for d in(7,30,90):G['F'][f'r{d}']=[(x.diff(288*d)).shift(1).values for x in lc]
        for d in(30,90):G['F'][f'h{d}']=[C[q]/pd.Series(H[q]).rolling(288*d,min_periods=288).max().shift(1).values-1 for q in(0,1)]
    F=G['F']
    if k=='pen':pen=G['zero']+a[0]/100
    if k=='vol':                                   # distance comptée en agitation du jour, pas en %
        r=F['vol'][1]/F['vol'][0];zb,ze=G['ZX'][0,7],G['ZX'][1,9];pen=np.nan_to_num((1-ze/O[1])*(1/r-1)*a[0])
    if k=='croix':
        x=G['age'][120][0]>=360;y=x|(G['MA'][200][0]>1)
        if a[0]=='ETH si BTC calme':ok[1]&=y
        if a[0]=='ETH si BTC calme, sans exception':ok[1]&=x
        if a[0]=='BTC si ETH calme':ok[0]&=G['base'][1]
        if a[0]=='les deux':ok[0]&=G['base'][1];ok[1]&=y
        if a[0]=='un des deux suffit':ok[:]=ok[0]|ok[1]
    if k=='ma':                                    # pas d'achat trop loin au-dessus / au-dessous de la moyenne
        q,m,lo,hi=a;v=G['MA'][m];v=v[q] if q<2 else v;b=(v>lo)&(v<hi)
        if q<2:ok[q]&=b
        else:ok&=b
    if k=='ret':q,n_,lo,hi=a;b=np.stack(F[n_]);b=(b>lo)&(b<hi);ok[q]&=b[q]
    if k=='keep':kw=dict(kl=-a[0],kh=a[1])
    return run(ok,pen,**kw)
CF=[('app',)]+[('pen',x) for x in(-3,-2,-1,-.5,.5,1,2,3,5)]+[('vol',x) for x in(.5,1.)]+[('croix',x) for x in('ETH si BTC calme','ETH si BTC calme, sans exception','BTC si ETH calme','les deux','un des deux suffit')]
CF+=[('ma',q,m,0,hi) for q in(0,1) for m in(50,200) for hi in((1.15,1.25,1.4) if m==50 else(1.3,1.6,2.))]+[('ma',q,200,lo,9) for q in(0,1) for lo in(.6,.7,.8,.9)]
CF+=[('ret',q,'r30',-9,x) for q in(0,1) for x in(.15,.3,.5)]+[('ret',q,'r7',x,9) for q in(0,1) for x in(-.3,-.2,-.15)]+[('ret',q,'h90',x,9) for q in(0,1) for x in(-.5,-.4,-.3)]+[('ret',q,'h30',-9,x) for q in(0,1) for x in(-.05,-.1,-.15)]
CF+=[('keep',a,b) for a in(2,3,4,5,6) for b in(2,4,6,9) if (a,b)!=(4,4)]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J,CF,chunksize=2)))
    np.save(HERE+'a2.npy',X);table([str(c) for c in CF],X,top=34)
