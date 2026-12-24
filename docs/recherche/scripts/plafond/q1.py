import sys,os;sys.path.insert(0,'../r21');os.chdir('../r21');a0=sys.argv[1:];sys.argv=['x'];from t2 import *
eth=A[:,ix['eth_']]>0;D=A[:,ix['D']];Wt=A[:,ix['W']].astype(int);HZ=(24,48,72,120,168,336);r={h:np.zeros(len(t)) for h in HZ};ts=np.full(len(t),np.nan);dd=np.zeros(len(t))
@nb.njit
def sale(h,l,c,b,f,G,T):
    n=len(h);o=np.full(len(b),1e9);w=np.zeros(len(b))
    for q in range(len(b)):
        m=0.
        for j in range(b[q],min(n,b[q]+T)):
            if (j>b[q] and h[j]>=f[q]*G) or (j==b[q] and c[j]>=f[q]*G): o[q]=j-b[q];break
            m=max(m,1-l[j]/f[q])
        w[q]=m*100
    return o,w
for s,m in(('BTC',~eth),('ETH',eth)):
    H=h1(s);i=np.searchsorted(H['t'],t[m]);b=i+Wt[m];f=np.minimum(H['o'][i]*(1-D[m]/100),H['o'][b]);ts[m],dd[m]=sale(H['h'],H['l'],H['c'],b,f,G,24*365)
    for h in r:r[h][m]=np.log(H['c'][np.minimum(b+h,len(H['c'])-1)]/f)*100
sg=np.exp(A[:,ix['fv']])*np.sqrt(72)
TG={f'r{h}':np.clip(r[h]/(sg*np.sqrt(h/72)),-3,3) for h in HZ}
Pm=P|dict(objective='l2',num_iterations=120,learning_rate=.04,min_data_in_leaf=1200,bagging_fraction=.4,num_leaves=6)
VAR={'r48':('r48',{}),'r72':('r72',{}),'r120':('r120',{}),'r168':('r168',{}),'r336':('r336',{}),'r72 petits arbres':('r72',dict(num_leaves=3,num_iterations=200)),'r72 gros arbres':('r72',dict(num_leaves=16))}
def go(a):
    nm,q=a;k,pp=VAR[nm];h=int(k[1:]);tr=t<E[q]-(h+8)*3600;te=(t>=E[q])&(t<E[q+1]);p=0
    for sd in(11,12):p=p+lgb.train(Pm|pp|dict(seed=sd),lgb.Dataset(A[tr][:,base],TG[k][tr])).predict(A[te][:,base])/2
    return nm,te,p
if __name__=='__main__':
    S=list(VAR)[:4] if a0[0]=='1' else list(VAR)[4:]
    R={n:np.full(len(t),np.nan) for n in S}
    with ProcessPoolExecutor(2) as e:
        for nm,te,p in e.map(go,[(n,q) for n in S for q in range(len(E)-1)]):R[nm][te]=p
    pd.to_pickle(R,f'../r22/q1_{a0[0]}.pkl')
