import numpy as np,json,numba as nb
M=json.load(open('meta.json'));FS=M['fs'];GR=np.array(M['gr'],float);NF=len(FS);G=1.02/.999**2
def load(s):
    a=np.vstack([np.fromfile(f'y-{s}-{k}.bin').reshape(-1,M['W']) for k in(0,1)]);return a[:,0],a[:,1],a[:,2:2+NF],a[:,2+NF:]
def h1(s):
    k=json.load(open(f'../r13/data/data9/{s}USDT1h.json'));return {c:np.array([x[n] for x in k],float) for c,n in zip('tohlcv',('time','open','high','low','close','volume'))}
def m5(s):
    a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);t=a[:,0]/(1e3 if a[0,0]>1e12 else 1);return t,a[:,1],a[:,2],a[:,3],a[:,4]
@nb.njit
def touch(o,h,l,c,i0,lev,V,T,G):
    # par ordre : attente (barres) avant contact, puis barres jusqu'a la vente (-1 : pas dans T), pire baisse avant la vente (%)
    n=len(o);W=np.full(len(i0),-1);S=np.full(len(i0),-1);D=np.zeros(len(i0));F=np.zeros(len(i0))
    for q in range(len(i0)):
        i=i0[q]
        for j in range(i,min(n,i+V)):
            if l[j]<=lev[q]:
                W[q]=j-i;f=min(lev[q],o[j]);F[q]=f;g=f*G;m=0.
                for k in range(j,min(n,j+T)):
                    if k>j and h[k]>=g or k==j and c[k]>=g: S[q]=k-j;break
                    m=max(m,1-l[k]/f)
                D[q]=m*100
                if j+T>n and S[q]<0:W[q]=-2
                break
    return W,S,D,F
def roll(a,N,f):
    from numpy.lib.stride_tricks import sliding_window_view as v
    r=np.full(len(a),np.nan);r[N:]=f(v(a,N)[:-1],1);return r   # N bougies TERMINEES avant i
def interp(C,d):
    j=np.clip(np.searchsorted(GR,d,'right')-1,0,len(GR)-2);w=np.clip((d-GR[j])/(GR[j+1]-GR[j]),0,1);r=np.arange(len(d));return C[r,j]*(1-w)+C[r,j+1]*w
def se(z,t):
    _,i=np.unique(t//604800,return_inverse=True);g=np.bincount(i,z-z.mean());return np.sqrt((g**2).sum())/len(z)
