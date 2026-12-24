# quand ont eu lieu les pires baisses latentes en ALL IN à 80 %
from s2 import *
T5,O,H,L,C,Z=prep(80.)
s=-1;ev=[]
for k in range(len(T5)):
    if s>=0:
        lo=min(lo,L[s,k]/f)
        if H[s,k]>=f*1.02/F2 and k>k0:ev.append((lo-1,s,T5[k0],T5[k],f));s=-1
    elif np.any(L[:,k]<=Z[:,k]):
        s=int(np.argmax(L[:,k]<=Z[:,k]));f=min(Z[s,k],O[s,k]);k0=k;lo=1.
if s>=0:ev.append((lo-1,s,T5[k0],T5[-1],f))
for e in sorted(ev)[:7]:print(f'{100*e[0]:.0f} %',['BTC','ETH'][e[1]],pd.Timestamp(e[2],unit='s').date(),'→',pd.Timestamp(e[3],unit='s').date(),round((e[3]-e[2])/86400),'j, achat',round(e[4]))
