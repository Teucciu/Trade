# un départ chaque mois, 1 an chacun : le hasard d'un seul achat bloqué pèse moins ; seuil fixe, ou souple selon l'état du marché
import sys;sys.path.insert(0,'../objectif');from m5 import *;import m5 as MM
SC=['8h 12h 16h 20h 24h','chaque heure'];ST=[]
def ini6():
    global ST;ini5();T5,O,H,L,C,Z,hr,ag,bu=n1.D;c=pd.DataFrame(np.log(C.T));v=c.diff().rolling(288*14).std().shift(1);md=v.rolling(288*365,min_periods=288*60).median();r7=(c.diff(288*7)).shift(1);hi=pd.DataFrame(H.T).rolling(288*60,min_periods=288).max().shift(1)
    ST={'':np.zeros_like(bu),'haussier':bu,'calme':(v<md).values.T,'haussier et calme':bu&(v<md).values.T,'haussier ou calme':bu|(v<md).values.T,'à moins de 15 % du sommet de 60 j':(C/hi.values.T>.85),'BTC haussier':np.stack([bu[0],bu[0]])}
def jd(c):
    sc,a,b,st,sh,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;ZX=MM.ZX;s_=ST[st];s_=np.roll(s_,sh*288,1) if sh else s_
    pk=lambda x:np.where(s_,ZX[:,max(0,min(18,a-74+x))],ZX[:,max(0,min(18,b-74+x))]);z0,z1,z2=pk(0),pk(-4),pk(4);ok=ag|bu;hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1;lk=looks(T5,hr,hs,sd,.15);o=[]
    for w in W[sd%2::2]:
        i,j=np.searchsorted(T5,[w.timestamp(),(w+pd.DateOffset(years=1)).timestamp()]);cv,R,v,x,_=s4(O[:,i:j],H[:,i:j],L[:,i:j],C[:,i:j],z0[:,i:j],z1[:,i:j],z2[:,i:j],ok[:,i:j],lk[i:j],np.zeros(j-i,np.int64),1);o.append((cv[-1],R[0],v,x))
    return np.array(o)
def go(CF,ND,w=4):
    with ProcessPoolExecutor(w,initializer=ini6) as e:R=list(e.map(jd,[c+(d,) for c in CF for d in range(ND)],chunksize=ND))
    out={}
    for i,c in enumerate(CF):
        X=np.full((len(W),4),np.nan);X[0::2]=np.mean(R[ND*i:ND*i+ND:2],0);X[1::2]=np.mean(R[ND*i+1:ND*i+ND:2],0);out[c]=X
    return out
def show(out):
    for c,X in out.items():
        x=100*X[:,0]/12;nm=f'{c[0]:19s} '+(f'{c[1]} % si {c[3]}, sinon {c[2]} %' if c[3] else f'{c[2]} %')+(f' (décalé {c[4]} j)' if c[4] else '')
        print(f'{nm:74s} par mois {x.mean():+.2f} | départs 2020-22 {x[wy<2023].mean():+.2f} | 2023-25 {x[wy>=2023].mean():+.2f} | 7 pires {np.sort(x)[:7].mean():+.2f} | encaissé {100*X[:,1].mean()/12:.2f} | ventes/an {X[:,2].mean():4.1f} | placé {100*X[:,3].mean():2.0f} %',flush=True)
if __name__=='__main__':
    n1.TH[:]=[84.];m=sys.argv[1];ND=int(sys.argv[2])
    if m=='a':show(go([(s,0,b,'',0) for s in SC for b in range(78,88)],ND))
    if m=='b':show(go([(s,a,b,st,0) for s in SC[:1] for st in ('haussier','calme','haussier et calme','haussier ou calme','à moins de 15 % du sommet de 60 j','BTC haussier') for a,b in((80,84),(81,84),(82,84),(82,85))],ND))
