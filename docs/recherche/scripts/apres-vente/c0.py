# où passe l'argent : une année type de la règle, trade par trade (modèle de l'app) : gain, temps placé, attente, plus bas atteint
import sys;sys.path[:0]=['../r38','../r35','../r37']
import a9;from a9 import *
if __name__=='__main__':
    ini7();T5,O,H,L,C,Z,hr,ag,bu=n1.D;Z=r8.zx('app');ok=G['base']&((G['age'][120]>=360)|(G['MA'][200]>1));up=G['MA'][200]>1
    n=len(T5);i0=np.searchsorted(T5,pd.Timestamp('2020-07-01',tz='UTC').timestamp());q=-1;R=[];lv=(7,9);last=i0;P=0;s0=-1
    k=i0
    while k<n:
        if q<0:
            if k%12==0:
                b=-1;bd=9
                for s in(0,1):
                    z=Z[s,lv[s],k]
                    if ok[s,k] and z==z and 1-z/O[s,k]<bd:bd=1-z/O[s,k];b=s
                s0=b
                if b>=0:P=Z[b,lv[b],k]
            if s0>=0 and L[s0,k]<=P:q=s0;f=min(P,O[s0,k]);kb=k
            k+=1
        else:
            t=f*1.02/F2;w=np.flatnonzero(H[q,kb+1:]>=t);e=kb+1+w[0] if len(w) else n-1
            R.append((pd.to_datetime(T5[kb],unit='s'),'BTC' if q==0 else 'ETH',f,(e-kb)/288,100*(L[q,kb:e+1].min()/f-1),(kb-last)/288,bool(up[q,kb]),100*(P and f/H[q,max(kb-2016,0):kb].max()-1)));last=e;q=-1;s0=-1;k=e+1
    D=pd.DataFrame(R,columns='date coin prix jours pire attente hausse chute7j'.split());D['an']=D.date.dt.year
    pd.set_option('display.width',200);print(D.groupby('an').agg(n=('prix','size'),place=('jours','sum'),attente=('attente','sum'),pire=('pire','min'),med=('jours','median')).round(1))
    print(D.sort_values('jours').tail(14).round(2).to_string());print('attentes longues');print(D.sort_values('attente').tail(12).round(2).to_string())
    print(D.groupby(['coin','hausse']).agg(n=('prix','size'),jours=('jours','mean'),med=('jours','median'),plus7=('jours',lambda x:100*(x>7).mean()),pire=('pire','median')).round(1))
