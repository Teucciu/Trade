from toucher import *
g=np.arange(0,10.01,.25);lg=lambda p:np.log(p/(100-p));sg=lambda z:100/(1+np.exp(-z));CUT=1704067200
def zones(d,b,th):
    c=d['c'] if b is None else sg(lg(np.clip(d['c'],.5,99.5))+np.where(d['t']<CUT,b[0],b[1])[:,None]*np.maximum(0,GR-3))
    n=len(c);z=np.full(n,np.nan);ch=np.full(n,np.nan)
    for i in range(n):
        y=np.interp(g,GR,c[i]);k=np.flatnonzero(y>=th)
        if len(k):z[i]=g[k[0]];ch[i]=y[k[0]]
    return z,ch
for th in(80,75):
  print('=== seuil',th);R=[]
  for s in D:
    d=D[s];z0,_=zones(d,None,th)
    for nm,b in(('croise',(.151,.238)),('b=0.12',(.12,.12))):
        z1,c1=zones(d,b,th);T,lo,fm=d['T'],d['lo'],d['fm'];j0=np.searchsorted(T,d['t'])
        for i in range(len(z1)):
            if not np.isfinite(z1[i]):continue
            new=0 if (np.isfinite(z0[i]) and z0[i]==z1[i]) else 1 if np.isfinite(z0[i]) else 2
            lv=d['o'][i]*(1-z1[i]/100);j=j0[i];w=lo[j:j+72];k=np.flatnonzero(w<=lv);
            hitH=len(k)>0
            R.append((nm,s,d['t'][i],new,z1[i],c1[i],hitH,fm[j+k[0]+1]>=lv*G if hitH and j+k[0]+1<len(fm) else np.nan))
  q=pd.DataFrame(R,columns='v s t new d c hit y'.split())
  for nm in('croise','b=0.12'):
    for n,a,b in Y:
        for w,l in((0,'inchangee'),(1,'remontee'),(2,'nouvelle')):
            z=q[(q.v==nm)&(q.t>=a)&(q.t<b)&(q.new==w)];h=z[z.hit].copy();h['y']=h.y.astype(float);h=h.dropna(subset=['y']);h['b']=h.t//21600;u=h.groupby(['b','s']).first().reset_index()
            if len(u)>5:print(nm,n,l.ljust(10),f'heures {len(z)} a -{z.d.mean():.1f} % en moyenne, touchee sous 6 h {100*z.hit.mean():.1f} % | annonce {u.c.mean():.1f} reel {100*u.y.mean():.1f} +-{100*se(u.y.values,u.t.values):.1f} ({len(u)} cas, {(u.t//604800).nunique()} semaines)')
