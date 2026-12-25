# deux séries indépendantes visées sur les zones hautes, seules et ensemble
import sys;sys.argv=['x'];from gc5 import *
Y2=[a for a in Y if os.path.exists(f'../r28/gc-z{a}.pkl')];Lz=[pickle.load(open(f'../r28/gc-z{a}.pkl','rb')) for a in Y2];Sz=sum(x[False] for x in Lz);allm=np.isfinite(app)&np.isin(yr,Y2);import gc5;gc5.Y=Y2
for n,s in(('2e série, seule',Sz),('les deux séries',(S[False]+Sz)/2)):
    z=s*(y-app);print(n,'t par année',' '.join(f'{a}:{z[(yr==a)&allm].mean()/se(z[(yr==a)&allm],t[(yr==a)&allm]):+.1f}' for a in Y2),f'| tout {z[allm].mean()/se(z[allm],t[allm]):+.2f}')
    for k in(.05,.08):
        q=sg(lo_+k*s);d=ll(app)-ll(q);print(f'   dose {k}',' || '.join(f'{lab} {1e4*d[m].mean():+5.1f} (t {d[m].mean()/se(d[m],t[m]):+.1f}) ; 80 % : {g[0]:+.2f} ±{g[1]:.2f}' for lab,m in(('2022-23',allm&(yr<2024)),('2024-26',allm&(yr>=2024)),('tout',allm)) if m.any() for g in [gc5.gain(q,m,.8)]))
