# même recette, apprise seulement avant le 11 oct. 2026 : vrai test hors échantillon sur les prix OKX
import gen,json;from gen import *
C=pd.Timestamp('2026-10-11').timestamp()-7*3600
t=b.t.values;P=pd.read_pickle('m1.pkl')[('tout','L1')];PR=pd.read_pickle('prof.pkl');tr=t<C;oos=(yr>=2022)&tr;K,U,V=[],[],[]
for j in range(1,7):
    X=b[VF+[f'se{j}']].values;r=b[f'r{j}'].values;A=np.abs(Yb[:,j-1])/np.sqrt(j);s=np.full(len(b),np.nan)
    for y in range(2024,2027):q=t<pd.Timestamp(f'{y}-01-01').timestamp()-7*3600;w,c=ridge(X[q],r[q]);s[yr==y]=X[yr==y]@w+c
    K.append([g5(q) for q in np.quantile((A/np.exp(s))[(yr>=2024)&tr],[.5,.8])]);w,c=ridge(X[tr],r[tr]);V.append([g5(x) for x in w]+[g5(c)]);L=LogisticRegression(C=1e6).fit(P[oos,j-1:j],Yb[oos,j-1]>0);U.append([g5(L.intercept_[0]),g5(L.coef_[0,0])])
q=d.t.values<C;m=lgb.train(PB|dict(objective='regression_l1',num_threads=4),lgb.Dataset(np.column_stack([d[F].values,hz]).astype(np.float32)[q],Z[q]),200)
open('cut/forecast-model.js','w').write('module.exports='+json.dumps(dict(f=F+['h'],trees=flat(m),v=VF+['se'],vol=V,k=K,up=U,week=[[g5(x) for x in PR[s][-13]] for s in('BTC','ETH')])))
