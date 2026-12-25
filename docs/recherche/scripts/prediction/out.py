# écrit forecast-model.js et la fixture de test (bougies fabriquées, réponses calculées en Python)
import numpy as np,json,sys,pandas as pd,lightgbm as lgb
import d1,d3
REPO=sys.argv[1];M=json.load(open('model.json'));J=lambda o:json.dumps(o,separators=(',',':'))
open(REPO+'/forecast-model.js','w').write("""/* Coefficients de la prévision à 6 heures, générés par docs/recherche/scripts/prediction/gen.py (ne pas modifier à la main).
 * f : mesures des arbres ; trees : [mesure, seuil, gauche, droite, feuilles] ; v, vol : agitation à venir ; k : largeurs 5 et 8 fois sur 10 ;
 * up : chance de hausse ; week : agitation de chaque heure de la semaine (BTC, ETH), du dimanche 0 h UTC au samedi 23 h. */
(function (root, p) { if (typeof module !== 'undefined' && module.exports) module.exports = p; else root.ForecastModel = p; })(typeof window !== 'undefined' ? window : globalThis,
"""+J(M)+');\n')
rng=np.random.default_rng(7);n=8640*2+400;T=1767225600-n*300+7*300+3600*15;T-=T%86400;ts=T+300*np.arange(n)
def fake(p0,sd,seed):
    r=np.random.default_rng(seed);x=np.log(p0)+np.cumsum(r.standard_t(4,n)*sd);c=np.exp(x);o=np.r_[p0,c[:-1]];u=np.abs(r.normal(0,sd*.6,(2,n)));return pd.DataFrame(dict(o=o,h=np.maximum(o,c)*(1+u[0]),l=np.minimum(o,c)*(1-u[1]),c=c,v=r.lognormal(3,1,n)),index=ts).round(6)
G={'BTC':fake(90000,.0009,1),'ETH':fake(3000,.0013,2)};d3.grid=lambda:G
def roll(i):   # même calcul que d3.build, avec la semaine type du modèle
    W=np.array(M['week']);D,_=d3.build(3);return D
D=d3.build(3)[0];W=np.array(M['week']);cases=[];bst=lgb.Booster(model_file='fin.txt')
for e,s in enumerate(('BTC','ETH')):
    S=D[D.eth==e];row=S.iloc[-5 if e==0 else -9];t=int(row.t);f=(t%3600)/3600;now=(t//3600+72)%168;at=lambda i:W[e][(now+i)%168];x=row.to_dict();cu=0
    for j in range(1,7):cu+=(1-f)*at(j-1)+f*at(j);x[f'se{j}']=.5*np.log(cu/j)
    for w in(1,3,6,24):x[f'sp{w}']=.5*np.log(np.mean([at(-1-q) for q in range(w)])*(1-f/w)+f/w*at(0))
    out=[]
    for j in range(1,7):
        z=bst.predict(np.array([[*(x[k] for k in M['f'][:-1]),j]],dtype=np.float64))[0];w=np.array(M['vol'][j-1]);v=np.array([x['se'+str(j)] if k=='se' else x[k] for k in M['v']]);wd=np.exp(v@w[:-1]+w[-1])*np.sqrt(j);a,b=M['up'][j-1]
        out.append([z*np.exp(x['pk288'])*np.sqrt(j),M['k'][j-1][0]*wd,M['k'][j-1][1]*wd,100/(1+np.exp(-(a+b*z)))])
    cases.append(dict(eth=e,now=t,x={k:round(float(x[k]),9) for k in M['f'][:-1]},steps=[[round(float(q),9) for q in r] for r in out]))
def bars(g,t,k):q=g[g.index+300<=t].iloc[-k:];return [[int(i),*r] for i,r in zip(q.index,q[list('ohlcv')].values.tolist())]
tmax=max(c['now'] for c in cases);h={s:G[s].groupby(G[s].index//3600*3600).agg(dict(o='first',h='max',l='min',c='last',v='sum')) for s in G}
fx=dict(cases=cases,m5={s:bars(G[s],tmax,310) for s in G},h1={s:[[int(i),*np.round(r,6)] for i,r in zip(h[s].index[-745:],h[s][list('ohlcv')].values[-745:].tolist())] for s in G})
open(REPO+'/tests/fixtures/forecast.json','w').write(J(fx));print(len(J(fx)),[ (c['eth'],c['now'],c['steps'][-1]) for c in cases])
