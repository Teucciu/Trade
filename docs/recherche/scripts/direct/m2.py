# Sur les paliers réellement achetés par la stratégie : P(vente atteinte avant l'échéance) annoncée heure par heure contre réalité ; et décisions tirées de ce %
import sys;from m1 import *;import json
os.chdir('../r13');sys.path.insert(0,'../r13');from t4 import lev,X as XX
GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0];LVV={s:lev((GR,P),s,.77)[0] for s in XX};os.chdir('../r14');WM=pickle.load(open('data/m1.pkl','rb'));K=1.02/.999**2
def prob(kind,F,x,T,t,y=None):
    out=np.full(len(x),np.nan);yr=pd.to_datetime(t,unit='s').year.values.clip(2021)
    for q in np.unique(yr): m=yr==q;out[m]=sg(WM[kind,q],design(F[m],x[m],T[m],None if y is None else y[m]))
    return out
def tr(s,k0,k1,rule=None,F=None):   # rejoue ; rule(palier, i, p) -> vendre au prix d'ouverture ?
    o,h,l,c,t=[XX[s][k] for k in('open','high','low','close','t')];lv=LVV[s];H=[];L=[];R=[]
    for i in range(k0,k1):
        for q in H[:]:
            if i<=q[1]: continue
            E=q[0]*K;late=i-q[1]>=168
            if late or h[i]>=E: ex=o[i] if late or o[i]>=E else E;R.append((q[1],i,q[0],ex/q[0]*.999**2-1));H.remove(q);continue
            L.append((q[1],i,q[0]))
            if rule is not None and rule[i] is not None and rule[i](q,i,o[i]): R.append((q[1],i,q[0],o[i]/q[0]*.999**2-1));H.remove(q)
        if not H and not np.isnan(lv[i]) and l[i]<=lv[i]: H.append((min(o[i],lv[i]),i))
        while 0<len(H)<3:
            nx=min(q[0] for q in H)*.98
            if l[i]>nx: break
            H.append((min(o[i],nx),i))
    return R,L
A=[];FS={}
for s in('BTC','ETH'):
    b=bars(load(s),12);F=state(b,1.*(s=='ETH'));F.index=b.t.values;FS[s]=F.reindex(XX[s]['t']).values;k0=np.searchsorted(XX[s]['t'],YR(2021));R,L=tr(s,k0,len(XX[s]['t'])-1);D={(a,e):(j,r) for a,j,e,r in R}
    L=[(a,i,e,*D[a,e]) for a,i,e in L if (a,e) in D];L=np.array(L);o=XX[s]['open'];i=L[:,1].astype(int);x=(L[:,2]*K/o[i]-1)*100;ok=x>.02;L,i,x=L[ok],i[ok],x[ok];T=168-(i-L[:,0]);p=prob('up',FS[s][i],x,T,XX[s]['t'][i]);y=(L[:,4]>.0199)*1;A.append(pd.DataFrame(dict(p=p,y=y,t=XX[s]['t'][i],T=T,x=x,r=L[:,4]*100,now=(o[i]/L[:,2]*.999**2-1)*100,age=i-L[:,0],id=L[:,0]+(s=='ETH')*1e7+L[:,2]/1e6)))
A=pd.concat(A);print('manquants',int(A.p.isna().sum()),'sur',len(A));A=A.dropna();A.to_pickle('data/m2.pkl')
for nm,z in(('2021-23',A.t<YR(2024)),('2024-26',A.t>=YR(2024))):
    q=A[z];print(nm,'heures',len(q),'paliers',q.id.nunique(),'AUC',round(auc(q.y,q.p),3),'|',' '.join(f'{100*g.p.mean():.0f}→{100*g.y.mean():.0f}({g.id.nunique()})' for _,g in q.groupby((q.p*10).astype(int).clip(0,9))))
    print('   garder jusqu’au bout moins vendre maintenant, en % par palier :',' '.join(f'{int(k*10)}0s {(g.r-g.now).mean():+.2f}' for k,g in q.groupby((q.p*10).astype(int).clip(0,9)/10)))
    f=q[q.age==1];print('   1 h après l’achat : annoncé',round(100*f.p.mean()),'réel',round(100*f.y.mean()))
