# Export : up, dn (toucher dans le temps) ; race / fall : un seul modèle à 3 issues (monte d'abord, descend d'abord, ni l'un ni l'autre en 72 h). Points de contrôle pour les tests JS
from m1 import *
D=pickle.load(open('data/m1d.pkl','rb'));g=np.random.default_rng(1);F=[]
for s in('BTC','ETH'):
    d=load(s);b=bars(d,12);Fs=state(b,1.*(s=='ETH'));i5=np.searchsorted(d['t'],b.t.values);ok=np.where((np.arange(len(b))>760)&(i5+2016<len(d['t'])))[0][::2];U,Dn=hit(d['o'],d['h'],d['l'],i5[ok],LV,2016);n=len(ok);k=np.arange(n)
    for r in range(2):
        a=g.integers(0,len(LV),n);q=g.integers(0,len(LV),n);u,w=U[k,a],Dn[k,q];y=np.where((u<w)&(u<864),1,np.where((w<=u)&(w<864),2,0));F.append((Fs.values[ok],LV[a],np.full(n,72),LV[q],y,b.t.values[ok]))
X,x,T,e,Y,t=[np.concatenate([f[j] for f in F]) for j in range(6)]
NE=[0,1,2,3,4,5]   # agitation seulement : élan, tendance, heure n'aident pas à savoir ce qui vient d'abord (m4.py)
def neu(X): Z=np.zeros_like(X);Z[:,NE]=X[:,NE];return Z
def fit3(A,y):   # une colonne constante (72 h) recevait un coefficient énorme, faussé par l'arrondi : elle est ignorée
    m,s=A.mean(0),A.std(0);m,s=np.where(s<1e-6,0,m),np.where(s<1e-6,np.inf,s);h=LogisticRegression(C=.02,max_iter=400).fit((A-m)/s,y);k=h.coef_/s;i=h.intercept_-(k*m).sum(1);return [np.r_[i[j]-i[0],k[j]-k[0]] for j in(1,2)]
def p3_(W,A): a,b=[np.exp(np.clip(w[0]+A@w[1:],-40,40)) for w in W];return a/(1+a+b),b/(1+a+b)
def p3(W,X,u,T,d):   # symétrique : monter de u avant −d = descendre de u avant +d
    a,b=p3_(W,design(X,u,T,d));c,e_=p3_(W,design(X,d,T,u));return (a+e_)/2,(b+c)/2
for y in(2022,2023,2024,2025,2026):
    tr=t<YR(y)-80*3600;te=(t>=YR(y))&(t<YR(y+1));r,f=p3(fit3(design(neu(X[tr]),x[tr],T[tr],e[tr]),Y[tr]),neu(X[te]),x[te],T[te],e[te]);ro,fo=p3_(fit3(design(X[tr],x[tr],T[tr],e[tr]),Y[tr]),design(X[te],x[te],T[te],e[te]));print(y,'brier',round(((r-(Y[te]==1))**2).mean(),4),'avant',round(((ro-(Y[te]==1))**2).mean(),4))
    for nm,p,c in(('monte',r,1),('descend',f,2)): v=(Y[te]==c)*1;print(y,f'{nm:8s}',round(auc(v,p),3),' '.join(f'{100*p[m].mean():.0f}→{100*v[m].mean():.0f}' for q in range(10) for m in[(p*10).astype(int).clip(0,9)==q]))
W={k:fit(design(D[k][0],D[k][1],D[k][2]),D[k][4]) for k in('up','dn')};W['race'],W['fall']=fit3(design(neu(X),x,T,e),Y);W={k:[float(f'{v:.6g}') for v in w] for k,w in W.items()};json.dump(W,open('data/live.json','w'),separators=(',',':'))
r=np.random.default_rng(5);n=760;c=np.r_[1500,1500*np.exp(np.cumsum(r.normal(0,.006,n-1)))];o=np.r_[1500,c[:-1]];h=np.maximum(o,c)*(1+r.random(n)*.004);l=np.minimum(o,c)*(1-r.random(n)*.004);v=50+r.random(n)*100;b=pd.DataFrame({k:np.round(q,3) for k,q in dict(o=o,h=h,l=l,c=c,v=v).items()});b['t']=1.79e9//86400*86400+3600*np.arange(n)
Z=state(b,1.).values[-1:];w={k:np.array(q) for k,q in W.items()};C=[]
for u,T_,e_ in((.5,24,1),(2,24,2),(2,72,2),(4,168,3),(1,6,4),(8,120,1.5)):
    q=lambda k:round(float(sg(w[k],design(Z,np.array([u]),np.array([T_])))[0])*100,6);ra,fa=p3([w['race'],w['fall']],neu(Z),np.array([float(u)]),np.array([72]),np.array([float(e_)]));C.append([u,T_,e_,q('up'),q('dn'),round(100*float(ra[0]),6),round(100*float(fa[0]),6)])
json.dump(dict(h1=b[['t','o','h','l','c','v']].values.tolist(),state=[round(float(q),8) for q in Z[0]],cases=C),open('/home/user/Trade/tests/fixtures/direct.json','w'),separators=(',',':'));print(C)
