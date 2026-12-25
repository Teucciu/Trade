# la fourchette : quelle prévision de l'agitation donne les bandes les plus justes et les plus étroites ?
import numpy as np,pandas as pd,lightgbm as lgb,warnings;warnings.filterwarnings('ignore')
from sklearn.linear_model import Ridge;from sklearn.preprocessing import StandardScaler;from sklearn.pipeline import make_pipeline;from concurrent.futures import ProcessPoolExecutor
d=pd.read_pickle('d3h.pkl');yr=pd.to_datetime(d.t,unit='s').dt.year.values;t=d.t.values;QS=[.05,.1,.25,.75,.9,.95]
V=[c for c in d if c.startswith(('pk','rv','ph','se','sp'))];X0=d[V+['eth']].values;F=V+['eth','hs','hc','we']+[c for c in d if c[0] in 'mqv' and c[1:].isdigit()];ab=np.abs(d[[c for c in d if c[0]=='m' and c[1:].isdigit()]].values);X1=np.hstack([d[F].values,ab]).astype(np.float32);J=[1,3,6]
P1=dict(learning_rate=.03,num_leaves=16,min_data_in_leaf=600,feature_fraction=.4,bagging_fraction=.5,bagging_freq=1,lambda_l2=20,verbose=-1,num_threads=1)
def job(a):
    nm,y,j=a;c=pd.Timestamp(f'{y}-01-01').timestamp();tr=t<c-7*3600;te=yr==y;r=d[f'r{j}'].values;Y=d[f'y{j}'].values/100/np.sqrt(j)
    if nm=='24 h':s=d.pk288.values
    if nm=='6 h + 24 h + 7 j':s=.3*d.pk72+.4*d.pk288+.3*d.ph168;s=s.values
    if nm=='ridge sans heure':cl=[c for c in V if not c.startswith(('se','sp'))]+['eth'];s=make_pipeline(StandardScaler(),Ridge(30)).fit(d.loc[tr,cl],r[tr]).predict(d[cl])
    if nm.startswith('ridge') and nm!='ridge sans heure':
        w=.5**((c-t[tr])/86400/float(nm.split()[1])) if len(nm.split())>1 else np.ones(tr.sum());m=make_pipeline(StandardScaler(),Ridge(30)).fit(X0[tr],r[tr],ridge__sample_weight=w);s=m.predict(X0)
    if nm in('arbres','mélange'):s=lgb.train(P1|dict(objective='regression'),lgb.Dataset(X1[tr],r[tr]),300).predict(X1)
    if nm=='mélange':s=(s+make_pipeline(StandardScaler(),Ridge(30)).fit(X0[tr],r[tr]).predict(X0))/2
    if nm=='arbres directs':return nm,j,np.flatnonzero(te),np.stack([lgb.train(P1|dict(objective='quantile',alpha=q,learning_rate=.05,num_leaves=8),lgb.Dataset(X1[tr],(Y/np.exp(d.pk288.values))[tr]),150).predict(X1[te]) for q in QS],1)*np.exp(d.pk288.values[te])[:,None]
    k=np.quantile(Y[tr]/np.exp(s[tr]),QS);return nm,j,np.flatnonzero(te),np.exp(s[te])[:,None]*k
if __name__=='__main__':
    NM=['24 h','6 h + 24 h + 7 j','ridge sans heure','ridge','ridge 365','ridge 730','arbres','mélange','arbres directs'];R={}
    with ProcessPoolExecutor(4) as e:
        for nm,j,ix,P in e.map(job,[(n,y,j) for n in NM[::-1] for y in range(2022,2027) for j in J]):R.setdefault((nm,j),np.full((len(d),6),np.nan))[ix]=P
    pd.to_pickle(R,'v1.pkl');ok=yr>=2022;q=np.array(QS);lv=pd.qcut(d.pk288[ok],3,labels=False).values
    pb=lambda Y,P:np.maximum(q*(Y[:,None]-P),(q-1)*(Y[:,None]-P)).mean()
    for nm in NM:
        o=[]
        for j in J:
            Y=(d[f'y{j}'].values/100/np.sqrt(j))[ok];P=R[(nm,j)][ok];c8=(Y>P[:,1])&(Y<P[:,4]);c5=(Y>P[:,2])&(Y<P[:,3]);yy=yr[ok]
            o.append(f'{j} h perte {100*(pb(Y,P)/pb(Y,R[("24 h",j)][ok])-1):+.2f} % | 80→{100*c8.mean():.1f} ({" ".join(f"{100*c8[yy==y].mean():.0f}" for y in range(2022,2027))} ; calme/moyen/agité {" ".join(f"{100*c8[lv==k].mean():.0f}" for k in range(3))}) 50→{100*c5.mean():.1f} largeur {100*np.sqrt(j)*np.mean(P[:,4]-P[:,1]):.2f}')
        print(f'{nm:18s}','\n                   '.join(o),flush=True)
