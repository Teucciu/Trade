# deux regards par jour : matin x soir, heure par heure (Paris), 6 modèles, plus de tirages ; puis écart entre les deux regards
import a2;from a2 import *
RN=[(0.,0.,0),(-.5,0.,1),(.5,.3,2),(1.,0.,1)];a2.RN=RN
S2=[(m,e) for m in range(6,12) for e in range(17,24)];EC=[(h,(h+k)%24) for k in(3,6,9,12) for h in range(0,24,3)]
SE=S2+EC+[(8,13,22),(8,14,20),(8,12,18,22),(8,11,14,17,20,23),tuple(range(8,24)),tuple(range(24))]
if __name__=='__main__':
    with ProcessPoolExecutor(4,initializer=ini7) as e:X=np.array(list(e.map(job,[(m,s) for m in MD for s in SE],chunksize=8))).reshape(6,len(SE),len(RN),len(WS),4)
    np.save('a4.npy',X);g=100*X[...,0].mean(2)/12;v=g.mean(0).mean(1);A=WY<2023
    print('matin\\soir '+' '.join(f'{e:5d}' for e in range(17,24)))
    for i,m in enumerate(range(6,12)):print(f'{m:6d}     '+' '.join(f'{x:+.2f}' for x in v[i*7:i*7+7]))
    q=g[:,:42].mean(1);print('toutes les paires matin-soir : %+.2f'%q.mean(),'par modèle',np.round(q.mean(1),2),'20-22 %+.2f 23-25 %+.2f'%(q[:,A].mean(),q[:,~A].mean()),'7 pires %+.2f'%np.mean([np.sort(x)[:7].mean() for x in q]))
    for k,n in enumerate((3,6,9,12)):z=g[:,42+8*k:50+8*k].mean(1);print(f'écart {n} h : {z.mean():+.2f} (20-22 {z[:,A].mean():+.2f}, 23-25 {z[:,~A].mean():+.2f})')
    for i in range(len(SE)-6,len(SE)):z=g[:,i];print(len(SE[i]),'regards',SE[i][:6],f'{z.mean():+.2f}',np.round(z.mean(1),2),'20-22 %+.2f 23-25 %+.2f'%(z[:,A].mean(),z[:,~A].mean()),'7 pires %+.2f'%np.mean([np.sort(x)[:7].mean() for x in z]))
