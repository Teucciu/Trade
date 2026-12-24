from lib import *;from concurrent.futures import ProcessPoolExecutor
NS=[1,3,6,12,24,48,72,120,168,336,720]
def one(s):
    t,o,x,C=load(s);H=h1(s);ih=np.searchsorted(H['t'],t);T5,O5,H5,L5,C5=m5(s);r=[]
    keep=(t>=1593561600)&(t<T5[-1]-86400*16);t,o,C,ih=t[keep],o[keep],C[keep],ih[keep];i5=np.searchsorted(T5,t)
    for N in NS:
        lo=roll(H['l'],N,np.min)[ih];hi=roll(H['h'],N,np.max)[ih];d=(1-lo/o)*100;m=(d>=0)&(d<=10);w=(hi/lo-1)*100
        W,S,D,_=touch(O5,H5,L5,C5,i5[m],lo[m],12*24,12*72,G);k=W>=0
        r.append(np.c_[np.full(k.sum(),N),t[m][k],d[m][k],interp(C[m][k],d[m][k]),(S[k]>=0)*100.,W[k]/12,w[m][k],D[k],np.full(k.sum(),s=='ETH')])
    return np.vstack(r)
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e:A=np.vstack(list(e.map(one,('BTC','ETH'))))
    np.save('t1.npy',A);new=A[:,1]>=1704067200
    for V in(6,24):
        print(f'\nordre au plus bas des N dernieres heures, touche dans les {V} h : largeur | annoncé → arrivé (écart, t)  2020-23 || 2024-26')
        for N in NS:
            q=[]
            for p in(~new,new):
                m=p&(A[:,0]==N)&(A[:,5]<V);z=A[m,4]-A[m,3];q.append(f'n {m.sum():5d} larg {A[m,6].mean():4.1f} % sous {A[m,2].mean():3.1f} : {A[m,3].mean():.1f} → {A[m,4].mean():.1f} ({z.mean():+.1f}, t {z.mean()/se(z,A[m,1]):+.1f})')
            print(f'{N:4d} h ',' || '.join(q))
