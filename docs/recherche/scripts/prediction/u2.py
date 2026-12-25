# coefficients finaux de Direct.reach (up, dn) avec l'heure de la semaine → direct.js et sa fixture
import json,re,sys;from u1 import *
REPO=sys.argv[1];G=data(seed=11,rep=6);F,x,T,se,pa,up,dn,t=G;A=design(F,x,T,se,pa);W={k:[float(f'{v:.6g}') for v in fit(A,y)] for k,y in(('up',up),('dn',dn))}
s=open(REPO+'/direct.js').read()
for k in W:s,n=re.subn(r'(\n    '+k+r': )\[[^\]]*\]',lambda m:m[1]+json.dumps(W[k]),s,count=1);assert n==1
open(REPO+'/direct.js','w').write(s)
fx=json.load(open(REPO+'/tests/fixtures/direct.json'));b=pd.DataFrame(fx['h1'],columns=['t','o','h','l','c','v']);Z=state(b,1.).values[-1:];assert np.allclose(Z[0],fx['state'],atol=1e-6)
wk=np.array(json.load(open('model.json'))['week'][1]);tt=int(b.t.iloc[-1]);now=(tt//3600+72)%168;at=lambda i:wk[(now+i)%168];C=[]
p_=np.array([[.5*np.log(np.mean([at(-1-q) for q in range(w)])) for w in(3,6)]])
for u,T_,e_,_,_,ra,fa in fx['cases']:
    q=lambda k:round(float(P(np.array(W[k]),design(Z,np.array([float(u)]),np.array([float(T_)]),np.array([.5*np.log(np.mean([at(i) for i in range(T_)]))]),p_))[0])*100,6);C.append([u,T_,e_,q('up'),q('dn'),ra,fa]);print(u,T_,'avant/après voir git diff',C[-1])
fx['cases']=C;json.dump(fx,open(REPO+'/tests/fixtures/direct.json','w'),separators=(',',':'))
