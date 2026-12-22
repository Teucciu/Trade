# À quelle fréquence faut-il ajuster l'ordre ? + résultats par année
import pickle,t4;from t4 import *
GR=np.array([0,.5,1,1.5,2,2.5,3,4,5,6,8,10.]);P=pickle.load(open('data/v24P.pkl','rb'))[0]
L={s:lev((GR,P),s,.77)[0] for s in X}
for k,hs in((1,'chaque heure'),(3,'3 h'),(6,'6 h'),(8,'8 h'),(12,'12 h'),(24,'24 h')):
    lv={s:np.repeat(L[s][::k],k)[:len(L[s])] for s in X};show(hs,lv)
# jour seulement : ajusté à 7 h, 12 h, 18 h, 22 h UTC
lv={}
for s in X: h=(X[s]['t']//3600)%24;q=pd.Series(np.where(np.isin(h,(7,12,18,21)),np.nan_to_num(L[s],nan=-1),np.nan)).ffill().replace(-1,np.nan).values;lv[s]=q
show('4 fois par jour',lv)
for y in range(2020,2027):
    R=allw(L,f'{y}-01-01' if y>2020 else '2020-07-01',f'{y+1}-01-01' if y<2026 else None);r=np.vstack(R);print(y,'gain moyen 6 mois',round(r[:,0].mean()),'perdantes',round(100*(r[:,0]<0).mean()),'%')
