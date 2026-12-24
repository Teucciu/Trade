# réglages voisins autour de « une part de côté, rachat plus bas de la même crypto, vente au prix moyen »
from c1 import *;import pickle,time
if __name__=='__main__':
    X=(2.,3.,4.,5.,6.,7.,8.,10.,12.,15.);RR=(.2,.3,.4,.5,.6);J=[B0]+[(r,1,c,x,1,1,1.,0) for c in(2,3) for r in RR for x in X]+[(r,p,c,x,1,1,1.,0) for c in(2,3) for r,p in((.5,2),(.67,2),(.75,3)) for x in(3.,5.,8.,10.)]
    t0=time.time()
    with ProcessPoolExecutor(4) as e:R=dict(e.map(job,J,chunksize=3))
    pickle.dump(R,open('../r26/c2.pkl','wb'));b=R[B0];f=lambda v:f'{v[A1,0].mean():+5.0f}/{v[A2,0].mean():+5.0f}/{np.sort(v[:,0])[:7].mean():+5.0f}'
    print('gain 1 an : départs 2020-22 / 2024-25 / moyenne des 7 pires départs ;  ALL IN',f(b))
    for c in(2,3):
        print(('rachat dans une zone 80 %, au moins x % plus bas','rachat par ordre fixe à -x %, sans zone')[c-2]);print('de côté  '+' '.join(f'{"-%d %%"%x:>17s}' for x in X))
        for r in RR:print(f'{100*r:3.0f} %    '+' '.join(f'{f(R[(r,1,c,x,1,1,1.,0)]):>17s}' for x in X))
        for r,p in((.5,2),(.67,2),(.75,3)):print(f'{100*r:3.0f} % en {p} '+' '.join(f'-{x:.0f} %: {f(R[(r,p,c,x,1,1,1.,0)])}' for x in(3.,5.,8.,10.)))
    y=np.array([w.year for w in W_]);print('\ngain moyen par année de départ')
    for c in(B0,(.2,1,2,5.,1,1,1.,0),(.3,1,2,5.,1,1,1.,0),(.5,1,2,5.,1,1,1.,0),(.3,1,2,10.,1,1,1.,0),(.3,1,3,5.,1,1,1.,0),(.5,1,3,5.,1,1,1.,0)):print(f'{nm(c):50s}',' '.join(f'{q}:{R[c][y==q,0].mean():+6.0f}' for q in range(2020,2026)),'| pire départ',W_[R[c][:,0].argmin()].strftime('%Y-%m'),round(R[c][:,0].min()),'| latent moy',round(R[c][:,4].mean()))
    print('fin',len(J),round(time.time()-t0))
