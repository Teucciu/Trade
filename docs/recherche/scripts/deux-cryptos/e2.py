# même question avec les vraies zones heure par heure des deux cryptos : distance de l'autre à sa propre zone (baisse isolée ou commune)
import os,sys;os.chdir('../r21');sys.path[:0]=['../r21','../r25'];from ev import *
import glob
Z={};Pz={}
for s in('BTC','ETH'):
    a=np.concatenate([np.fromfile(f).reshape(-1,20) for f in sorted(glob.glob(f'../r35/zf-app-{s}-*.bin'))]);H=h1(s);i=np.searchsorted(H['t'],a[:,0]);i=np.minimum(i,len(H['t'])-1);Z[s]=(a[:,0],1-a[:,1:]/H['o'][i][:,None])
def at(s,tt,l):T,v=Z[s];i=np.clip(np.searchsorted(T,tt,'right')-1,0,len(T)-1);return np.where((tt-T[i]<3600)&(tt>=T[0]),v[i,l],np.nan)
def fam(shift):
    X=np.full((len(t),5),np.nan)
    for e,s,o,l,lo2 in((False,'BTC','ETH',7,9),(True,'ETH','BTC',9,7)):
        m=eth==e;tt=t[m]-shift;a=at(o,tt,lo2);b=at(o,tt,0);c=at(s,tt,l);X[m]=np.c_[a,b,c,a-c,a-D[m]/100]
    return X
N='distance de l autre a sa zone';GR2[N]=fam(0)
for w in(5,13,27):GR2[f'témoin décalé {w} semaines']=fam(w*604800)
if __name__=='__main__':
    yr=pd.to_datetime(t,unit='s').year.values;X=GR2[N];print('présent',np.isfinite(X).mean(0).round(2))
    for th in(.75,.80):
        for j,nm in((0,'distance de l autre'),(3,'écart des distances')):
            hi=np.isfinite(app)&(app>=th)&np.isfinite(X[:,j])
            for lab,p in(('2020-22',yr<2023),('2023-26',yr>=2023)):
                q=np.quantile(X[hi&(yr<2023),j],[.2,.4,.6,.8]);b=np.digitize(X[:,j],q);r=[]
                for i in range(5):w=hi&p&(b==i);r.append(f'{100*app[w].mean():.1f}→{100*y[w].mean():.1f} ±{200*se(y[w].astype(float),t[w]):.0f} ({w.sum()})')
                print(f'{100*th:.0f} % et plus, {nm}, {lab} : du plus proche au plus loin',' | '.join(r))
    R=run(list(GR2),4);report(R);report(R,1.)
