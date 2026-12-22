# Les méthodes nouvelles améliorent-elles la zone ? v24 (56 variables) contre v24 + familles nouvelles ; même découpage, mêmes seuils
import sys,os;H0=os.getcwd();os.chdir('../r13');sys.path.insert(0,'.')
import importlib.util as iu
def imp(nm,p): s=iu.spec_from_file_location(nm,p);m=iu.module_from_spec(s);sys.modules[nm]=m;s.loader.exec_module(m);return m
import t12;from t12 import *
sys.path.append(H0);f5=imp('f5',H0+'/f.py');NEW={}
def extra(s):
    os.chdir(H0);d=f5.load(s);k=12;g=(d['t']//3600).astype(int);x=pd.DataFrame({q:d[q] for q in('t','o','h','l','c','v','tb')}).groupby(g).agg(o=('o','first'),h=('h','max'),l=('l','min'),c=('c','last'),v=('v','sum'),tb=('tb','sum'));x.index=x.index*3600
    sys.path.insert(0,H0);sp=iu.spec_from_file_location('h1',H0+'/h1.py');sys.modules['f']=f5;h1=iu.module_from_spec(sp);sys.modules['h1']=h1;sp.loader.exec_module(h1);h2=imp('h2',H0+'/h2.py');os.chdir('../r13')
    o,h,l,c,v=x.o,x.h,x.l,x.c,x.v;r=np.log(c).diff();sd=r.rolling(168).std();F={}
    dl=2*x.tb-v
    for w in(1,4,24,168): F[f'flux{w}']=dl.rolling(w).sum()/v.rolling(w).sum()
    F['fluxdiv']=F['flux24']/.03-np.log(c/c.shift(24))/(sd*24**.5)
    for w in(24,96):
        z=lambda W:np.log(c/c.shift(W));F[f'vr{w}']=r.rolling(w//4).sum().rolling(w*7).var()/((w//4)*r.rolling(w*7).var())
    X_=np.log(c)
    for w in(100,300): mx,my=X_.shift(1).rolling(w).mean(),X_.rolling(w).mean();b=((X_*X_.shift(1)).rolling(w).mean()-mx*my)/X_.shift(1).rolling(w).var(ddof=0);F[f'ou_hl{w}']=np.log(np.log(2)/(-np.log(b.clip(.01,.9999))));F[f'ou_z{w}']=(X_-my)/X_.rolling(w).std()
    a,b=h2.kal(X_.values);F['kal']=pd.Series(b,x.index)/sd;F['kale']=(X_-a)/sd
    u=(r>0).astype(float).rolling(48).mean().clip(.01,.99);F['ent']=-(u*np.log2(u)+(1-u)*np.log2(1-u))
    vz=v/v.rolling(200).mean();L=l.shift(1).rolling(60).min();H=h.shift(1).rolling(60).max();sp_=((l<L)&(c>L)).astype(float);F['wy_spring']=sp_.rolling(24).sum();F['wy_eff']=((vz>2)&((c-o).abs()<.3*(h-l).rolling(14).mean())).astype(float).rolling(24).sum();F['wy_range']=(H-L)/c/sd;F['climax']=((vz>3)&(c<o)).astype(float).rolling(12).sum()
    b4=(h.shift(1).rolling(200).max());F['brk']=((c>b4)&(vz>1.5)).astype(float).rolling(48).sum()
    for w in(168,720): ih=h.rolling(w).apply(np.argmax,raw=True,engine='numba');il=l.rolling(w).apply(np.argmin,raw=True,engine='numba');hh,ll=h.rolling(w).max(),l.rolling(w).min();F[f'fibo{w}']=np.where(il<ih,(hh-c)/(hh-ll),-(c-ll)/(hh-ll))
    A,B,Cx,Dx=f5.sr(h.values,l.values,o.values,12,40);sr=pd.DataFrame(dict(su=A,sd_=B,cu=Cx,cd=Dx),index=x.index);E=pd.DataFrame(F,index=x.index).shift(1)
    for q in sr: E[q]=sr[q]
    return E.replace([np.inf,-np.inf],np.nan)
FAMN=dict(flux=['flux1','flux4','flux24','flux168','fluxdiv'],maths=['vr24','vr96','ou_hl100','ou_z100','ou_hl300','ou_z300','kal','kale','ent'],wyckoff=['wy_spring','wy_eff','wy_range','climax','brk'],niveaux=['fibo168','fibo720','su','sd_','cu','cd'])
def gb(a):
    nm,fs,q,seed=a;A=TR[6];E=cuts();tr=A[A.t<E[q]-80*3600];w=1/tr.groupby('d').y.transform('size');w/=w.mean()
    m=lgb.LGBMClassifier(n_estimators=250,learning_rate=.03,num_leaves=8,min_child_samples=800,subsample=.6,subsample_freq=1,colsample_bytree=.35,reg_lambda=30,verbose=-1,n_jobs=1,random_state=seed).fit(tr[fs],tr.y,sample_weight=w);out=[]
    for s in FULL: t=O[s]['d'].time.values;z=np.where((t>=E[q])&(t<E[q+1]))[0];out.append((s,z,np.column_stack([m.predict_proba(depth(FULL[s].iloc[z],d)[fs])[:,1] for d in GR])))
    return nm,seed,out
if __name__=='__main__':
    init();redef()
    for s in FULL:
        E=extra(s).reindex(O[s]['d'].time.values)
        for k in E: FULL[s][k]=E[k].values
    TR[6]=rows12(6);al=sum(FAMN.values(),[]);SETS={'v24':FS_,**{k:FS_+f for k,f in FAMN.items()},'tout':FS_+al};SEL=sys.argv[1].split(',') if len(sys.argv)>1 else SETS;A=TR[6];PP={}
    with ProcessPoolExecutor(4) as ex:
        for nm,sd,out in ex.map(gb,[(n,SETS[n],q,sd) for n in SEL for sd in(1,2) for q in range(14)]):
            for s,z,p in out: PP.setdefault(nm,{}).setdefault(s,np.zeros((len(O[s]['d']),len(GR))))[z]+=p/2
    base=pickle.load(open('data/v24P.pkl','rb'))[0];pickle.dump(PP,open(H0+'/data/k1.pkl','wb'))
    for nm in SEL:
        R=[]
        for s in FULL: PP[nm][s][PP[nm][s]==0]=np.nan;B=A[A.sy==s];i=np.searchsorted(O[s]['d'].time.values,B.t.values);R.append(pd.DataFrame(dict(p=PP[nm][s][i,np.searchsorted(GR,B.d.values)],y=B.y.values,t=B.t.values)))
        R=pd.concat(R).dropna();z=R.t>1.704e9;print(nm,'AUC',round(auc(R.y[~z],R.p[~z]),4),round(auc(R.y[z],R.p[z]),4),flush=True)
    # mélange complet : 2/3 du mélange v24 (les deux logistiques) approché par v24P ; remplacement des arbres seulement
    with ProcessPoolExecutor(4) as ex:
        J=[(th,{s:base[s]+(PP[nm][s]-PP['v24'][s])*w for s in FULL}) for nm in SEL if nm!='v24' for w in(1/3,1) for th in(.77,)];print('v24 app',sh((.77,base)))
        for (nm,w),r in zip([(n,w) for n in SEL if n!='v24' for w in(1/3,1)],ex.map(sh,J)): print(nm,round(w,2),r,flush=True)
