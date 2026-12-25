# écrit evo.js : formules évoluées (2 séries par année, apprises sur ce qui précède ; version actuelle apprise sur tout) avec rangs compacts
import os,sys,pickle;os.chdir('../r21');sys.path.insert(0,'.');import json,numpy as np,pandas as pd
from gc8 import co,CO,OPS,val;NB=len(json.load(open('meta.json'))['fs']);b0=co.index('eth_')+1;K=.06;NQ=41
A=np.vstack([np.load(f'F-{s}.npy') for s in('BTC','ETH')]);A=A[(A[:,co.index('W')]<6)&(A[:,1]<=4)];t=A[:,0];ap=np.clip(A[:,co.index('app')]/100,.01,.99);V=np.nan_to_num(A[:,CO]).astype(np.float32)
name=lambda j:co[CO[j]] if CO[j]<b0+NB and CO[j]>=b0 else ('eth' if co[CO[j]]=='eth_' else 'w.'+co[CO[j]])
def cols(f):return {int(f)} if isinstance(f,(int,np.integer)) else cols(f[1])|cols(f[2])
def rk(x,q):   # rang compact : premier repère >= x, interpolé
    i=np.searchsorted(q,x);n=len(q)-1;j=np.clip(i,1,n);lo,hi=q[j-1],q[j];w=np.where(hi>lo,(x-lo)/np.where(hi>lo,hi-lo,1),1.);r=(j-1+np.clip(w,0,1))/n*2-1;return np.where(i==0,-1.,np.where(i>n,1.,r))
def remap(f,m):return m[int(f)] if isinstance(f,(int,np.integer)) else [int(f[0]),remap(f[1],m),remap(f[2],m)]
g5=lambda x:float(f'{x:.5g}')
M=[];chk=[]
for y0,tags in [(y,(f'y{y}',f'z{y}')) for y in range(2022,2027)]+[('2026-12-17',('final',))]:
    cut=pd.Timestamp(f'{y0}-01-01' if isinstance(y0,int) else y0).timestamp();tr=np.isfinite(ap)&(t<cut-80*3600);q=np.sort(V[np.random.default_rng(0).choice(np.flatnonzero(tr),4000)],0)
    F=[(s,f) for tg in tags for s,f,_ in pickle.load(open(f'../r28/gc-{tg}.pkl','rb'))['fFalse']];used=sorted(set().union(*[cols(f) for _,f in F]));m={c:i for i,c in enumerate(used)};Q=np.array([[g5(v) for v in np.quantile(q[:,c],np.linspace(0,1,NQ),method='nearest')] for c in used])
    # repères : sur 1re occurrence en cas d'égalité, comme searchsorted à gauche
    U=np.column_stack([rk(V[:,c].astype(float),Q[i]) for i,c in enumerate(used)]);out=[];S=0;Sf=0;uf=np.empty((len(V),len(used)),np.float32)
    for i,c in enumerate(used):uf[:,i]=np.searchsorted(q[:,c],V[:,c])/2000-1
    def ev(f,U):return U[:,f] if isinstance(f,int) else OPS[f[0]](ev(f[1],U),ev(f[2],U))
    for s,f in F:
        r=remap(f,m);x=ev(r,U)*s;mu,sd=x[tr].mean(),x[tr].std();out.append([r,g5(s/sd),g5(mu/sd)]);S=S+x/sd-mu/sd;z=ev(r,uf)*s;Sf=Sf+(z-z[tr].mean())/z[tr].std()
    k=K/S[tr].std();M.append(dict(**{'from':int(cut)},k=g5(k),c=[name(c) for c in used],q=[[g5(v) for v in r] for r in Q],f=out));te=(t>=cut)&(t<cut+366*86400);chk.append((y0,len(F),len(used),np.corrcoef(S,Sf)[0,1]))
    if y0==2026 or not isinstance(y0,int):np.savez(f'../r28/chk-{y0}.npz',S=S*k,t=t,D=A[:,1],eth=A[:,co.index('eth_')],app=ap)
print(chk)
js='/* Formules évoluées qui affinent la chance de rebond, générées par docs/recherche/scripts/evolution/evoexp.py (ne pas modifier à la main).\n * Une version par année, apprise seulement sur ce qui précède. c : mesures ; q : repères de rang ; f : [formule, échelle, moyenne] ; k : dose. */\n(function (root, p) { if (typeof module !== \'undefined\' && module.exports) module.exports = p; else root.Evo = p; })(typeof window !== \'undefined\' ? window : globalThis,\n'+json.dumps(M,separators=(',',':')).replace('.0,',',').replace('.0]',']')+');\n'
open('evo.js','w').write(js);print(len(js)//1024,'Ko')
