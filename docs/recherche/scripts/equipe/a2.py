import numpy as np,pandas as pd,warnings;warnings.filterwarnings('ignore')
from sklearn.metrics import roc_auc_score as auc
D=pd.read_pickle('a1.pkl');D=D[D.t>=1577836800].reset_index(drop=True);yr=pd.to_datetime(D.t,unit='s').dt.year.values;F=['scanner','news','graphique','contrats','marché'];N=F+['tout'];pr=(('20-23',yr<2024),('24-26',yr>=2024))
print('1) monter de 2 % net avant de baisser de 2 % (cible Y1) ; +2 % en 3 jours (Y2)')
for f in N:
    r=f'{f:10s}'
    for g in('Y1','Y2'):
        for lb,m in pr:
            k=m&(np.isin(D.Y1,(1,-1)) if g=='Y1' else True);y=D[g][k]==1;p=D[f'{f}|{g}'][k];a=[auc(y[yr[k]==q],p[yr[k]==q]) for q in np.unique(yr[k])];r+=f' | {g} {lb} {auc(y,p):.3f} ('+' '.join(f'{x:.2f}' for x in a)+')'
    print(r)
# votes : chaque spécialiste dit +1 / -1 / 0 selon son rang parmi ses propres avis de l'année passée
V=[]
for f in F:
    v=np.zeros(len(D))
    for e in(0,1):
        i=np.flatnonzero(D.eth==e);p=pd.Series(D[f'{f}|Y1'].values[i]);lo=p.rolling(8760,1000).quantile(.3);hi=p.rolling(8760,1000).quantile(.7);v[i]=np.where(p>=hi,1,np.where(p<=lo,-1,0))
    V.append(v)
V=np.array(V);S=V.sum(0);D['S']=S
print('2) vote de l\'équipe (−5 à +5) : monte de 2 % avant de baisser de 2 %, variation moyenne à 24 h')
for lb,m in pr:
    b=np.isin(D.Y1,(1,-1))&m;print(lb,f'base {100*(D.Y1[b]==1).mean():.0f} %',' '.join(f'[{a:+d}..{c:+d}] {100*(D.Y1[b&(S>=a)&(S<=c)]==1).mean():.0f} % (n {int((b&(S>=a)&(S<=c)).sum())}, {100*D.Y24[m&(S>=a)&(S<=c)].mean():+.2f})' for a,c in((-5,-4),(-3,-2),(-1,1),(2,3),(4,5))))
print('par an, 4 ou 5 d\'accord :',' '.join(f"{q}: hausse {100*(D.Y1[(yr==q)&(S>=4)&np.isin(D.Y1,(1,-1))]==1).mean():.0f} baisse {100*(D.Y1[(yr==q)&(S<=-4)&np.isin(D.Y1,(1,-1))]==-1).mean():.0f} base {100*(D.Y1[(yr==q)&np.isin(D.Y1,(1,-1))]==1).mean():.0f}" for q in range(2020,2027)))
