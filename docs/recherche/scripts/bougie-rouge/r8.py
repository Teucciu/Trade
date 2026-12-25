# objectif selon la tendance : carte fine, 6 modèles, par crypto
import sys;sys.path.insert(0,'../r35')
from g0 import *;import g0,glob
import r7;from r7 import s8
RN=[(0.,.3,0),(-.5,0.,0),(.5,0.,1),(1.,.3,2)]
def zx(nm):
    T5=n1.D[0];o=[]
    for s in('BTC','ETH'):a=np.concatenate([np.fromfile(f).reshape(-1,20) for f in sorted(glob.glob(HERE+f'zf-{nm}-{s}-*.bin'))]);i=np.clip(np.searchsorted(a[:,0],T5,'right')-1,0,len(a)-1);o.append(np.where(T5[:,None]-a[i,:1]<3600,a[i,1:],np.nan).T.astype(np.float32))
    return np.stack(o)
def job(c):
    md,ub,ue,db,de=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D
    if ('Z',md) not in G:G['Z',md]=G['ZX'] if md=='actuel' else zx(md)
    ZX=G['Z',md];g=np.stack([np.where(bu[0],ub,db),np.where(bu[1],ue,de)])/100.;R=[];ix=lambda w:np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);TR=np.zeros(len(T5),bool)
    for o,p,s in RN:
        f=np.float32(1+o/100);y=[np.stack([ZX[0,7+x],ZX[1,9+x]])*f for x in(0,-4,4)];r=[]
        for w in WS:i,j=ix(w);r.append(s8(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],*[z[:,i:j] for z in y],G['base'][:,i:j],G['lk'][s][i:j],p,s*1000+w.month+w.year,g[:,i:j],TR[i:j],0,0))
        R.append(r)
    return np.array(R)
if __name__=='__main__':
    MD=['actuel','app','s2','s3','s4','multi'];TG=(1.6,1.8,2.,2.2,2.4,2.5,2.6,2.8,3.,3.5,4.)
    CF=[(2.,2.,x,x) for x in TG]+[(x,x,2.,2.) for x in TG]+[(2.,2.,x,2.) for x in TG]+[(2.,2.,2.,x) for x in TG]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=4))).reshape(len(MD),len(CF),len(RN),len(WS),4)
    np.save('r8.npy',X);g=100*X[...,0].mean(2)/12;b=g[:,2:3]
    for q,nm in enumerate(('BAISSE, les deux','HAUSSE, les deux','baisse, BTC seul','baisse, ETH seul')):
        print('\n'+nm)
        for i,t in enumerate(TG):
            d=(g[:,11*q+i]-b[:,0]);print(f'  +{t:.1f} % : {g[:,11*q+i].mean():+.2f} | écart {d.mean():+.2f} | par modèle '+' '.join(f'{x:+.2f}' for x in d.mean(1))+f' | mieux {100*(d>.01).mean():3.0f} % moins bien {100*(d<-.01).mean():3.0f} % | 7 pires {np.mean([np.sort(m)[:7].mean() for m in g[:,11*q+i]]):+.2f} | par an '+' '.join(f'{d[:,WY==y].mean():+.2f}' for y in range(2020,2026)))
