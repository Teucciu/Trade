# IA pré-entraînée sur des millions de tableaux (TabPFN v2) : elle lit 3 000 exemples du passé et note les niveaux du semestre suivant
import os;os.environ.update(TABPFN_DISABLE_TELEMETRY='1',DO_NOT_TRACK='1',HF_HUB_OFFLINE='1')
import numpy as np,time,torch,sys,lightgbm as lgb
torch.set_num_threads(3)
from tabpfn import TabPFNClassifier
d=np.load('d.npz');t,y,X,app,E,S,D=[d[k] for k in('t','y','X','app','E','S','D')];lo=np.log(app/(1-app)).astype(np.float32);cols=list(d['cols'])
i0=t<E[1]-80*3600;m=lgb.train(dict(objective='binary',learning_rate=.03,num_leaves=8,min_data_in_leaf=600,feature_fraction=.3,lambda_l2=30,verbose=-1,num_threads=3),lgb.Dataset(X[i0],y[i0]),200)
top=np.argsort(-m.feature_importance('gain'))[:28];print([cols[k] for k in top],flush=True)   # choisies avant 2021
F={'a':X[:,top],'b':np.c_[X[:,top[:24]],lo,D]}
rg=np.random.default_rng(1);TE=[]
for q in range(1,len(E)-1):
    w=(t>=E[q])&(t<E[q+1]);h=np.where(w&(app>=.74))[0];l=np.where(w&(app<.74)&(app>=.5))[0];TE.append(np.sort(np.r_[rg.choice(h,min(1300,len(h)),False),rg.choice(l,min(700,len(l)),False)]))
te=np.concatenate(TE);R={v:np.zeros(len(te)) for v in F};N={v:np.zeros(len(te)) for v in F};of=np.cumsum([0]+[len(x) for x in TE]);s=time.time()
for bag in range(4):
    for v in F:
        for q in range(1,len(E)-1):
            tr=np.where((t<E[q]-80*3600)&(app>=.45))[0];i=rg.choice(tr,3000,False);c=TabPFNClassifier(model_path='env/w/tabpfn-v2-classifier.ckpt',device='cpu',n_estimators=1,ignore_pretraining_limits=True,random_state=bag,inference_precision=torch.bfloat16,memory_saving_mode=False);c.fit(F[v][i],y[i]);p=c.predict_proba(F[v][TE[q-1]])[:,1];p=np.clip(p,.01,.99);k=slice(of[q-1],of[q]);R[v][k]+=np.log(p/(1-p));N[v][k]+=1
        np.savez(f'tp.npz',te=te,**{f'R{v}':R[v]/np.maximum(N[v],1) for v in F},**{f'N{v}':N[v] for v in F});print(bag,v,round(time.time()-s),'s',flush=True)
