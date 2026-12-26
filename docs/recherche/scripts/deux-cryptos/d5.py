# les zones calmes tiennent-elles moins leur promesse ? arrivées dans la zone (1 par 12 h et par crypto), réussite +2 % net en 72 h, blocages > 14 et 30 j, par niveau de calme ; 6 modèles
import d1;from d1 import *
@nb.njit
def ev(O,H,L,z,ok,G_):
    n=len(O);r=[];last=-10**9
    for k in range(1,n):
        if ok[k] and z[k]==z[k] and L[k]<=z[k]:
            if k-last>=144:
                f=min(z[k],O[k]);g=f*G_;T=-1
                for j in range(k+1,n):
                    if H[j]>=g:T=j-k;break
                r.append((k,T if T>=0 else n-k+10**7))
            last=k
    return r
def wk(md):
    T5,O,H,L,C,Z,hr,ag,bu=n1.D;G[md]=G['ZX'] if md=='actuel' else r8.zx(md);F=feats(md);ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));R=[]
    for c,lv in((0,7),(1,9)):
        z=G[md][c,lv]
        for off in(0,2):
            z=G[md][c,lv+off];e=ev(O[c],H[c],L[c],z,ok[c],1.02/F2);R+=[(c,off,T5[k],T/288,*[f[c,k-1] for f in F]) for k,T in e]
    return md,np.array(R)
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:Q=dict(e.map(wk,MD))
    import pickle;pickle.dump(Q,open('d5.pkl','wb'));A=np.vstack([Q[m] for m in MD]);yr=1970+A[:,2]/31557600
    for f in range(len(FE)):
        x=A[:,4+f];o=[]
        for lab,p in(('2020-22',yr<2023),('2023-26',yr>=2023)):
            m=(A[:,1]==0)&np.isfinite(x)&p;s=[]
            q=np.quantile(x[(A[:,1]==0)&np.isfinite(x)&(yr<2023)],[0,.33,.67,1]);q[0]=-9e9;q[-1]=9e9
            for a,b in zip(q[:-1],q[1:]):w=m&(x>=a)&(x<b);s.append(f'{100*(A[w,3]<3).mean():5.1f} / {100*(A[w,3]>14).mean():4.1f} / {100*(A[w,3]>30).mean():4.1f} ({w.sum()//6})')
            o.append(lab+' '+' | '.join(s))
        print(FE[f].ljust(22),' || '.join(o))
