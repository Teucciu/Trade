import pickle,numpy as np
R=pickle.load(open('p1.pkl','rb'));C=[r[0] for r in R];A=np.array([r[1] for r in R]);B=np.array([r[2] for r in R]);W=np.array([r[3] for r in R]);Y=np.array([r[4] for r in R])
f=lambda i:f'{str(C[i][:4]):18s} 1re moitié {A[i]:+5.0f}/an, 2e {B[i]:+5.0f}/an, pire semestre {W[i]:+5.0f} | '+' '.join(f'{v:+5.0f}' for v in Y[i])
i0=C.index((84,84,84,84,1));print('actuel ',f(i0));print('réf 80 ',f(C.index((80,80,80,80,1))));print('états : haussier calme, haussier après choc, baissier calme, baissier après choc')
print('corrélation entre moitiés',np.corrcoef(A,B)[0,1])
for n,X in(('choisi sur la 1re',A),('choisi sur la 2e',B),('choisi sur les deux',np.minimum(A,B))):
    print(n)
    for i in np.argsort(-X)[:6]:print('   ',f(i))
print('rang de 84 partout : 1re',1+(A>A[i0]).sum(),'2e',1+(B>B[i0]).sum(),'sur',len(C))
for k in range(4):print('état',k,' '.join(f'{v}: {A[[c[k]==v for c in C]].mean():.0f}/{B[[c[k]==v for c in C]].mean():.0f}' for v in(0,75,78,80,82,84,86) if any(c[k]==v for c in C)))
