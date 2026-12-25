# mesures à l'heure pile, et trait de la prédiction hors échantillon (chaque année par un modèle des années d'avant)
import numpy as np,pandas as pd,re;src=open('d3.py').read().split("if __name__")[0];src=src.replace("i=np.arange(8640*2,n-73,step);i=i+np.arange(len(i))%step if step==3 else i+(np.arange(len(i))*7%12)","i=np.arange(8640*2-1,n-73,12)");exec(src)
x,_=build(12);assert (x.t%3600==0).all()
from m1 import FS as F1,PB,hz,Z,td,d,lgb
F=F1['tout'];yr=pd.to_datetime(x.t,unit='s').dt.year.values;X=np.column_stack([d[F].values,hz]).astype(np.float32)
for j in(1,3,6):x[f'fz{j}']=0.
for y in range(2021,2027):
    tr=td<pd.Timestamp(f'{y}-01-01').timestamp()-7*3600;te=yr==y;m=lgb.train(PB|dict(objective='regression_l1',num_threads=4),lgb.Dataset(X[tr],Z[tr]),150)
    for j in(1,3,6):x.loc[te,f'fz{j}']=m.predict(np.column_stack([x.loc[te,F].values,np.full(te.sum(),j)]).astype(np.float32))
x.to_pickle('d3x.pkl');print(x.shape)
