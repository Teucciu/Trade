# mélanger les 6 modèles : zone médiane, moyenne, la plus basse, la plus haute, et vote ; comparé à chaque modèle seul
import sys;sys.path[:0]=['../r35','../r37']
from g0 import *;import r8,warnings;warnings.filterwarnings('ignore')
MD=['actuel','app','s2','s3','s4','multi'];RN=[(0.,.3,0),(-.5,0.,0),(1.,.3,2),(.5,0.,1)]
def zz(nm):
    if nm not in G:G[nm]=G['ZX0'] if nm=='actuel' else r8.zx(nm)
    return G[nm]
def job(c):
    how,ms,tb,te=c
    if 'ZX0' not in G:G['ZX0']=G['ZX']
    A=np.stack([zz(m)[:,max(0,0):] for m in ms]);lv=[(0,tb-74),(1,te-74)];Z=G['ZX0'].copy()
    for q,l in lv:
        for d in(-4,0,4):
            k=max(0,min(18,l+d));a=A[:,q,k];n=np.isfinite(a).sum(0)
            v={'médiane':lambda:np.nanmedian(a,0),'moyenne':lambda:np.nanmean(a,0),'basse':lambda:np.nanmin(a,0),'haute':lambda:np.nanmax(a,0)}[how.split()[0]]()
            need=len(ms)//2+1 if 'moitié' in how else 1;Z[q,k]=np.where(n>=need,v,np.nan)
    k=G['ZX'];G['ZX']=Z;r=run(G['base'] & (G['age'][120]>=360) | (G['MA'][200]>1)&G['base'],tb=tb,te=te,runs=RN);G['ZX']=k;return r
if __name__=='__main__':
    CF=[('médiane',(m,),81,83) for m in MD]+[(h,tuple(MD),tb,te) for h in('médiane','médiane moitié','moyenne moitié','basse','haute') for tb,te in((79,81),(80,82),(81,83),(82,84),(83,85))]+[('médiane moitié',tuple(x for x in MD if x!=m),81,83) for m in MD]
    with ProcessPoolExecutor(3,initializer=ini7) as e:X=np.array(list(e.map(job,CF)))
    np.save('a1.npy',X);table([f'{h} {"+".join(m) if len(m)==1 else ("sans "+[x for x in MD if x not in m][0] if len(m)==5 else "6")} {a}/{b}' for h,m,a,b in CF],X)
