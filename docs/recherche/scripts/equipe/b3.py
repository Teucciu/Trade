import numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
D=pd.read_pickle('b2.pkl');D=D[D.t>=1577836800].reset_index(drop=True);t=D.t.values;yr=pd.to_datetime(t,unit='s').year.values;I=[np.flatnonzero(D.eth==e) for e in(0,1)];y24=np.nan_to_num(D.Y24.values)*100
def rk(v,w=8760):
    o=np.zeros(len(D));v=np.asarray(v)
    for i in I:o[i]=pd.Series(v[i]).rolling(w,1000).rank(pct=True).values
    return np.nan_to_num(o,nan=.5)
blk=t//(14*86400);ub,ib=np.unique(blk,return_inverse=True);rng=np.random.default_rng(0);BS=rng.integers(0,len(ub),(400,len(ub)))
def ev(m,nm,g='Y1',pr=True):
    ok=np.isin(D[g],(1,-1));y=(D[g]==1).values.astype(float);b=np.zeros(len(D))
    for i in I:
        for q in np.unique(yr):j=i[yr[i]==q];b[j]=y[j][ok[j]].mean()
    ey=np.where(ok,y-b,0);r=f'{nm:40s}'
    for lb,p in(('20-23',yr<2024),('24-26',yr>=2024),('tout',yr>0)):
        k=m&p&ok;n=np.bincount(ib[k],minlength=len(ub));s=np.bincount(ib[k],ey[k],minlength=len(ub));bs=s[BS].sum(1)/n[BS].sum(1);r+=f' | {lb} {100*y[k].mean():.0f} % ({100*ey[k].mean():+5.1f} ±{200*bs.std():.1f}, n {k.sum()})'
    if pr:print(r,'|',' '.join(f'{100*ey[m&ok&(yr==q)].mean():+.0f}' for q in range(2020,2027)),flush=True)
if __name__=='__main__':
    for c in('base','profond','souches','lin'):
        a,b,d=[rk(D[f'{f}|Y1|{c}']) for f in('scanner','graphique','deux')];M=rk((a+b)/2)
        for nm,v in(('scanner',a),('graphique',b),('moyenne',M),('un seul modèle',d)):ev(v>=.93,f'{c} {nm} 7 % hauts')
        ev(M>=.98,f'{c} moyenne 2 % hauts');ev(M<=.07,f'{c} moyenne 7 % bas')
    for g in('B15','B3','B4'):
        a,b,d=[rk(D[f'{f}|{g}|base']) for f in('scanner','graphique','deux')];M=rk((a+b)/2);ev(M>=.93,f'{g} moyenne, sa propre cible',g)
        a,b=[rk(D[f'{f}|Y1|base']) for f in('scanner','graphique')];ev(rk((a+b)/2)>=.93,f'{g} jugé avec le vote à 2 %',g)
    M=rk((a+b)/2);m=M>=.93;print('déciles',' '.join(f'{100*(D.Y1[(M>=x)&(M<x+.1)&np.isin(D.Y1,(1,-1))]==1).mean():.0f}' for x in np.arange(0,1,.1)))
    # combien de moments distincts ?
    for e,i in enumerate(I):
        k=m[i];st=np.flatnonzero(k&~np.r_[False,k[:-1]]);ds=[];l=-99
        for x in st:
            if x-l>48:ds.append(x)
            l=x if x-l>48 else l
        dd=np.array(ds);y=D.Y1.values[i][dd];print(('BTC','ETH')[e],'épisodes séparés de 48 h :',len(dd),'hausse d\'abord',round(100*(y==1).mean()),'% ; par an',' '.join(f'{q}:{(y[yr[i][dd]==q]==1).sum()}/{(yr[i][dd]==q).sum()}' for q in range(2020,2027)))
