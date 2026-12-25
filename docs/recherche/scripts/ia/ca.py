# carte finale : seuil BTC x seuil ETH, moyenne sur 7 décalages de prix (-1 à +1 %) et 0 / 30 % d'achats ratés, un départ par mois
from mg import *;import mg
if __name__=='__main__':
    n1.TH[:]=[84.];TB=list(range(76,87));TE=list(range(80,88));OF=(-1.,-.6,-.3,0.,.3,.6,1.);ND=3;CF=[(a,b,o,p) for a in TB for b in TE for o in OF for p in(0.,.3)]
    with ProcessPoolExecutor(4,initializer=ini6) as e:R=np.array(list(e.map(jg,[c+(s,) for c in CF for s in range(ND)],chunksize=12))).reshape(len(TB),len(TE),7,2,ND,-1,3)
    g=100*R[...,0].mean((3,4))/12;np.save('ca.npy',g);w3=np.array([w.year for w in WW[:-1]]);S_=lambda x:(' '.join(f'{v:5.2f}' for v in x))
    for lab,m in(('tous les départs',w3>0),('2020-22',w3<2023),('2023-25',w3>=2023)):
        print(f'\n{lab} : gain par mois (colonnes ETH {TE}) | 7 pires départs')
        for i,a in enumerate(TB):print('BTC',a,S_(g[i][...,m].mean((1,2))),' | ',S_([np.sort(g[i,j][:,m],1)[:,:7].mean() for j in range(len(TE))]))
    i0,j0=TB.index(84),TE.index(84);rb=np.random.default_rng(0);n=g.shape[-1]
    for a,b in((81,84),(80,84),(82,84),(81,83),(81,85),(80,83)):
        d=g[TB.index(a),TE.index(b)]-g[i0,j0];m=d.mean(0);bs=[np.concatenate([m[np.arange(k,k+12)%n] for k in rb.integers(0,n,n//12+1)])[:n].mean() for _ in range(3000)];print(f'BTC {a} ETH {b} contre 84 / 84 : {m.mean():+.2f} (90 % entre {np.quantile(bs,.05):+.2f} et {np.quantile(bs,.95):+.2f}) | mieux dans {100*(m>0).mean():.0f} % des départs | par décalage',' '.join(f'{v:+.2f}' for v in d.mean(1)),'| par année',' '.join(f'{m[w3==y].mean():+.2f}' for y in range(2020,2026)))
