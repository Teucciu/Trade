# compte simulé avec les zones d'un autre modèle, pour chaque couple de seuils BTC × ETH
from g0 import *;import g0,glob
def zx(nm):
    T5=n1.D[0];o=[]
    for s in('BTC','ETH'):a=np.concatenate([np.fromfile(f).reshape(-1,20) for f in sorted(glob.glob(HERE+f'zf-{nm}-{s}-*.bin'))]);i=np.clip(np.searchsorted(a[:,0],T5,'right')-1,0,len(a)-1);o.append(np.where(T5[:,None]-a[i,:1]<3600,a[i,1:],np.nan).T.astype(np.float32))
    return np.stack(o)
CUR=[None]
def J(c):
    nm,tb,te=c
    if CUR[0] is None:CUR[0]='actuel';G['Z:actuel']=G['ZX']
    if 'Z:'+nm not in G:G['Z:'+nm]=zx(nm)
    G['ZX']=G['Z:'+nm];return run(G['base'],tb=tb,te=te,runs=RUNS)
if __name__=='__main__':
    NM=sys.argv[1].split(',');TB=range(78,86);TE=range(80,88);CF=[(n,a,b) for n in NM for a in TB for b in TE]
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(J,CF,chunksize=8)))
    np.save(HERE+'sim.npy',X);g=(100*X[...,0].mean(1)/12).reshape(len(NM),len(TB),len(TE),-1);A_,B_=WY<2023,WY>=2023;v=X.mean(1).reshape(len(NM),len(TB),len(TE),-1,4)
    base=g[0][list(TB).index(81),list(TE).index(83)]
    for i,n in enumerate(NM):
        print(f'\n{n} : % par mois, 2020-22 | 2023-25 | tout (lignes BTC {TB[0]}-{TB[-1]}, colonnes ETH {TE[0]}-{TE[-1]})')
        for a in range(len(TB)):print(TB[a],' '.join(f'{x:5.2f}' for x in g[i,a][:,A_].mean(1)),' | ',' '.join(f'{x:5.2f}' for x in g[i,a][:,B_].mean(1)),' | ',' '.join(f'{x:5.2f}' for x in g[i,a].mean(1)),' | ventes',' '.join(f'{x:3.0f}' for x in v[i,a,:,:,1].mean(1)))
        m=g[i][...,A_].mean(-1);k=np.unravel_index(m.argmax(),m.shape);print(' choisi sur 2020-22 :',TB[k[0]],TE[k[1]],round(m[k],2),'→ 2023-25',round(g[i][k][B_].mean(),2),'| moyenne du plateau (3×3) 2020-22',round(np.sort(m.ravel())[-9:].mean(),2),'| moyenne de toute la carte',round(m.mean(),2),round(g[i][...,B_].mean(),2),'| 7 pires départs au choix',round(np.sort(g[i][k])[:7].mean(),2))
