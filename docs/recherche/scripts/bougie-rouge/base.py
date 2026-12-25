# données communes : 5 min BTC et ETH, volume horaire, chance du modèle, zones, prix cible
import sys,os;sys.path.insert(0,'../r35');H0='../'
import numpy as np,pandas as pd,json,numba as nb
def build():
    from g0 import ini7,G;import n1
    ini7();T5,O,H,L,C,Z,hr,ag,bu=n1.D;V=[];P=[]
    for s in('BTC','ETH'):
        h=pd.DataFrame(json.load(open(H0+f'r13/data/data9/{s}USDT1h.json')));j=np.searchsorted(h.time.values,T5,'right')-1;V.append(h.volume.values[j]*np.where(T5-h.time.values[j]<3600,1,np.nan))
        a=np.fromfile(H0+f'r35/pf-app-{s}.bin').reshape(-1,13);i=np.clip(np.searchsorted(a[:,0],T5,'right')-1,0,None);P.append(np.where(T5-a[i,0]<3600,a[i,1],np.nan))
    np.savez(H0+'r37/b.npz',T=T5,O=O,H=H,L=L,C=C,V=np.array(V),P=np.array(P),ZX=G['ZX'],ag=ag,bu=bu,hr=hr,lk=np.array(G['lk']))
if __name__=='__main__':build();d=np.load(H0+'r37/b.npz');print({k:d[k].shape for k in d})
