# Or, euro, prime des stablecoins et du bitcoin en euros : variables connues à l'ouverture de l'heure
import sys;from w18 import *;X=pd.read_pickle(R16+'x.pkl')
def feats():
    a={k:v.drop_duplicates('time').set_index('time').close for k,v in X.items()};t=np.arange(int(A.t.min()//3600*3600)-720*3600,int(A.t.max())+3600,3600);g={k:s.reindex(t).ffill(limit=100) for k,s in a.items()};F=pd.DataFrame(index=t+3600) # bougie finie à l'ouverture suivante
    for k,n in(('PAXGUSDT','or'),('EURUSDT','eur')):
        for w in(24,72,168): F[f'{n}{w}']=((g[k]/g[k].shift(w)-1)*100).values
        F[f'{n}v']=(np.log(g[k]).diff().rolling(168).std()*100).values
    F['usdc']=((g['USDCUSDT']-1)*1e4).values;F['usdc24']=F.usdc-F.usdc.shift(24)
    btc=pd.Series(O['BTC']['d'].close.astype(float).values,index=O['BTC']['d'].time.values).reindex(t).ffill();pr=(g['BTCEUR']*g['EURUSDT']**1/btc);pr=pr if abs(np.nanmedian(pr)-1)<.05 else g['BTCEUR']/g['EURUSDT']/btc;F['prime']=((pr-1)*1e4).values;F['prime24']=F.prime-F.prime.shift(24)
    e=g['BNBBTC'];F['bnb72']=((e/e.shift(72)-1)*100).values;e=g['ETHBTC'];F['eb168']=((e/e.shift(168)-1)*100).values
    return F
if __name__=='__main__':
    data();F=feats();h=(A.t.values//3600*3600).astype(int);C=list(F.columns);Z=F.reindex(h)
    for c in C: A[c]=Z[c].values.astype('float32')
    G={'or':[c for c in C if c[:2]=='or'],'euro':[c for c in C if c[:3]=='eur'],'stable':['usdc','usdc24','prime','prime24'],'tout':C}
    def mk(ex): return lambda a,b:GBM(a,b,F1+ex,wts(a),**P0)
    V={'gb':mk([])} if sys.argv[1]=='0' else {};V.update({k:mk(v) for i,(k,v) in enumerate(G.items()) if i%2==int(sys.argv[1])})
    o=run(V,procs=2);pd.to_pickle(o,R16+f'w21_{sys.argv[1]}.pkl');print(A[C].notna().mean().round(2).to_dict())
