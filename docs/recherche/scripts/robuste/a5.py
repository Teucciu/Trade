# annonces américaines : inflation (CPI) et emploi 8 h 30 New York, Fed 14 h New York
from g0 import *;import json
CPI='2020:0714 0812 0911 1013 1112 1210|2021:0113 0210 0310 0413 0512 0610 0713 0811 0914 1013 1110 1210|2022:0112 0210 0310 0412 0511 0610 0713 0810 0913 1013 1110 1213|2023:0112 0214 0314 0412 0510 0613 0712 0810 0913 1012 1114 1212|2024:0111 0213 0312 0410 0515 0612 0711 0814 0911 1010 1113 1211'
NFP='2020:0702 0807 0904 1002 1106 1204|2021:0108 0205 0305 0402 0507 0604 0702 0806 0903 1008 1105 1203|2022:0107 0204 0304 0401 0506 0603 0708 0805 0902 1007 1104 1202|2023:0106 0203 0310 0407 0505 0602 0707 0804 0901 1006 1103 1208|2024:0105 0202 0308 0405 0503 0607 0705 0802 0906 1004 1101 1206'
FED='2020:0729 0916 1105 1216|2021:0127 0317 0428 0616 0728 0922 1103 1215|2022:0126 0316 0504 0615 0727 0921 1102 1214|2023:0201 0322 0503 0614 0726 0920 1101 1213|2024:0131 0320 0501 0612 0731 0918 1107 1218|2025:0129 0319 0507 0618 0730 0917 1029 1210|2026:0128 0318 0429 0617 0729 0916 1028 1209'
def ps(s):return [f'{a[:4]}-{x[:2]}-{x[2:]}' for a in s.split('|') for x in a[5:].split()]
an=json.load(open(HERE+'ann.json'));ts=lambda d,h:np.array([pd.Timestamp(x+' '+h,tz='America/New_York').timestamp() for x in d])
EV={'inflation':ts(ps(CPI)+an['10'],'08:30'),'emploi':ts(ps(NFP)+an['50'],'08:30'),'Fed':ts(ps(FED),'14:00')};EV['les trois']=np.sort(np.concatenate(list(EV.values())))
def mask(e,b,a,sh):
    T5=n1.D[0];m=np.ones(len(T5),bool)
    for x in e+sh*86400:i,j=np.searchsorted(T5,[x-b*3600,x+a*3600]);m[i:j]=False
    return m
def J(c):
    if c[0]=='app':return run(G['base'],runs=RUNS)
    n,b,a,sh=c;return run(G['base']&mask(EV[n],b,a,sh),runs=RUNS)
if __name__=='__main__':
    ini7();T5,O,H,L,C=n1.D[:5]
    for n in('inflation','emploi','Fed'):
        i=np.searchsorted(T5,EV[n]);i=i[i<len(T5)-400];r=(H[0]-L[0])/O[0];ref=np.median(np.stack([r[i-288*d] for d in(1,2,5,6,7)]),0);k=r[i]/ref;print(n,len(i),'bougie 5 min / jours voisins : médiane',round(np.median(k),1),'| jours où elle ne bouge pas (<1,2) :',[str(pd.Timestamp(T5[x],unit='s').date()) for x,q in zip(i,k) if q<1.2])
    CF=[('app',0,0,0)]+[(n,b,a,0) for n in EV for b,a in((6,0),(12,0),(24,0),(48,0),(12,6),(24,24),(0,12),(0,24))]
    with ProcessPoolExecutor(4,initializer=ini7) as e:
        X=np.array(list(e.map(J,CF,chunksize=2)));table([' '.join(map(str,c)) for c in CF],X,top=12)
        g=X[...,0].mean((1,2))*100/12;b=CF[g[1:].argmax()+1];P_=[(b[0],b[1],b[2],s) for s in(-12,-9,-5,-4,-3,3,4,5,9,10,11,12)];Y=np.array(list(e.map(J,P_)))
        print('meilleur',b,round(g.max(),2),'app',round(g[0],2),'témoins décalés de quelques jours :',np.round(Y[...,0].mean((1,2))*100/12,2))
