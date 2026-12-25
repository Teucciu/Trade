import json,urllib.request,ssl,time,numpy as np
C=ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
def g(u):
    for _ in range(4):
        try:return json.loads(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=20,context=C).read())['data']
        except Exception as e:time.sleep(1);er=e
    raise er
def kl(i,bar,n):
    o=[];a=''
    while len(o)<n:
        d=g(f'https://www.okx.com/api/v5/market/history-candles?instId={i}&bar={bar}&limit=100'+(f'&after={a}' if a else ''))
        if not d:break
        o+=d;a=d[-1][0]
    l=g(f'https://www.okx.com/api/v5/market/candles?instId={i}&bar={bar}&limit=100');m={int(x[0]):[float(v) for v in x[1:6]] for x in o+l};k=sorted(m);return np.array([[t/1e3]+m[t] for t in k])
if __name__=='__main__':
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(4) as e:
        a=e.submit(kl,'BTC-USDT','1H',24*95);b=e.submit(kl,'BTC-USDT','1Dutc',400);c=e.submit(kl,'BTC-USDT','5m',900);d=e.submit(g,'https://www.okx.com/api/v5/market/books-full?instId=BTC-USDT&sz=5000');f=e.submit(g,'https://www.okx.com/api/v5/market/books-full?instId=BTC-USDC&sz=5000')
        np.savez('d.npz',h=a.result(),d=b.result(),m=c.result());json.dump([d.result(),f.result()],open('book.json','w'))
    z=np.load('d.npz');h,D,m=z['h'],z['d'],z['m'];T=lambda t:time.strftime('%d/%m %Hh',time.gmtime(t+3600));p=m[-1,4];print('prix',p,'| 24 h',h[-24:,3].min(),h[-24:,2].max(),'| 7 j',h[-168:,3].min(),h[-168:,2].max(),'| 30 j',h[-720:,3].min(),h[-720:,2].max(),'| 90 j',h[:,3].min(),h[:,2].max())
    print('dernières 14 h :',' '.join(f'{T(x[0])[6:]} {x[4]:.0f}({x[3]:.0f}-{x[2]:.0f})' for x in h[-14:]))
    print('40 derniers jours (haut, bas, clôture) :',' '.join(f'{T(x[0])[:5]} {x[2]:.0f}/{x[3]:.0f}/{x[4]:.0f}' for x in D[-40:]))
    # sommets et creux horaires (pivots 24 h) dans la zone, 90 jours
    w=24;H,L=h[:,2],h[:,3];pv=[(T(h[i,0]),'haut',H[i]) for i in range(w,len(h)-6) if H[i]==H[max(0,i-w):i+w+1].max() and 49000<=H[i]<=50600]+[(T(h[i,0]),'bas',L[i]) for i in range(w,len(h)-6) if L[i]==L[max(0,i-w):i+w+1].min() and 49000<=L[i]<=50600];print('pivots 49 000-50 600 :',pv)
    d=D;print('jours dans la zone (400 j) :',' '.join(T(x[0])[:5]+time.strftime('/%y',time.gmtime(x[0])) for x in d if x[2]>=49300 and x[3]<=50000))
    b=np.arange(44000,56001,500);tp=h[:,1:5].mean(1);v=np.histogram(tp,b,weights=h[:,5])[0];print('volume 95 j par tranche de 500 $ :',' '.join(f'{int(x/100)/10}k:{100*y/v.sum():.0f}%' for x,y in zip(b,v)))
    for n,bk in zip(('USDT','USDC'),json.load(open('book.json'))):
        A=np.array([[float(x[0]),float(x[1])] for x in bk[0]['asks']]);B=np.array([[float(x[0]),float(x[1])] for x in bk[0]['bids']]);print(n,'ventes par 100 $ (BTC) :',' '.join(f'{k}:{A[(A[:,0]>=k)&(A[:,0]<k+100),1].sum():.1f}' for k in range(int(p//100*100),51000,100)),'| achats :',' '.join(f'{k}:{B[(B[:,0]>=k)&(B[:,0]<k+100),1].sum():.1f}' for k in range(int(p//100*100),int(p//100*100)-1500,-100)))
