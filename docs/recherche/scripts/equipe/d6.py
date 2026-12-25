# version app : « calme » mesuré sur les bougies jour terminées (7 jours, classées sur 1 an) ; reste identique
import d5;from d5 import *
def dayf(d,N,q):
    g=(d.index//86400);D_=d.groupby(g).agg(h=('high','max'),l=('low','min'));s=np.sqrt((np.log(D_.h/D_.l)**2).rolling(7).mean());r=s.rolling(N,min(N,200)).rank(pct=True);j=(d.index+3600)//86400-1   # dernier jour terminé à la clôture de l'heure
    return r.reindex(j).values<=q
def go(s,N=300,q=.4,e=.8,v=0.):
    d=load(s);f=feats(d);u=.02 if s in('BTC','ETH') else round(.02*float(f['s0'].median())/.0062,3);y=first(d,u);ok=np.isin(y,(1,-1));yr=pd.to_datetime(d.index,unit='s').year.values;m=dayf(d,N,q)&((f['r24']>=e)&(f['r48']>=e)&(f['v3']>v)).values;o=[]
    for z in range(2018,2027):
        a=m&ok&(yr==z);b=ok&(yr==z)
        if b.sum()>1000:o.append((z,int(a.sum()),(y[a]==1).sum(),(y[b]==1).mean()))
    st=[];l=-99
    for x in np.flatnonzero(m):
        if x-l>24:st.append(x)
        l=x
    st=np.array(st);return s,o,(len(st),(y[st]==1).sum(),np.isin(y[st],(1,-1)).sum()),m.mean(),d.index[m][-6:]
S=['BTC','ETH']+[os.path.basename(x)[4:-4] for x in sorted(glob.glob('../r15/data/alt_*.pkl')) if 'rows' not in x]
if __name__=='__main__':
    V=[dict(),dict(N=250),dict(N=365),dict(q=.3),dict(q=.5),dict(e=.6),dict(e=1.),dict(v=-.1),dict(v=.1)]
    with ProcessPoolExecutor(4) as e:R=[[e.submit(go,s,**k) for s in S] for k in V];R=[[x.result() for x in r] for r in R]
    for k,r in zip(V,R):
        f=lambda O:f'{100*sum(x[2] for x in O)/sum(x[1] for x in O):.0f} % ({100*sum(x[2]-x[1]*x[3] for x in O)/sum(x[1] for x in O):+.1f})'
        A=[x for z in r[:2] for x in z[1]];B=[x for z in r[2:] for x in z[1]];print(f'{str(k):14s} BTC {f(r[0][1])} ETH {f(r[1][1])} | 2 : {f(A)} avant 2024 {f([x for x in A if x[0]<2024])} depuis {f([x for x in A if x[0]>=2024])} | par an',' '.join(f'{100*sum(x[2]-x[1]*x[3] for x in A if x[0]==q)/max(1,sum(x[1] for x in A if x[0]==q)):+.0f}' for q in range(2018,2027)),f'| 16 autres {f(B)} | débuts BTC {100*r[0][2][1]/r[0][2][2]:.0f} % de {r[0][2][0]}, ETH {100*r[1][2][1]/r[1][2][2]:.0f} % de {r[1][2][0]} | heures {100*(r[0][3]+r[1][3])/2:.1f} %')
    print([pd.to_datetime(x,unit='s') for x in R[0][0][4][-2:]],[pd.to_datetime(x,unit='s') for x in R[0][1][4][-2:]])
