from bench import *
from concurrent.futures import ProcessPoolExecutor
S9=pickle.load(open('data/s9.pkl','rb'))
for s in X: X[s].update(pickle.load(open(f'data/x{s}.pkl','rb'))); X[s]['s9'],X[s]['s9q']=S9[s]
A80=lambda x:~(x['app']<80); N9=lambda x:x['s9']>=80
def P(x,r=1.15,m=50,c=.02,st=(1,2),stk='stM',w=(1,1,1,1)):
    F=x['F']; return w[0]*(x['ra']>=r)+w[1]*(F.rsid>m).values+w[2]*F[stk].isin(st).values+w[3]*(F.clv7>c).values
C={'≥2 (base)':lambda x:P(x)>=2}
for r in (1.,1.3): C[f'≥2, range {r}']=lambda x,r=r:P(x,r=r)>=2
for m in (45,55): C[f'≥2, RSI {m}']=lambda x,m=m:P(x,m=m)>=2
for c in (0.,.05): C[f'≥2, CLV {c}']=lambda x,c=c:P(x,c=c)>=2
C['≥2, Stage 2 seul']=lambda x:P(x,st=(2,))>=2
C['≥2, Stage 30 sem.']=lambda x:P(x,stk='stL')>=2
C['≥2, Stage 20 j']=lambda x:P(x,stk='stS')>=2
C['≥2 sans range']=lambda x:P(x,w=(0,1,1,1))>=2
C['≥2 sans RSI']=lambda x:P(x,w=(1,0,1,1))>=2
C['≥2 sans Stage']=lambda x:P(x,w=(1,1,0,1))>=2
C['≥2 sans CLV']=lambda x:P(x,w=(1,1,1,0))>=2
C['range OU (≥2 des autres)']=lambda x:(P(x,w=(1,0,0,0))>=1)|(P(x,w=(0,1,1,1))>=2)
C['range ET ≥1 autre']=lambda x:(P(x,w=(1,0,0,0))>=1)&(P(x,w=(0,1,1,1))>=1)
C['range seul']=lambda x:x['ra']>=1.15
C['≥3']=lambda x:P(x)>=3
def shifttest(a):
    nm,T0,g=a; G=A80 if g=='app' else N9; f=C[nm]; k=np.searchsorted(X['BTC']['t'],pd.Timestamp(T0).timestamp()); L=len(X['BTC']['t'])-k; ok={s:np.asarray(f(X[s])) for s in X}
    def one(q):
        o=[]
        for s in X:
            m=ok[s].copy(); m[k:]=np.roll(m[k:],q); o.append(run(s,ok=m&G(X[s]),T0=T0,step=168)[1])
        r=np.vstack(o); return r[:,0].mean(),-(r[:,0]<0).mean()*100,np.quantile(r[:,0],.05),r[:,1].mean()
    re=np.array(one(0)); R=np.array([one(int(q)) for q in np.random.default_rng(2).integers(720,L-720,200)])
    return f'{g} {nm:26s} moy {re[0]:+5.0f} (hasard {np.median(R[:,0]):+5.0f}, p={(R[:,0]>=re[0]).mean():.2f}) <0 {-re[1]:.0f}% (hasard {-np.median(R[:,1]):.0f}%, p={(R[:,1]>=re[1]).mean():.2f}) pire5% {re[2]:+.0f} (p={(R[:,2]>=re[2]).mean():.2f}) latP p={(R[:,3]>=re[3]).mean():.2f}'
if __name__=='__main__':
    V={'score9 ≥80':lambda x:dict(ok=N9(x))}
    for k,f in C.items(): V[k]=lambda x,f=f:dict(ok=f(x)&N9(x))
    table(V,'score9 ≥80'); print()
    V={'app ≥80':lambda x:dict(ok=A80(x))}
    for k,f in C.items(): V[k]=lambda x,f=f:dict(ok=f(x)&A80(x))
    table(V,'app ≥80',T0='2024-07-01',cuts=('2024','2025','2026','2027')); print()
    J=[(n,T,g) for n in ('≥2 (base)','range seul','range ET ≥1 autre','range OU (≥2 des autres)','≥3') for T,g in (('2020-01-01','9ans'),('2024-07-01','app'))]
    with ProcessPoolExecutor(4) as ex:
        for l in ex.map(shifttest,J): print(l)
