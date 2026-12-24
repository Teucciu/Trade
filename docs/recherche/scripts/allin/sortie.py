# quand vendre : objectif qui baisse avec le temps, prise de gain anticipée ; ALL IN, zones >= 80 %, jamais à perte ; périodes de 180 j
import sys;sys.argv=['x'];from cible import *;from concurrent.futures import ProcessPoolExecutor
arr=[(X[s]['o'],X[s]['h'],X[s]['l'],X[s]['c'],X[s]['z']) for s in('BTC','ETH')];O=np.array([a[0] for a in arr]);Hh=np.array([a[1] for a in arr]);Ll=np.array([a[2] for a in arr]);Cc=np.array([a[3] for a in arr]);Zz=np.array([a[4] for a in arr]);F2=.999**2
@nb.njit
def sim(a,b,sch,O,Hh,Ll,Cc,Zz):  # sch[h] : objectif net (%) h heures après l'achat (dernier = ensuite)
    s=-1;f=0.;k0=0;g=0.;n=0;held=0
    for k in range(a,b):
        if s>=0:
            u=sch[min(k-k0,len(sch)-1)];p=f*(1+u/100)/F2;held+=1
            if Hh[s,k]>=p:
                v=max(p,O[s,k]);g+=v/f*F2-1;n+=1;s=-1
            continue
        for q in range(2):
            z=Zz[q,k]
            if z==z and Ll[q,k]<=O[q,k]*(1-z/100):
                s=q;f=O[q,k]*(1-z/100);k0=k
                if Cc[q,k]>=f*(1+sch[0]/100)/F2:g+=sch[0]/100;n+=1;s=-1
                break
    m=0.
    if s>=0:m=Cc[s,b-1]/f*F2-1
    return g*5000,m*5000,n,held/24
def sc(*p):
    v=np.zeros(24*60);
    for h,u in p:v[h:]=u
    return v
def lin(a,b,h):x=np.full(24*60,float(b));x[:h]=np.linspace(a,b,h);return x
PL={'+2 % toujours (app)':sc((0,2)),'+3 % toujours':sc((0,3)),'2 puis 1,5 après 24 h':sc((0,2),(24,1.5)),'2 puis 1 après 24 h':sc((0,2),(24,1)),'2 puis 1,5 après 48 h':sc((0,2),(48,1.5)),'2 puis 1 après 48 h':sc((0,2),(48,1)),'2 puis 1 après 72 h':sc((0,2),(72,1)),'2 puis 0,5 après 72 h':sc((0,2),(72,.5)),'2 puis 1 après 7 j':sc((0,2),(168,1)),'2 puis 0,2 après 7 j':sc((0,2),(168,.2)),'2 puis 0,2 après 14 j':sc((0,2),(336,.2)),'3 puis 2 après 24 h':sc((0,3),(24,2)),'3 puis 1 après 48 h':sc((0,3),(48,1)),'4 puis 2 après 24 h':sc((0,4),(24,2)),'2,5 puis 1,5 après 24 h':sc((0,2.5),(24,1.5)),'2 vers 0,5 en 7 j':lin(2,.5,168),'3 vers 0,5 en 7 j':lin(3,.5,168),'2 puis 3 après 24 h':sc((0,2),(24,3)),'1 puis 2 après 24 h':sc((0,1),(24,2))}
PER=(('2020-07-01','2024-01-01'),('2024-01-01','2026-12-15'))
def P_(v):
    r=[]
    for lo,hi in PER:
        st=np.arange(pd.Timestamp(lo).timestamp(),pd.Timestamp(hi).timestamp()-180*86400,10*86400);r.append(np.array([sim(*np.searchsorted(T,[x,x+180*86400]),v,O,Hh,Ll,Cc,Zz) for x in st]))
    return r
if __name__=='__main__':
    base=P_(PL['+2 % toujours (app)']);print('par 180 j, 5 000 € : gain total (encaissé + position en cours) | écart avec l app, t (blocs de 180 j) | ventes | part de temps investi | 10 % pires')
    for n,v in PL.items():
        r=P_(v);o=[]
        for x,b in zip(r,base):
            a,c=x[:,0]+x[:,1],b[:,0]+b[:,1];d=a-c;nb_=max(2,len(d)/18);o.append(f'{a.mean():+6.0f} ({x[:,0].mean():+5.0f} enc.) {d.mean():+5.0f} t{d.mean()/(d.std()/np.sqrt(nb_)+1e-9):+.1f} | {x[:,2].mean():4.1f} | {100*x[:,3].mean()/180:2.0f} % | {np.quantile(a,.1):+6.0f}')
        print(f'{n:26s}',' || '.join(o))
