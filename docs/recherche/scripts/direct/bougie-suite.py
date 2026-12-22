import numpy as np
for s in('BTC','ETH'):
    a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);ms=1e3 if a[0,0]>1e12 else 1;t=(a[:,0]/ms).astype(np.int64);o,h,l=a[:,1],a[:,2],a[:,3]
    k=(t%3600)//300;i0=np.arange(len(t))-k;ok=i0>=0;op=np.where(ok,o[np.maximum(i0,0)],np.nan)
    from numpy.lib.stride_tricks import sliding_window_view as sw
    def fmax(x,w): r=np.full(len(x),np.nan);m=np.full(len(x),-np.inf)
    N=864
    for th in(1.0,1.5):
        hit=(o/op-1)*100>=th;ev=[];last=-10**9
        for i in np.where(hit)[0]:
            if i-last>=72 and i+N<len(o): ev.append(i);last=i   # une fois par 6 h
        for per,y0,y1 in(('2020-23','2020-07','2024-01'),('2024-26','2024-01','2027-01')):
            A,B=[np.datetime64(y).astype('datetime64[s]').astype(int) for y in(y0,y1)]
            f=lambda E:(np.mean([h[i:i+N].max()>=o[i]*1.02/.998001 for i in E])*100,np.mean([l[i:i+288].min()<=op[i] for i in E])*100,np.mean([l[i:i+288].min()<=o[i]*.99 for i in E])*100)
            e=[i for i in ev if A<=t[i]<B];al=[i for i in range(0,len(o)-N,97) if A<=t[i]<B]
            print(s,f'+{th} % dans l heure',per,'n',len(e),'| +2 %% net en 72 h %.0f, retour au debut de la bougie en 24 h %.0f, -1 %% en 24 h %.0f'%f(e),'| moment ordinaire %.0f, -1 %% en 24 h %.0f'%(f(al)[0],f(al)[2]))
