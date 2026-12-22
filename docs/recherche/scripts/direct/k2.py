# a) garder au-delà de +2 % seulement pendant une cassure 4 h + volume ; b) argent de la cassure seule, par périodes de 6 mois
import sys;from g3 import *;import json
import h3
from numba import njit
@njit(cache=True)
def sim2(o,h,l,c,lv,st,a,b,gap,fee,g,trail,TX):
    NP=3;part=5500/3;E=np.zeros(NP);B=np.zeros(NP,np.int64);H=np.zeros(NP);k=0;cash=0.;n=0;win=0;f=(1-fee)**2
    for i in range(a,b):
        q=0
        while q<k:
            sold=0.;T=E[q]*(1+g)/f
            if i>B[q]:
                if H[q]>0:
                    s=max(H[q]*(1-trail),T)
                    if l[i]<=s: sold=min(s,o[i])
                    else: H[q]=max(H[q],h[i])
                elif h[i]>=T:
                    if st[i]: H[q]=max(T,o[i])
                    else: sold=max(T,o[i])
                if sold==0 and i-B[q]>=TX: sold=o[i]
            if sold>0:
                r=sold/E[q]*f-1;cash+=part*r;n+=1;win+=r>0
                for z in range(q,k-1): E[z]=E[z+1];B[z]=B[z+1];H[z]=H[z+1]
                k-=1
            else: q+=1
        if k==0 and l[i]<=lv[i]: E[0]=min(o[i],lv[i]);B[0]=i;H[0]=0;k=1
        while 0<k<NP:
            nx=E[:k].min()*(1-gap)
            if l[i]>nx: break
            E[k]=min(o[i],nx);B[k]=i;H[k]=0;k+=1
    for q in range(k): cash+=part*(c[b-1]/E[q]*f-1)
    return cash,n,win
if __name__=='__main__':
    os_=__import__('os');os_.chdir('../r13');from t4 import lev,X
    GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0];LV={s:lev((GR,P),s,.77)[0] for s in X};th={s:X[s]['t'] for s in X};os_.chdir('../r14');W=288*182;D={s:load(s) for s in('BTC','ETH')};Q={}
    for s in D:
        i=np.searchsorted(th[s],D[s]['t'],side='right')-1;v=LV[s][i.clip(0)];v[D[s]['t']-th[s][i.clip(0)]>=3600]=np.nan;b=h3.bars(D[s],48);sg,_=h3.sig(b,50,1.5,1);on=pd.Series(sg.astype(float)).rolling(12,min_periods=1).max();u=on.copy();u.index=b.t.values+14400;st=u.reindex(D[s]['t'],method='ffill').fillna(0).values>0;Q[s]=(np.nan_to_num(v,nan=-1.),st)
    def row(nm,fn):
        t=''
        for T0 in('2020-07-01','2024-01-01'):
            r=np.array([fn(s,q) for s in D for k0 in[np.searchsorted(D[s]['t'],pd.Timestamp(T0).timestamp())] for q in range(k0,len(D[s]['t'])-W,2016)],float);t+=f' | moy {r[:,0].mean():+5.0f} <0 {100*(r[:,0]<0).mean():2.0f}% p5 {np.quantile(r[:,0],.05):+5.0f} v {r[:,1].mean():3.0f}'
        print(f'{nm:44s}{t}',flush=True)
    O_=lambda s:[D[s][k] for k in('o','h','l','c')]
    row('vendre à +2 %',lambda s,q:sim2(*O_(s),Q[s][0],np.zeros(len(Q[s][1]),bool),q,q+W,.02,.001,.02,.01,2016))
    for tr in(.01,.02,.04): row(f'garder pendant une cassure, suiveur {100*tr:.0f} %',lambda s,q:sim2(*O_(s),Q[s][0],Q[s][1],q,q+W,.02,.001,.02,tr,2016))
    M={s:h3.bars(D[s],48) for s in D};R=h3.ev(M,50,1.5,1,12);R['e']=R.r*55
    def br(s,q): a=D[s]['t'][q];z=R[(R.s==s)&(R.t>=a)&(R.t<a+W*300)];return z.e.sum(),len(z)
    row('cassure 4 h seule (5 500 €, 2 jours)',br)
    def both(s,q): x=sim2(*O_(s),Q[s][0],np.zeros(len(Q[s][1]),bool),q,q+W,.02,.001,.02,.01,2016);y=br(s,q);return x[0]+y[0],x[1]+y[1]
    row('zones + cassure (jusqu’à 11 000 € engagés)',both)
