# 2e génération de formules : gain par rapport à l'app en ligne (1re génération comprise)
import os,sys;os.environ.update(CUT='1704067200',FIN='1735689600',SEC='8');os.chdir('../r21');sys.path[:0]=['../r28','../r21','../r25']
import pickle;from ev import *
F,S=pickle.load(open('../r40/f1.pkl','rb'));yr=pd.to_datetime(t,unit='s').year.values;sg=lambda z:1/(1+np.exp(-z));ll=lambda p:-(y*np.log(p)+(1-y)*np.log(1-p));al=np.isfinite(app)&(yr>=2022);wk=np.unique(t//(14*86400),return_inverse=True)[1];K_=wk.max()+1;rb=np.random.default_rng(0);b0=lo_+.06*S['1'];p0=sg(b0)
def gain(q,m,th):
    s0=m&(p0>=th);c=np.zeros(len(t),bool)
    for a in range(2022,2027):
        w=m&(yr==a);k=(s0&w).sum()
        if k:c|=w&(q>=np.sort(q[w])[-k])
    n0,n1,h0,h1_=[np.bincount(wk[x],v,K_) for x,v in((s0,None),(c,None),(s0,y[s0]),(c,y[c]))];b=[]
    for _ in range(300):i=rb.integers(0,K_,K_);b.append(100*(h1_[i].sum()/n1[i].sum()-h0[i].sum()/n0[i].sum()))
    return f'{100*(y[c].mean()-y[s0].mean()):+.2f} ±{2*np.std(b):.2f}'
NM=dict(N='nouvelles graines',B='reste non expliqué',M='plusieurs objectifs',T='durée d attente',W='témoin')
S['NBMT']=S['N']+S['B']+S['M']+S['T'];S['NBMT']/=S['NBMT'][al].std();NM['NBMT']='les 4 ensemble'
for k,n in NM.items():
    s=S[k];z=s*(y-p0);print(f'{n:22s} corrélation avec la 1re {np.corrcoef(s[al],S["1"][al])[0,1]:+.2f} | t par année',' '.join(f'{a}:{z[al&(yr==a)].mean()/se(z[al&(yr==a)],t[al&(yr==a)]):+.1f}' for a in range(2022,2027)),f'| tout {z[al].mean()/se(z[al],t[al]):+.2f}')
    for d in(.03,.06):
        q=sg(b0+d*s);g=ll(p0)-ll(q);print(f'     dose +{d}',' || '.join(f'{lab} {1e4*g[m].mean():+5.1f} (t {g[m].mean()/se(g[m],t[m]):+.1f}) ; 80 % {gain(q,m,.80)} ; 83 % {gain(q,m,.83)}' for lab,m in(('2022-23',al&(yr<2024)),('2024-26',al&(yr>=2024)),('tout',al))))
