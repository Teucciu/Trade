# ce matin : mouvement attendu d'après les options OKX qui expirent demain (26 déc.), et fréquence réelle des mouvements après les échéances de fin de mois
import json,numpy as np,math
for u in('BTC-USD','ETH-USD'):
    S=json.load(open(f'sum-{u}.json'))['data'];r=[(float(x['instId'].split('-')[3]),x['instId'].split('-')[4],float(x['markVol']),float(x['fwdPx']),float(x['deltaBS'])) for x in S if x['instId'].split('-')[2]=='261226' and float(x['markVol'] or 0)>0];F=r[0][3];v=np.median([a[2] for a in r if abs(a[0]/F-1)<.012])
    s=v*math.sqrt(32/24/365);print(u,F,'vol',round(100*v),f'% ; 2 chances sur 3 de finir le 26 à 9 h entre {F*math.exp(-s):.0f} et {F*math.exp(s):.0f}')
    for k in sorted({a[0] for a in r}):
        if abs(k/F-1)<.045:
            c=[a for a in r if a[0]==k and a[1]=='C']
            if c:print('   au-dessus de',k,f'{100*c[0][4]:.0f} %',end=' ')
    print()
