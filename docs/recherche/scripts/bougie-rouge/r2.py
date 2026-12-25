# grosse bougie rouge, versions fines : réel moins annoncé par l'app, choix sur 20-22, contrôle sur 23-26 ; puis la bougie rouge DANS la zone ; puis le compte ALL IN
from r1 import *
from itertools import product
R={}
for s in(0,1):
    dd=pd.Series(C[s]);
    for m in(3,12,48,288):
        E=ev(s,m);e=E['e'];E['up']=D['bu'][s][e];E['p']=P[s,e]*100;E['r24']=O[s,e]/O[s,np.maximum(e-288,0)]-1
        E['wk']=E['cl'];w=hold(O[s],H[s],e);E['w']=w;E['ok3']=(w>=0)&(w<=864);E['y']=Y(E['t']);E['full']=(N-e)>864;R[s,m]=E
def pick(E,s,m,lo,vl,tr,wk,dr,cf):
    k=(E['z']<=-lo)&(E['v']>=vl)&E['full']
    if tr==1:k&=E['up']
    if tr==2:k&=~E['up']
    if wk==1:k&=E['wk']>.4      # longue mèche basse : la clôture est remontée
    if wk==2:k&=E['wk']<.1      # clôture au plus bas
    if dr:k&=E['r24']<=-dr
    i=np.flatnonzero(k)
    if cf:                      # attendre la première bougie verte (6 bougies au plus)
        o=[]
        for a in i:
            for b in range(a+1,min(a+7,len(E['r']))):
                if E['r'][b]>0:o.append(b);break
        i=np.unique(np.array(o,int));i=i[E['full'][i]] if len(i) else i
    return i[cool(E['e'][i])] if len(i) else i
rows=[]
for m,lo,vl,tr,wk,dr,cf in product((3,12,48,288),(1.5,3,5,8),(0,2,4),(0,1,2),(0,1,2),(0,.05,.1),(0,1)):
    A=[];B=[]
    for s in(0,1):
        E=R[s,m];i=pick(E,s,m,lo,vl,tr,wk,dr,cf)
        for j,x in((E['y'][i]<2023,A),(E['y'][i]>=2023,B)):x+=[(a,p,s,w) for a,p,w in zip(E['ok3'][i[j]],E['p'][i[j]],E['w'][i[j]])]
    if len(A)<30 or len(B)<30:continue
    a,b=np.array(A,float),np.array(B,float);rows.append((100*a[:,0].mean(),a[:,0].mean()*100-np.nanmean(a[:,1]),len(a),100*b[:,0].mean(),100*b[:,0].mean()-np.nanmean(b[:,1]),len(b),100*np.mean((b[:,3]<0)|(b[:,3]>8640)),dict(bougie={3:'15 min',12:'1 h',48:'4 h',288:'1 j'}[m],taille=lo,vol=vl,tendance=['-','haussière','baissière'][tr],meche=['-','longue','aucune'][wk],chute24=dr,attendre_verte=cf)))
X=np.array([r[:7] for r in rows]);print(len(rows),'réglages avec assez de cas. réussite 23-26 de tous : médiane %.0f %%, maximum %.0f %% ; corrélation 20-22 → 23-26 : réussite %.2f, écart avec l\'app %.2f'%(np.median(X[:,3]),X[:,3].max(),np.corrcoef(X[:,0],X[:,3])[0,1],np.corrcoef(X[:,1],X[:,4])[0,1]))
for nm,k in(('meilleure réussite 20-22',0),('plus grand écart avec l\'app 20-22',1)):
    print('\n10 premiers,',nm)
    for j in np.argsort(-X[:,k])[:10]:r=rows[j];print(f'  20-22 {r[0]:3.0f} % (app {r[1]:+3.0f}) n {r[2]:3d} → 23-26 {r[3]:3.0f} % (app {r[4]:+3.0f}) n {r[5]:3d}, bloqué +30 j {r[6]:2.0f} % |',', '.join(f'{a} {b}' for a,b in r[7].items() if b not in(0,'-')))
print('\nbougie rouge selon la chance de l\'app au même moment (1 h, 3 fois la normale et plus ; contre toutes les autres heures)')
for a,b in((0,50),(50,60),(60,70),(70,80),(80,100)):
    q=[]
    for s in(0,1):
        E=R[s,12];
        for red in(1,0):
            i=np.flatnonzero(E['full']&(E['p']>=a)&(E['p']<b)&((E['z']<=-3)==bool(red)));q.append((s,red,E['ok3'][i],E['p'][i]))
    print(f'  app {a}-{b} % : '+' | '.join(f"{['BTC','ETH'][s]} {'ROUGE' if r else 'autre'} n {len(o):5d} réel {100*o.mean() if len(o) else np.nan:3.0f} (annoncé {np.mean(p) if len(o) else np.nan:3.0f})" for s,r,o,p in q))
