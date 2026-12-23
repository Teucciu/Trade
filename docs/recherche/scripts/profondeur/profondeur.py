import warnings;warnings.filterwarnings('ignore')
from toucher import *;from scipy.optimize import minimize
q=pd.read_pickle('q.pkl').astype(float);lg=lambda p:np.log(np.clip(p,1,99)/(100-np.clip(p,1,99)));S=lambda z:1/(1+np.exp(-z));ll=lambda y,p:-(y*np.log(np.clip(p,.005,.995))+(1-y)*np.log(1-np.clip(p,.005,.995)))
q['w']=1/q.groupby(['d','eth']).t.transform('size') # poids égal par profondeur, sans regarder la suite
CUT=1704067200;A=q[q.t<CUT-4*86400];B=q[q.t>=CUT]
F={'pente+const':lambda z:np.c_[np.ones(len(z)),lg(z.p)],'profondeur >2%':lambda z:np.c_[np.maximum(0,z.d-2)],'profondeur >3%':lambda z:np.c_[np.maximum(0,z.d-3)],'profondeur >4%':lambda z:np.c_[np.maximum(0,z.d-4)],'log(1+d)':lambda z:np.c_[np.log1p(z.d)]}
def fit(z,X):
    x=X(z);o=lg(z.p).values if 'ones' not in X.__code__.co_names else 0;f=lambda b:(ll(z.y.values,S(o+x@b))).mean()+1e-6*(b@b);b0=np.zeros(x.shape[1]);
    if x.shape[1]==2:b0[1]=1
    return minimize(f,b0,method='BFGS').x
def app(z,X,b): return S((lg(z.p).values if 'ones' not in X.__code__.co_names else 0)+X(z)@b)
if __name__=='__main__':
  for k,X in F.items():
    o=[]
    for tr,te,n in((B,A,'2020-23'),(A,B,'2024-26')):
        b=fit(tr,X);p=app(te,X,b);r=[]
        for nm,m in(('tout',te.d>=0),('d>=3',te.d>=3),('d>=4',te.d>=4)):
            g=(ll(te.y,te.p/100)-ll(te.y,p))[m];w=(te.t[m]//604800).astype(int);s=np.bincount(w-w.min(),g);r.append(f'{nm} {1e4*g.mean():+.0f} (t {s.sum()/np.sqrt((s**2).sum()):+.1f})')
        o.append(n+' b '+str(b.round(3))+' '+', '.join(r))
    print(k.ljust(16),' | '.join(o))
  print('Écart réel - annoncé par profondeur (une fois par 6 h au plus par crypto et profondeur), erreur par semaine')
  for n,z in(('2020-23',A),('2024-26',B)):
    for dd in GR[GR>=2.5]:
        v=z[z.d==dd].copy();v['b']=v.t//21600;v=v.groupby(['b','eth']).first().reset_index();e=v.y*100-v.p;sm=(v.t//604800).nunique();print(n,f'{dd:g} % n {len(v)} semaines {sm} annonce {v.p.mean():.1f} reel {100*v.y.mean():.1f} ecart {e.mean():+.1f} +-{se(e.values,v.t.values):.1f}')
