from toucher import *
import datetime as dt
H=[]
def nth(y,m,wd,n): d=dt.date(y,m,1);d+=dt.timedelta((wd-d.weekday())%7+7*(n-1));return d
def last(y,m,wd): d=dt.date(y,m+1,1)-dt.timedelta(1);return d-dt.timedelta((d.weekday()-wd)%7)
for y in range(2020,2027):
    H+=[nth(y,1,0,3),nth(y,2,0,3),last(y,5,0),dt.date(y,7,4),nth(y,9,0,1),nth(y,11,3,4),dt.date(y,12,25),dt.date(y,1,1)]
fer=np.array(sorted((x-dt.date(1970,1,1)).days*86400 for x in H));noel=np.array([(dt.date(y,12,24)-dt.date(1970,1,1)).days*86400 for y in range(2020,2027)])
if __name__!="__main__": D={}
rows=[]
for s in D:
    d=D[s];T=d['T'];j0=np.searchsorted(T,d['t']);n=len(j0);lo=d['lo'];ml=np.array([lo[j:j+72].min() if j+72<len(lo) else np.nan for j in j0])
    # touches de la zone à 80 % déjà vues dans les 24 h / 72 h
    z=np.full(n,np.nan);g=np.arange(0,10.01,.25)
    for i in range(n):
        c=np.interp(g,GR,d['c'][i]);k=np.flatnonzero(c>=80)
        if len(k): z[i]=d['o'][i]*(1-g[k[0]]/100)
    hl=np.array([lo[j:j+12].min() for j in j0]);hit=(hl<=z).astype(float);C=np.r_[0,np.cumsum(hit)];
    p24=np.array([C[i]-C[max(0,i-24)] for i in range(n)]);p72=np.array([C[i]-C[max(0,i-72)] for i in range(n)])
    for k,dd in enumerate(GR):
        lv=d['o']*(1-dd/100);ok=np.flatnonzero((ml<=lv)|(dd==0))
        for i in ok:
            j=j0[i]
            if dd>0: j=j+int(np.argmax(lo[j:j+72]<=lv[i]))+1
            if j+864>=len(T): continue
            t=d['t'][i];u=1000. if s=='BTC' else 50.;m=lv[i]%u/u
            rows.append((t,s=='ETH',dd,*d['P'][i,k],d['c'][i][k],float(d['fm'][j]>=lv[i]*G),p24[i],p72[i],m,i))
if __name__=="__main__": q=pd.DataFrame(rows,columns='t eth d l g e p y p24 p72 rond i'.split());q.to_pickle('q.pkl');print(len(q))
