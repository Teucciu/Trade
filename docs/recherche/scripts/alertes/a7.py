# les alertes tiennent-elles quelles que soient les heures de regard ?
import a6;from a6 import *
a6.RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2),(1.,0.,0)]
BA=[(7,19),(7,22),(8,18),(8,20),(9,21),(9,23),(10,22),(12,23),(8,),(13,),(20,)];AL=[(N,N),(1.5,2),(2,2),(2,3),(2.5,3.5),(3,3),(3,4.5)]
CF=[(b,x,y,7,24,12) for b in BA for x,y in AL]+[(tuple(range(24)),N,N,7,24,9)]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:Q=list(e.map(job,[(m,)+c for m in MD for c in CF],chunksize=6))
    X=np.array([q[0] for q in Q]);X=X.reshape(6,len(CF),-1,len(WS),4);na=np.array([q[1] for q in Q]).reshape(6,-1)[0];np.save('a7.npy',X);g=100*X[...,0].mean(2)/12;A=WY<2023;full=g[:,-1];g=g[:,:-1].reshape(6,len(BA),7,-1);na=na[:-1].reshape(len(BA),7)
    print('toutes les heures %+.2f'%full.mean());print('heures de regard'.ljust(18)+' '.join(f'{"sans" if x==N else f"{x}/{y}":>8s}' for x,y in AL))
    for i,b in enumerate(BA):print(str(b).ljust(18)+' '.join(f'{x:+8.2f}' for x in g[:,i].mean((0,2))))
    for nm,s in(('2 regards',slice(0,8)),('1 regard',slice(8,11))):
        q=g[:,s].mean(1);print(nm)
        for j,(x,y) in enumerate(AL):v=q[:,j];d=v-q[:,0];print(f'   {"sans" if x==N else f"BTC ±{x} ETH ±{y}":16s} {v.mean():+.2f} | alertes par jour {na[s,j].mean():.1f} | écart par modèle',' '.join(f'{z:+.2f}' for z in d.mean(1)),f'| 20-22 {v[:,A].mean():+.2f} 23-25 {v[:,~A].mean():+.2f} | mieux {100*(d>.01).mean():.0f} % | par an',' '.join(f'{d[:,WY==w].mean():+.2f}' for w in range(2020,2026)),f'| 7 pires {np.mean([np.sort(z)[:7].mean() for z in v]):+.2f}')
