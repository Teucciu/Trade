# modèle final (2020 → déc. 2026) → forecast-model.js ; calage des bandes et de la chance de hausse sur les prévisions hors échantillon
import numpy as np,pandas as pd,lightgbm as lgb,json,warnings,sys;warnings.filterwarnings('ignore')
from sklearn.linear_model import Ridge,LogisticRegression
from m1 import d,b,FS,PB,Z,hz,Yb,yr
F=FS['tout'];VF=[c for c in d if c.startswith(('pk','rv','ph','sp'))]+['eth']
g5=lambda x:float(f'{x:.5g}')
def ridge(X,y,l=30):
    m,s=X.mean(0),X.std(0)+1e-9;Q=(X-m)/s;w=np.linalg.solve(Q.T@Q+l*np.eye(Q.shape[1]),Q.T@(y-y.mean()))/s;return w,y.mean()-m@w
def flat(m):
    T=[]
    for t in m.dump_model()['tree_info']:
        f,th,l,r,v=[],[],[],[],[]
        def go(n):
            if 'leaf_value' in n:v.append(g5(n['leaf_value']));return -len(v)
            i=len(f);f.append(n['split_feature']);th.append(float(f"{n['threshold']:.6g}"));l.append(0);r.append(0);l[i]=go(n['left_child']);r[i]=go(n['right_child']);return i
        go(t['tree_structure']);T.append([f,th,l,r,v])
    return T
if __name__=='__main__':
    t=b.t.values;oos=yr>=2022;P=pd.read_pickle('m1.pkl')[('tout','L1')];PR=pd.read_pickle('prof.pkl')
    # agitation : hors échantillon pour caler, puis tout l'historique pour les coefficients
    K=[];U=[];V=[];chk=[]
    for j in range(1,7):
        X=b[VF+[f'se{j}']].values;r=b[f'r{j}'].values;A=np.abs(Yb[:,j-1])/np.sqrt(j);s=np.full(len(b),np.nan)
        for y in range(2022,2027):
            tr=t<pd.Timestamp(f'{y}-01-01').timestamp()-7*3600;w,c=ridge(X[tr],r[tr]);s[yr==y]=X[yr==y]@w+c
        u=A/np.exp(s);K.append([g5(q) for q in np.quantile(u[yr>=2024],[.5,.8])])
        for y in(2024,2025,2026):k=np.quantile(u[(yr<y)&(yr>=y-2)],[.5,.8]);chk.append((j,y,*(np.round(100*(u[yr==y]<q).mean(),1) for q in k)))
        w,c=ridge(X,r);V.append([g5(x) for x in w]+[g5(c)])
        L=LogisticRegression(C=1e6).fit(P[oos,j-1:j],Yb[oos,j-1]>0);U.append([g5(L.intercept_[0]),g5(L.coef_[0,0])])
        q=1/(1+np.exp(-(U[-1][0]+U[-1][1]*P[oos,j-1])));bn=pd.qcut(q,5,labels=False);print(j,'h : chance annoncée → réelle',' '.join(f'{100*q[bn==i].mean():.1f}→{100*(Yb[oos,j-1][bn==i]>0).mean():.1f}' for i in range(5)),'bandes',K[-1])
    print('bandes calées sur les 2 ans d avant (50 / 80) :',chk)
    m=lgb.train(PB|dict(objective='regression_l1',num_threads=4),lgb.Dataset(np.column_stack([d[F].values,hz]).astype(np.float32),Z),200)
    M=dict(f=F+['h'],trees=flat(m),v=VF+['se'],vol=V,k=K,up=U,week=[[g5(x) for x in PR[s][-1]] for s in('BTC','ETH')])
    m.save_model('fin.txt');json.dump(M,open('model.json','w'),separators=(',',':'));print(len(json.dumps(M)),'octets',len(M['trees']),'arbres')
