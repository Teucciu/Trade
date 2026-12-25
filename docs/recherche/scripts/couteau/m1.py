# « à la façon de l'utilisateur » : acheter après une grosse chute, une fois le creux passé ; seul, ou en plus des zones de l'app ; et zones de l'app interdites pendant la chute
import s2;from s2 import *
def feats():
    T5,O,H,L,C,Z,F=s2.D;X={}
    for q,s in enumerate(('BTC','ETH')):
        h=h1(s);t=h['t']+3600;hh,ll,cc=pd.Series(h['h']),pd.Series(h['l']),pd.Series(h['c']);hi30,hi7,lo72,lo24,hi24=hh.rolling(720).max(),hh.rolling(168).max(),ll.rolling(72).min(),ll.rolling(24).min(),hh.rolling(24).max()
        al=ll.rolling(72).apply(lambda v:len(v)-1-np.argmin(v),raw=True);r24=cc/cc.shift(24)-1;r6=cc/cc.shift(6)-1;lr=np.log(cc).diff();v=lr.rolling(24).std()*np.sqrt(24)*100
        M=np.column_stack([cc/hi30-1,cc/hi7-1,cc/lo72-1,(cc-lo24)/(hi24-lo24),al,r24,r6,v]);j=np.searchsorted(t,T5,'right')-1;X[q]=np.where((T5-t[j]<7200)[:,None],M[j],np.nan)
    return np.stack([X[0],X[1]])
@nb.njit
def sim5(a,b,O,H,L,C,Z,E,ban,g,ge,N,miss):
    # Z : ordre limite (zone) ; E : achat au marché demandé à cette heure ; ban : zone interdite
    R=np.zeros((N,4))
    for p_ in range(N):
        np.random.seed(1000+p_);q=-1;f=0.;kl=0;bl=0;G=0.;n=0;st=0;gg=g
        for k in range(a,b):
            if q>=0 and k>kl:
                t=f*(1+gg)/F2
                if H[q,k]>=t:G+=max(t,O[q,k])/f*F2-1;n+=1;q=-1
                else:st+=k-kl>8640
            if q<0 and k>=bl:
                for s in range(2):
                    z=Z[s,k];e=E[s,k] and k%12<2
                    if z==z and L[s,k]<=z and not ban[s,k]:x=min(z,O[s,k]);gn=g
                    elif e:x=O[s,k];gn=ge
                    else:continue
                    if np.random.random()<miss:bl=k+72
                    else:q=s;f=x;kl=k;gg=gn
                    break
        R[p_]=np.array([G+(C[q,b-1]/f*F2-1 if q>=0 else 0.),G,n,st/(b-a)])
    return R
def init2():
    init();s2.X=feats()
def res(Z,E,ban,g,ge,N=8):
    T5,O,H,L,C=s2.D[:5];v=np.array([sim5(*np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]),O,H,L,C,Z,E,ban,g,ge,N,.25).mean(0) for w in W]);x=5000*v[:,0];return x[wy<2023].mean(),x[wy>=2024].mean(),np.sort(x)[:7].mean(),v[:,2].mean(),100*v[:,3].mean()
def sig(c):
    x=s2.X;dd,al0,al1,bo,pos=c[:5];return (x[:,:,0]<=-dd)&(x[:,:,4]>=al0)&(x[:,:,4]<=al1)&(x[:,:,2]<=bo)&(x[:,:,3]<=pos)
def job(c):
    k,p=c;Z=s2.D[5][80.];N0=np.zeros(Z.shape,bool)
    if k=='seul':return c,res(np.full_like(Z,np.nan),sig(p),N0,.02,p[5])
    if k=='plus':return c,res(Z,sig(p),N0,.02,p[5])
    x=s2.X
    if k=='ban':
        a,v=p;b={'r24':x[:,:,5]<=-v,'dd7':x[:,:,1]<=-v,'r6':x[:,:,6]<=-v,'creux récent':(x[:,:,4]<=v),'dd30':x[:,:,0]<=-v,'dd30>':x[:,:,0]>=-v,'agité':x[:,:,7]>=v}[a];return c,res(Z,N0,b,.02,.02)
if __name__=='__main__':
    rng=np.random.default_rng(3);cf=[('ban',('r24',9.))]+[('ban',z) for z in [('r24',.05),('r24',.08),('r24',.12),('r6',.03),('r6',.05),('dd7',.08),('dd7',.12),('dd7',.2),('creux récent',3),('creux récent',6),('creux récent',12),('creux récent',24),('dd30',.15),('dd30',.25),('dd30',.35),('dd30>',.05),('dd30>',.1),('agité',4),('agité',6)]]
    for i in range(420):cf.append((str(rng.choice(['seul','plus'])),(float(rng.choice([.1,.15,.2,.25,.3,.35])),int(rng.choice([0,3,6,12,24,48])),int(rng.choice([24,48,72])),float(rng.choice([.02,.04,.06,.1,.2])),float(rng.choice([.25,.4,.6,1.])),float(rng.choice([.01,.015,.02,.03,.04])))))
    with ProcessPoolExecutor(4,initializer=init2) as e:R=list(e.map(job,cf,chunksize=6))
    f=lambda r:f'{r[0]:+6.0f} || {r[1]:+6.0f} | 7 pires {r[2]:+6.0f} | ventes {r[3]:3.0f} | bloqué {r[4]:2.0f} %'
    print('app                     ',f(R[0][1]))
    for c,r in R[1:20]:print(f'interdit si {c[1][0]} {c[1][1]:<5}'.ljust(26),f(r))
    for k in('seul','plus'):
        S=[(c,r) for c,r in R if c[0]==k];a=np.array([r for c,r in S]);print(f'\naprès krach, {k} ({len(S)}) : lien entre périodes {np.corrcoef(a[:,0],a[:,1])[0,1]:.2f}, moyenne {a[:,0].mean():+.0f} || {a[:,1].mean():+.0f}, battent l app {100*np.mean((a[:,0]>R[0][1][0])&(a[:,1]>R[0][1][1])):.0f} % dans les deux')
        for i in np.argsort(-a[:,0])[:8]:c=S[i][0][1];print('  ',f(a[i]),f'| baisse 30 j >= {100*c[0]:.0f} %, creux vieux de {c[1]}-{c[2]} h, rebond <= {100*c[3]:.0f} %, bas {100*c[4]:.0f} % des 24 h, +{100*c[5]:g} %')
