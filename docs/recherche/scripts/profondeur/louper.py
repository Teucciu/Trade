from toucher import *
g=np.arange(0,10.01,.25);R=[]
for s in D:
    d=D[s];T,lo,hi,fm=d['T'],d['lo'],d['hi'],d['fm'];p=np.clip(d['c'],.5,99.5);c=100/(1+np.exp(-(np.log(p/(100-p))+.12*np.maximum(0,GR-3))));last=-1
    for i,t in enumerate(d['t']):
        if not 73<=c[i][0]<78 or t//21600==last: continue
        j=np.searchsorted(T,t)
        if j+8640>len(T): continue
        last=t//21600;k=np.flatnonzero(np.interp(g,GR,c[i])>=80);o=d['o'][i];z=g[k[0]] if len(k) else np.nan
        up=np.flatnonzero(hi[j:j+864]>=o*G);u=up[0] if len(up) else 9999
        dn=np.flatnonzero(lo[j:j+864]<=o*(1-z/100)) if z==z else [];b=dn[0] if len(dn) else 9999
        R.append((t,z,u<9999,b<9999 and b<=u,u<b,b<=u and b<9999 and fm[j+b+1]>=o*(1-z/100)*G, hi[j:j+8640].max()<o*G))
q=pd.DataFrame(R,columns='t z now first miss win stuck'.split())
for n,a,b in Y:
    z=q[(q.t>=a)&(q.t<b)];f=z[z['first']]
    print(n,'cas',len(z),f'zone mediane -{z.z.median():.2f} % | acheter de suite +2% en 3 j {100*z.now.mean():.0f} | zone touchee d abord {100*z["first"].mean():.0f} dont reussite {100*f.win.astype(float).mean():.0f} | monte +2% sans toucher la zone {100*z.miss.mean():.0f} | ni l un ni l autre {100*(~z["first"]&~z.miss).mean():.0f}')
