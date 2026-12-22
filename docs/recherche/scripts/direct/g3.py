# Vendre à +2 % net, ou laisser courir ? Paliers de l'app (zones v24), bougies 5 min, 3 paliers à 2 %, sortie 7 jours
import sys,pickle,numpy as np,pandas as pd,numba as nb;sys.path.insert(0,'../r13');from f import load
@nb.njit(cache=True)
def sim(o,h,l,c,lv,a,b,NP,gap,fee,g,act,trail,rsk,TX):
    # g : objectif net ; act>0 : à l'objectif, on ne vend pas : stop suiveur trail % sous le plus haut (jamais sous l'objectif − rsk)
    part=5500/3;E=np.zeros(NP);B=np.zeros(NP,np.int64);H=np.zeros(NP);k=0;cash=0.;n=0;win=0;f=(1-fee)**2
    for i in range(a,b):
        q=0
        while q<k:
            sold=0.;T=E[q]*(1+g)/f
            if i>B[q]:
                if act==0:
                    if h[i]>=T: sold=max(T,o[i])
                else:
                    if H[q]>0:
                        s=max(H[q]*(1-trail),T*(1-rsk))
                        if l[i]<=s: sold=min(s,o[i])
                        else: H[q]=max(H[q],h[i])
                    elif h[i]>=T: H[q]=max(T,o[i])
                if sold==0 and i-B[q]>=TX: sold=o[i]
            if sold>0:
                r=sold/E[q]*f-1;cash+=part*r;n+=1;win+=r>0
                for z in range(q,k-1): E[z]=E[z+1];B[z]=B[z+1];H[z]=H[z+1]
                k-=1
            else: q+=1
        if k==0:
            if l[i]<=lv[i]: E[0]=min(o[i],lv[i]);B[0]=i;H[0]=0;k=1
        while 0<k<NP:
            nx=E[:k].min()*(1-gap)
            if l[i]>nx: break
            E[k]=min(o[i],nx);B[k]=i;H[k]=0;k+=1
    for q in range(k): cash+=part*(c[b-1]/E[q]*f-1)
    return cash,n,win
if __name__=='__main__':
    import os;os.chdir('../r13');from t4 import lev,X
    GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0];LV={s:lev((GR,P),s,.77)[0] for s in X};th={s:X[s]['t'] for s in X};os.chdir('../r14')
    D={s:load(s) for s in('BTC','ETH')};L5={}
    for s in D: i=np.searchsorted(th[s],D[s]['t'],side='right')-1;v=LV[s][i.clip(0)];v[D[s]['t']-th[s][i.clip(0)]>=3600]=np.nan;L5[s]=np.nan_to_num(v,nan=-1.)
    W=288*182
    def run(nm,g=.02,act=0,trail=.01,rsk=0.,TX=2016):
        t=''
        for T0 in('2020-07-01','2024-01-01'):
            r=[]
            for s in D:
                d=D[s];k0=np.searchsorted(d['t'],pd.Timestamp(T0).timestamp());n=len(d['t'])
                r+=[sim(d['o'],d['h'],d['l'],d['c'],L5[s],q,q+W,3,.02,.001,g,act,trail,rsk,TX) for q in range(k0,n-W,2016)]
            r=np.array(r);t+=f' | moy {r[:,0].mean():+5.0f} <0 {100*(r[:,0]<0).mean():2.0f}% p5 {np.quantile(r[:,0],.05):+5.0f} v {r[:,1].mean():3.0f} gagn {100*r[:,2].sum()/r[:,1].sum():.0f}%'
        print(f'{nm:42s}{t}',flush=True)
    run('vendre à +2 % (app)')
    for g in(.01,.015,.025,.03,.04): run(f'vendre à +{100*g:.1f} %',g)
    for tr in(.003,.005,.01,.015,.02,.03):
        run(f'à +2 %, stop suiveur {100*tr:.1f} %, jamais < +2 %',act=1,trail=tr)
        run(f'à +2 %, stop suiveur {100*tr:.1f} %, peut rendre 1 %',act=1,trail=tr,rsk=.01)
