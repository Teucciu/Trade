# données communes : mesures de l'app, chance de l'app (modèles du passé), formules évoluées du passé, résultat
import os,sys,pickle;os.chdir('../r21');sys.path.insert(0,'.');from t2 import *
Y=range(2022,2027);S=np.zeros(len(t));n=0
for f in('../r28/gc-y%d.pkl','../r28/gc-z%d.pkl'):
    for a in Y:
        x=pickle.load(open(f%a,'rb'))[False];S+=np.nan_to_num(x)/2
np.savez('../r33/d.npz',t=t,y=y,app=app,X=A[:,base].astype(np.float32),D=A[:,ix['D']],W=A[:,ix['W']],S2=A[:,ix['S2']],eth=A[:,ix['eth_']],S=S,cols=np.array([co[i] for i in base]),E=np.array(E))
yr=pd.to_datetime(t,unit='s').year.values
print(len(t),y.mean(),np.isfinite(app).mean(),[co[i] for i in base]);print({a:((yr==a).sum(),(np.isfinite(app)&(yr==a)).sum(),round(y[yr==a].mean(),3)) for a in range(2018,2027)});print(len(S),np.unique(yr[S!=0]))
