# durée du plus bas (règle de chute) plus finement, avec deux tirages d'achats ratés
from g0 import *
RN=[(o,p,s) for o in(-1.,-.5,0.,.5,1.) for p in(0.,.3) for s in(0,1)]
def J(c):
    m=[]
    for q in(0,1):
        sp,ca=c[q]
        if (sp,q) not in G:G[(sp,q)]=n1.lowage(n1.D[3][q],12*sp)
        m.append((G[(sp,q)]>=12*ca)|G['bu'][q])
    return run(np.stack(m),runs=RN)
B=(120,30);S=(96,120,144,168,192,216,240,288,336,480,720)
CF=[(B,B)]+[((120,30),(s,30)) for s in S if s!=120]+[((s,30),(s,30)) for s in S if s!=120]+[((240,30),(240,c)) for c in(18,21,24,27,33,36)]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J,CF)))
    table([f'BTC {a} ETH {b}' for a,b in CF],X,srt=False)
