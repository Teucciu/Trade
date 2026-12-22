# reach : garder l'état complet ou l'agitation (et l'heure) seulement ?
from m1 import *
D=pickle.load(open('data/m1d.pkl','rb'))
for k in('up','dn'):
    X,x,T,_,Y,t=D[k];r=[]
    for nm,keep in(('complet',range(18)),('sans direction',[0,1,2,3,4,5,11,14,15,16,17])):
        Z=np.zeros_like(X);Z[:,list(keep)]=X[:,list(keep)];b=[]
        for y in range(2021,2027): tr=t<YR(y)-170*3600;te=(t>=YR(y))&(t<YR(y+1));p=sg(fit(design(Z[tr],x[tr],T[tr]),Y[tr]),design(Z[te],x[te],T[te]));b.append(((p-Y[te])**2).mean())
        print(k,nm,np.round(b,4),round(np.mean(b),4))
