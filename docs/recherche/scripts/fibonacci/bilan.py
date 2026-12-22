import json,sys,warnings,numpy as np
warnings.filterwarnings('ignore');XS=sys.argv[1:]
F=[(23.6,'23,6'),(38.2,'38,2'),(50,'50'),(61.8,'61,8'),(78.6,'78,6')];NM=['+2 % net en 72 h','+1 % avant -1 %','monte de 10 % du mouvement avant de baisser','repli arrete la (nouveau sommet)']
def at(n,y,f): # taux au niveau f (moyenne des 2 points de grille)
    k=int(f);w=f-k;return (1-w)*y[:,k].sum()/n[:,k].sum()+w*y[:,k+1].sum()/n[:,k+1].sum()
def bump(n,y,f):return 100*(at(n,y,f)-np.mean([at(n,y,f+d) for d in(-7,-6,-5,-4,4,5,6,7)]))
for X in XS:
  D=[m for s in('BTC','ETH') for m in json.load(open(f'f-{s}-{X}.json'))]
  for v in range(4):
    for per,a,b in(('2020-23',0,1704067200),('2024-26',1704067200,9e9)):
        E=[m for m in D if a<=m['t']<b];n=np.array([m['n'][v] for m in E],float);y=np.array([m['y'][v] for m in E],float)
        g=np.arange(18,88);pl=np.array([bump(n,y,x) for x in g if min(abs(x-f[0]) for f in F)>1.6]);out=[]
        # jackknife par blocs de 28 jours (BTC et ETH ensemble)
        ks=np.array([int(m['t']//(28*86400)) for m in E]);U=np.unique(ks);G=len(U)
        for f,nm in F:
            z=bump(n,y,f);J=np.array([bump(n[ks!=u],y[ks!=u],f) for u in U]);se=np.sqrt((G-1)/G*((J-J.mean())**2).sum());out.append(f'{nm}: {100*at(n,y,f):.0f}% ({z:+.1f}, t {z/se:+.1f})')
        print(f'X{X} {NM[v][:28]:28s} {per} n50={int(n[:,50].sum()):5d} |',' | '.join(out),f'| faux niveaux : ecart type {pl.std():.1f}, max {pl.max():+.1f}')
print('--- en plus de la chance de l app (reel - annonce, points)')
for X in XS:
    R=np.array([r for s in('BTC','ETH') for r in json.load(open(f'g-{s}-{X}.json'))]);
    for per,a,b in(('2020-23',0,1704067200),('2024-26',1704067200,9e9)):
        q=R[(R[:,0]>=a)&(R[:,0]<b)];e=q[:,2]*100-q[:,3]
        def st(m):
            w=(q[m,0]//604800).astype(int);x=e[m]-e.mean();s=np.bincount(w-w.min(),x);return f'{x.mean():+.1f} (t {x.sum()/np.sqrt((s**2).sum()):+.1f}, n {m.sum()})'
        near=np.min([abs(q[:,1]-f[0]) for f in F],0)<=1.5;gold=(q[:,1]>=48)&(q[:,1]<=66);pl=np.min([abs(q[:,1]-f) for f in(30,44,56,70,86)],0)<=1.5
        print(f'X{X}',per,'pres d un Fibo',st(near),'| zone 50-65',st(gold),'| faux niveaux',st(pl))
