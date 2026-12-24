import sys;sys.argv=['x'];from f2 import *
m=lambda *a:deep(sum(R[k] for k in a)/len(a));CA={'app':b,'+ g2':m('l','g','e','g2'),'+ f_brut':m('l','g','e','f_brut'),'+ f_cal2':m('l','g','e','f_cal2'),'+ moyenne des f':deep((R['l']+R['g']+R['e']+(R['f_brut']+R['f_cal']+R['f_cal2'])/3)/4),'+ f et formule':m('l','g','e','f_brut','f_cal2','rwc'),'+ tout':m('l','g','e','g2','f_brut','f_cal','f_cal2','rwc')}
r=A.r.values*100
print('réussite des x % meilleurs prix (à nombre égal), points contre l app ; rendement moyen du trade (sortie 72 h)')
for lo,hi in PER:
    M=(t>=lo)&(t<hi)&~np.isnan(b)&(d<=4);print('2020-23' if hi<1.8e9 else '2024-26','n',M.sum())
    for n,p in CA.items():
        o=[]
        for q in(.03,.05,.1,.15,.25):
            z=M&(p>=np.quantile(p[M],1-q));z0=M&(b>=np.quantile(b[M],1-q));x=(Y*z/z.sum()-Y*z0/z0.sum())*100;x=x-(z/z.sum()-z0/z0.sum())*Y[z0].mean()*100;k=np.bincount(mo-mo.min(),x);o.append(f'{100*q:.0f} % : {100*Y[z].mean():.1f} ({x.sum():+.1f}, t {x.sum()/max(1e-9,np.sqrt((k**2).sum())):+.1f}) r {np.nanmean(r[z]):+.2f}')
        print(f'  {n:18s}',' | '.join(o))
print('justesse : annoncé → arrivé')
for lo,hi in PER:
    for n in('app','+ moyenne des f'):
        p=CA[n];M=(t>=lo)&(t<hi)&~np.isnan(b);print('  ',n,' '.join(f'{100*p[z].mean():.0f}→{100*Y[z].mean():.0f}' for a_ in(.5,.6,.7,.75,.8,.85,.9) for z in[M&(p>=a_)&(p<a_+(.05 if a_>=.7 else .1))] if z.sum()>100))
