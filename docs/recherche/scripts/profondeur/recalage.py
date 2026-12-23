from toucher import *;from sklearn.linear_model import LogisticRegression
q=pd.read_pickle('q.pkl').astype(float);lg=lambda p:np.log(np.clip(p,1,99)/(100-np.clip(p,1,99)))
q['sp']=q[['l','g','e']].std(axis=1);q['w']=1/q.groupby(['t','eth']).d.transform('size');ll=lambda y,p:-(y*np.log(np.clip(p,.01,.99))+(1-y)*np.log(1-np.clip(p,.01,.99)))
A=q[q.t<1704067200-4*86400];B=q[q.t>=1704067200]
def X(z,k): 
    c=[lg(z.p)]
    if 'sp' in k:c.append(z.sp)
    if '3' in k:c=[lg(z.l),lg(z.g),lg(z.e)]
    if 'fr' in k:c+=[np.log1p(z.p24),np.log1p(z.p72),lg(z.p)*np.log1p(z.p72)]
    if 'eth' in k:c+=[z.eth,z.eth*lg(z.p)]
    if 'h' in k:
        h=(z.t//3600)%24*np.pi/12;c+=[np.sin(h),np.cos(h)]
    return np.c_[tuple(c)]
print('Recalage appris sur une période, jugé sur l autre : gain de log-vraisemblance x1e4 (t par semaine), et réussite des 15 % meilleurs cas')
for k in (['p'],['sp'],['3'],['fr'],['eth'],['h'],['sp','fr','eth','h']):
    o=[]
    for tr,te,n in((B,A,'2020-23'),(A,B,'2024-26')):
        m=LogisticRegression(C=1).fit(X(tr,k),tr.y,sample_weight=tr.w);p=m.predict_proba(X(te,k))[:,1];g=(ll(te.y,te.p/100)-ll(te.y,p))*te.w;w=(te.t//604800).astype(int);S=np.bincount(w-w.min(),g);tt=S.sum()/np.sqrt((S**2).sum())
        top=lambda v:100*te.y[v>=np.quantile(v,.85)].mean();o.append(f'{n} {1e4*g.sum()/te.w.sum():+6.1f} (t {tt:+.1f}) meilleurs {top(te.p.values):.1f} -> {top(p):.1f}')
    print('+'.join(k).ljust(14),' | '.join(o))
print('Accord des 3 modeles, chance >= 80 : reel - annonce')
for n,z in(('2020-23',A),('2024-26',B)):
    z=z[z.p>=80];c=z.sp.quantile([.33,.67]).values
    for a,b,t in((-1,c[0],'d accord'),(c[0],c[1],'moyen'),(c[1],99,'pas d accord')):
        v=z[(z.sp>a)&(z.sp<=b)];print(n,t,len(v),f'reel {100*v.y.mean():.1f} annonce {v.p.mean():.1f} (+-{100*se(v.y.values,v.t.values):.1f})')
print('Attendre une confirmation apres le toucher de la zone 80 (24 h max) : meme but, +2 % net en 72 h depuis le prix paye')
for n,a,b in Y:
    R={c:[] for c in(0,.3,.5,1.,1.5)}
    for s in D:
        d=D[s];T,lo,hi,fm=d['T'],d['lo'],d['hi'],d['fm'];busy=0
        for t,x in zip(d['t'],d['x']):
            if not x or '80' not in x or not(a<=t<b) or t<busy: continue
            busy=t+86400;m,px,_,_=x['80'];j=np.searchsorted(T,t+m)
            if j+1200>len(T): continue
            for c in R:
                if c==0: R[c].append((t,fm[j+1]>=px*G,0.,True,px));continue
                mn=px;f=None
                for z in range(j,j+288):
                    if z>j and hi[z]>=mn*(1+c/100): f=(z,mn*(1+c/100));break
                    mn=min(mn,lo[z])
                if f: R[c].append((t,fm[f[0]+1]>=f[1]*G,(f[1]/px-1)*100,fm[f[0]+1]>=px*G,px))
    for c,r in R.items():
        r=np.array(r,float);print(n,'confirmation',c,'%',f'achats {len(r)} reussite {100*r[:,1].mean():.1f} (+-{100*se(r[:,1],r[:,0]):.1f}) prix paye {r[:,2].mean():+.2f} % contre la zone')
