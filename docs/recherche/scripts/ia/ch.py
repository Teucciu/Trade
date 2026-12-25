# prévisions Chronos-2 toutes les 4 h depuis juillet 2019 : BTC et ETH ensemble, 1 024 heures d'historique, horizon 72 h ; ou jours (400 jours, 3 à 7 jours)
import os;os.environ.update(HF_HUB_OFFLINE='1',DO_NOT_TRACK='1')
import numpy as np,torch,json,time,sys
torch.set_num_threads(2);from chronos import Chronos2Pipeline
pi=Chronos2Pipeline.from_pretrained('env/w/chronos2',device_map='cpu',dtype=torch.bfloat16)
def ld(s):k=json.load(open(f'../r13/data/data9/{s}USDT1h.json'));return {x['time']:x for x in k}
a,b=ld('BTC'),ld('ETH');T=np.array(sorted(set(a)&set(b)));P=np.array([[np.log(a[t]['close']),np.log(b[t]['close'])] for t in T]).T
QL=[.05,.1,.25,.5,.75,.9,.95];HZ=[5,23,47,71];part,n=int(sys.argv[1]),int(sys.argv[2]);CT=1024
I=np.array([i for i in range(CT,len(T)) if (T[i]//3600)%4==0 and T[i]>1561939200]);I=I[part::n];o=np.zeros((len(I),2,4,7),np.float32);s=time.time();B=48   # historique jusqu'à l'heure i-1 incluse
for j in range(0,len(I),B):
    X=torch.tensor(np.stack([100*(P[:,i-CT:i]-P[:,i-1:i]) for i in I[j:j+B]]),dtype=torch.float32);q,_=pi.predict_quantiles(X,prediction_length=72,quantile_levels=QL,batch_size=2*B)
    o[j:j+B]=torch.stack(q)[:,:,HZ].float().numpy()
    if j%960==0:print(j,len(I),round(time.time()-s),'s',flush=True);np.savez(f'ch-{part}.npz',t=T[I],o=o)
np.savez(f'ch-{part}.npz',t=T[I],o=o,fini=1);print('fini')
