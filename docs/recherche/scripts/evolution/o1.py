# options OKX : échéance du 25 décembre 8 h UTC. Douleur maximale, achats/ventes, gros niveaux, gamma des vendeurs
import json,collections,numpy as np
for u in('BTC-USD','ETH-USD'):
    oi=json.load(open(f'oi-{u}.json'))['data'];S={x['instId']:x for x in json.load(open(f'sum-{u}.json'))['data']};R=[]
    for x in oi:
        p=x['instId'].split('-');s=S.get(x['instId'],{});R.append((p[2],float(p[3]),p[4],float(x['oiCcy'] or 0),float(s.get('gammaBS') or 0),float(s.get('deltaBS') or 0),float(s.get('fwdPx') or 0),float(s.get('markVol') or 0)))
    F=np.median([r[6] for r in R if r[0]=='261225' and r[6]>0]);print('\n',u,'prix',F)
    for e in('261225','261226','270101','270129','270326'):
        r=[x for x in R if x[0]==e and x[3]>0];c=sum(x[3] for x in r if x[2]=='C');p=sum(x[3] for x in r if x[2]=='P')
        K=sorted({x[1] for x in r});pain=min(K,key=lambda k:sum(x[3]*max(0,(k-x[1]) if x[2]=='C' else (x[1]-k)) for x in r))
        itm=lambda o:sum(x[3] for x in r if x[2]==o and ((x[1]<F) if o=='C' else (x[1]>F)))
        print(e,f'calls {c:.0f} puts {p:.0f} ratio {p/c:.2f} | {(c+p)*F/1e6:.0f} M$ | douleur max {pain:.0f} ({100*(pain/F-1):+.1f} %) | dans la monnaie calls {itm("C"):.0f} puts {itm("P"):.0f} soit {100*(itm("C")+itm("P"))/(c+p):.0f} % | vol implicite près du prix',[round(100*x[7]) for x in r if abs(x[1]/F-1)<.015][:4])
        if e=='261225':
            g=collections.defaultdict(lambda:[0,0])
            for x in r:g[x[1]][x[2]=='P']+=x[3]
            print('   gros niveaux près du prix (calls / puts) :',' '.join(f'{k:.0f}: {v[0]:.0f}/{v[1]:.0f}' for k,v in sorted(g.items()) if abs(k/F-1)<.09));print('   gamma ±1 % (M$)',round(sum(x[3]*x[4] for x in r)*F*F*.01/1e6,1))
