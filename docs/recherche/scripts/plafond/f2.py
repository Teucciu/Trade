import sys;sys.argv=['x'];from f1 import *
data();import glob
K=pickle.load(open(OUT+'0.pkl','rb')).keys()-{'ix'};R={k:np.full(len(A),np.nan) for k in K};pos=pd.Series(np.arange(len(A)),index=A.index)
for f in glob.glob(OUT+'*.pkl'):
    o=pickle.load(open(f,'rb'));i=pos[o['ix']].values
    for k in K:R[k][i]=o[k]
d=A.d.values;deep=lambda p:np.where(d>3,S(lgt(np.clip(p,1e-4,1-1e-4))+.12*(d-3)),p);t=A.t.values;Y=A.y.values.astype(float);mo=(t//(7*86400)).astype(int)
ll=lambda p:-(Y*np.log(np.clip(p,1e-4,1))+(1-Y)*np.log(np.clip(1-p,1e-4,1)))
b0=(R['l']+R['g']+R['e'])/3;b=deep(b0);PER=[(1.5778e9,1.704e9),(1.704e9,9e18)];W=(1/A.groupby('d').y.transform('size')).values
def show(n,p,base=None,z0=.7):
    B=b if base is None else base;r=f'{n:34s}'
    for lo,hi in PER:
        for z in(0,1):
            m=(t>=lo)&(t<hi)&~np.isnan(p)&(d<=4)
            if z:m&=np.maximum(B,p)>=z0
            x=(ll(B)-ll(p))[m];k=np.bincount(mo[m]-mo.min(),x);r+=f' | {auc(Y[m],B[m]):.4f}→{auc(Y[m],p[m]):.4f} {x.mean()*1e4:+5.1f} t{k.sum()/np.sqrt((k**2).sum()):+.1f}'
    print(r,flush=True)
if __name__=='__main__':
    print(' '*34,'| 2020-23 tout | 2020-23 zone ≥70 % | 2024-26 tout | 2024-26 zone')
    for k in('l','g','e','rw','rwc','f_brut','f_cal','f_cal2','f_court','f_long','f_petit','f_plein'):show(k+' seul',deep(R[k]))
    print('--- mélanges, contre l app');m=lambda *a:deep(sum(R[k] for k in a)/len(a))
    for k in('g2','rwc','f_brut','f_cal','f_cal2','f_court','f_long','f_petit','f_plein'):show(f'l+g+e+{k}',m('l','g','e',k));show(f'  g remplacé par {k}',m('l',k,'e'))
    show('l+g+e+f_cal+f_cal2',m('l','g','e','f_cal','f_cal2'));show('l+f_cal+f_cal2+e',m('l','f_cal','f_cal2','e'));show('f_cal+e',m('f_cal','e'));show('l+f_cal',m('l','f_cal'));show('l+g+e+rwc+f_cal',m('l','g','e','rwc','f_cal'))
