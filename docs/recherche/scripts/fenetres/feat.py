from lib import *;import sys,pickle
WN=[3,6,12,24,48,72,120,168,336,720,1440,2160,4320,8760]
def argage(a,N,f):
    from numpy.lib.stride_tricks import sliding_window_view as v
    r=np.full(len(a),np.nan);w=v(a,N)[:-1]
    for i in range(0,len(w),4000): r[N+i:N+i+len(w[i:i+4000])]=N-f(w[i:i+4000],1)
    return r
def csum(a): return np.r_[0,np.cumsum(a)]
def mean(cs,N): r=np.full(len(cs)-1,np.nan);r[N:]=(cs[N:-1]-cs[:-N-1])/N;return r
def build(s,step=3):
    t,o,x,C=load(s);H=h1(s);ih=np.searchsorted(H['t'],t);k=np.arange(int(s=='ETH'),len(t),step);t,o,x,C,ih=t[k],o[k],x[k],C[k],ih[k]
    h,l,c,v=H['h'],H['l'],H['c'],H['v'];tp=(h+l+c)/3;pk=np.log(h/l)**2/(4*np.log(2));cp,cv,cpv=csum(pk),csum(v),csum(tp*v);lr=np.r_[0,np.abs(np.diff(np.log(c)))];cl=csum(lr);up=np.r_[0,np.where(np.diff(c)>0,v[1:],0)];cu=csum(up)
    A={};LV={};W={}
    sig=np.sqrt(mean(cp,168))*100*np.sqrt(24);sg=sig[ih]
    for N in WN:
        lo=roll(l,N,np.min) if N<=1440 else np.r_[np.full(N,np.nan),__import__('pandas').Series(l).rolling(N).min().values[N-1:-1]]
        hi=roll(h,N,np.max) if N<=1440 else np.r_[np.full(N,np.nan),__import__('pandas').Series(h).rolling(N).max().values[N-1:-1]]
        LV[f'lo{N}']=lo[ih];LV[f'hi{N}']=hi[ih];LV[f'vw{N}']=(mean(cpv,N)/mean(cv,N))[ih]
        W[f'rng{N}']=((hi/lo-1)*100)[ih]/sg
        c0=np.r_[np.full(N,np.nan),c[:-N]];W[f'eff{N}']=(np.log(np.r_[np.nan,c[:-1]]/np.r_[np.nan,c0[:-1]])/(mean(cl,N)*N))[ih]
        W[f'buy{N}']=(mean(cu,N)/mean(cv,N))[ih];W[f'vol{N}']=(np.sqrt(mean(cp,N))*100*np.sqrt(24))[ih]/sg
        if N<=720:
            W[f'al{N}']=argage(l,N,np.argmin)[ih]/N;W[f'ah{N}']=argage(h,N,np.argmax)[ih]/N
    # forme du cours : 24 points sur 7 j et sur 30 j, mesures en agitations
    for nm,N in(('s7',168),('s30',720)):
        for j in range(1,13):
            b=np.maximum(ih-int(N*j/12)-0,0);W[f'{nm}_{j}']=np.log(o/c[b])*100/sg
    return dict(t=t,o=o,x=x,C=C,ih=ih,LV=LV,W=W,sg=sg)
def shift(x,d):
    I={k:i for i,k in enumerate(FS)};Z=x.copy();k=1-d/100;v=np.maximum(.05,Z[:,I['vol24']])
    for n in('hi24p','lo6','lo72','lo168','lo720','pdh','pwl','vwap24','hi6','dd30'):Z[:,I[n]]=((1+Z[:,I[n]]/100)*k-1)*100
    Z[:,I['d']]=d;Z[:,I['dv']]=d/v;Z[:,I['repv']]=-Z[:,I['hi24p']]/v;Z[:,I['lrep']]=np.log(1+np.maximum(.05,-Z[:,I['hi24p']]));Z[:,I['ldd']]=np.log(d+1);g=np.exp(Z[:,I['fv']])*np.sqrt(72);Z[:,I['zt']]=2.2/g;Z[:,I['dz']]=d/g
    Z[:,I['bas72v']]=np.clip(Z[:,I['lo72']]/v,-20,20);Z[:,I['bas168v']]=np.clip(Z[:,I['lo168']]/v,-20,20);return Z
if __name__=='__main__':
    s=sys.argv[1];B=build(s);H=h1(s);DS=[0,.5,1,2,3,4,6];rows=[]
    for D in DS:
        lev=B['o']*(1-D/100);W,S,_,_=touch(H['o'],H['h'],H['l'],H['c'],B['ih'],lev,72,720,G);ok=(W>=0)&(np.isfinite(B['LV']['lo720']))
        X1=shift(B['x'],D);X2=np.column_stack([(lev/B['LV'][k]-1)*100/B['sg'] for k in B['LV']]+[B['W'][k] for k in B['W']])
        lab=[]
        for g in(1.01,1.015,G,1.03/.999**2,1.05/.999**2):
            _,S2,_,_=touch(H['o'],H['h'],H['l'],H['c'],B['ih'],lev,72,720,g);lab.append(S2)
        rows.append(np.column_stack([B['t'],np.full(len(W),D),W,np.column_stack(lab),B['C'][:,np.searchsorted(GR,D)],np.full(len(W),s=='ETH'),X1,X2])[ok])
    np.save(f'F-{s}.npy',np.vstack(rows).astype(np.float32 if 0 else np.float64));json.dump(['t','D','W','S1','S1.5','S2','S3','S5','app','eth_']+FS+[f'{k}_l' for k in B['LV']]+list(B['W']),open('cols.json','w'));print(s,np.vstack(rows).shape)
