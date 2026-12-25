# formules évoluées, réapprises chaque année sur le passé : effet sur les pourcentages et sur les achats à 80 %
import os,sys;os.chdir('../r21');sys.path.insert(0,'.');sys.path.insert(0,'../r25');from ev import *
Y=[y_ for y_ in range(2022,2027) if os.path.exists(f'../r28/gc-y{y_}.pkl')];L=[pickle.load(open(f'../r28/gc-y{y_}.pkl','rb')) for y_ in Y];S={w:sum(x[w] for x in L) for w in(False,True)};sg=lambda z:1/(1+np.exp(-z));yr=pd.to_datetime(t,unit='s').year.values;wk=np.unique(t//(14*86400),return_inverse=True)[1];K_=wk.max()+1;rb=np.random.default_rng(0);ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p))
def gain(q,m,th,n=400):   # autant d'achats que l'app à th ; écart de réussite, marge, probabilité d'être positif
    s0=m&(app>=th);c=np.zeros(len(t),bool)
    for a in Y:   # même nombre d'achats chaque année
        w=m&(yr==a);k=(s0&w).sum()
        if k:c|=w&(q>=np.sort(q[w])[-k])
    n0,n1,h0,h1_=[np.bincount(wk[x],v,K_) for x,v in((s0,None),(c,None),(s0,y[s0]),(c,y[c]))];b=[]
    for _ in range(n):i=rb.integers(0,K_,K_);b.append(100*(h1_[i].sum()/n1[i].sum()-h0[i].sum()/n0[i].sum()))
    return 100*(y[c].mean()-y[s0].mean()),2*np.std(b),np.mean(np.array(b)>0),100*y[s0].mean()
if __name__=='__main__':
    allm=np.isfinite(app)&np.isin(yr,Y);print('années',Y)
    for w,n in((False,'formules évoluées'),(True,'témoin')):
        z=S[w]*(y-app);print(n,'t par année',' '.join(f'{a}:{z[yr==a][app[yr==a]==app[yr==a]].mean()/se(z[(yr==a)&allm],t[(yr==a)&allm]):+.1f}' for a in Y),'| tout',f'{z[allm].mean()/se(z[allm],t[allm]):+.2f}')
        hi=allm&(app>=.75);print('   parmi les zones de 75 % et plus : t',f'{z[hi].mean()/se(z[hi],t[hi]):+.2f}','| zones 78+ : réussite moitié mal notée / bien notée',' '.join(f'{a}: {100*y[g&(S[w]<md)].mean():.1f}/{100*y[g&(S[w]>=md)].mean():.1f}' for a in Y for g in [allm&(yr==a)&(app>=.78)] for md in [np.median(S[w][g])]))
        for k in(.03,.05,.08,.12):
            q=sg(lo_+k*S[w]);d=ll(app)-ll(q);o=[]
            for lab,m in(('2022-23',allm&(yr<2024)),('2024-26',allm&(yr>=2024)),('tout',allm)):
                o.append(f'{lab} {1e4*d[m].mean():+5.1f} (t {d[m].mean()/se(d[m],t[m]):+.1f})'+''.join(f' ; à {100*th:.0f} % : {g[0]:+.2f} ±{g[1]:.2f} (p {g[2]:.0%})' for th in(.8,) for g in [gain(q,m,th)]))
            print(f'   dose {k:.2f} |',' || '.join(o))
