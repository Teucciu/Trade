# recalage en avançant dans le temps : logit(app) seul, contre logit(app)+logit(nouveau) ; même traitement pour tous
import t2;from t2 import *;from sklearn.linear_model import LogisticRegression as LR
R={};[R.update({k:v[k] for k in v.files}) for v in(np.load(f't6{x}.npz') for x in 'abcd')]
l=lambda p:np.log(np.clip(p,.002,.998)/(1-np.clip(p,.002,.998)));D=A[:,ix['D']]
def wf(Z):
    p=np.full(len(t),np.nan)
    for q in range(2,len(E)-1):
        tr=(t>=E[0])&(t<E[q]-80*3600);te=(t>=E[q])&(t<E[q+1]);p[te]=LR(C=1).fit(Z[tr],y[tr]).predict_proba(Z[te])[:,1]
    return p
ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));la=l(app);ref=wf(la[:,None]);PER=(('mi-2021 à 2023',(t>=E[2])&(t<1704067200)),('2024-26',t>=1704067200))
def show(n,p):
    r=[]
    for nm,m in PER:
        z=(ll(ref)-ll(p))[m];z0=(ll(app)-ll(p))[m];top=lambda v:100*y[m&(v>=np.quantile(v[m],.85))].mean();r.append(f'AUC {auc(y[m],p[m]):.4f} ({auc(y[m],app[m]):.4f}) vs recalé {z.mean()*1e4:+5.1f} (t {z.mean()/se(z,t[m]):+.1f}) vs app {z0.mean()*1e4:+5.1f} (t {z0.mean()/se(z0,t[m]):+.1f}) top {top(p):.1f}/{top(app):.1f}')
    print(f'{n:22s}',' || '.join(r))
show('app recalée',ref)
for k in sorted(R,key=lambda k:(k.split("@")[0],int(k.split("@")[1]))):show('app + '+k,wf(np.c_[la,l(R[k])]))
show('app + 24h + 72h',wf(np.c_[la,l(R['S2@24']),l(R['S2@72'])]));show('app + 12,24,36,48',wf(np.c_[la,sum(l(R[f'S2@{h}']) for h in(12,24,36,48))/4]))
show('mélange simple 24h',1/(1+np.exp(-(la+.3*(l(R['S2@24'])-l(R['S2@24'])[t>=E[0]].mean())))))
