# Banc d'essai : lignes BTC/ETH (2017+), variables supplémentaires connues à l'ouverture de l'heure t
import numpy as np,pandas as pd,pickle,time;import t12;from t12 import *;from scipy.stats import norm
R15='../r15/data/';R16='../r16/'
AL='BNB SOL XRP ADA DOGE LTC LINK AVAX DOT BCH ETC TRX ATOM UNI NEAR XLM'.split()
def alth():
    C=pd.DataFrame({a:pd.read_pickle(f'{R15}alt_{a}.pkl').set_index('time').close.astype(float) for a in AL}).sort_index();L=np.log(C);o={}
    for w in(4,24,72,168): r=L-L.shift(w);o[f'am{w}']=r.median(axis=1)*100;o[f'as{w}']=r.std(axis=1)*100;o[f'ad{w}']=(r<0).sum(axis=1)/r.notna().sum(axis=1)
    h=(C/C.rolling(24).max()-1);o['ah24']=h.median(axis=1)*100;h=(C/C.rolling(720).max()-1);o['ah720']=h.median(axis=1)*100
    return pd.DataFrame(o,index=C.index)
def ext(s,AH):
    d=O[s]['d'];o,h,l,c,v=[d[k].astype(float) for k in('open','high','low','close','volume')];t=d.time.values;F=pd.DataFrame(index=range(len(t)));r=np.log(c).diff();x=(np.log(h/l)**2/(4*np.log(2)))
    # saisonnalité de l'agitation (heure de la semaine), apprise sur le passé glissant d'un an
    how=((t//3600)+72)%168;lr=x.values/pd.Series(x).rolling(168).mean().values;n=len(t)
    F['wk']=[0]*n;wd=(((t//86400)+3)%7);we=(wd>=5)*1.;cw=np.r_[0,np.cumsum(np.r_[we,np.zeros(80)])]
    we2=((((t[-1]+3600*np.arange(1,81))//86400)+3)%7>=5)*1.;cw=np.r_[0,np.cumsum(np.r_[we,we2])];F['wk']=(cw[np.arange(n)+72]-cw[np.arange(n)])/72;F['wknow']=we
    ho=(t//3600)%24;F['hs']=np.sin(2*np.pi*ho/24);F['hc']=np.cos(2*np.pi*ho/24)
    prof=np.ones((n//168+2,168));M=pd.DataFrame({'w':np.arange(n)//168,'h':how,'x':np.clip(lr,0,12)}).pivot_table(index='w',columns='h',values='x');P=M.rolling(52,min_periods=8).mean().shift(1).reindex(range(n//168+1)).reindex(columns=range(168)).fillna(1.).values
    se=np.zeros(n);w_=np.arange(n)//168
    for k in range(72): se+=P[w_,(how+k)%168]/72
    F['sea72']=np.log(se);se=np.zeros(n)
    for k in range(6): se+=P[w_,(how+k)%168]/6
    F['sea6']=np.log(se)
    for w in(6,24,72,168,720): F[f'rv{w}']=np.log(np.sqrt(x.rolling(w).mean())*100).shift(1)
    dn=(r.clip(upper=0)**2);F['semi']=(dn.rolling(24).sum()/(r**2).rolling(24).sum()).shift(1);F['jump']=((r.abs()).rolling(24).max()/np.sqrt((r**2).rolling(24).sum())).shift(1)
    # prévision HAR de l'agitation des 72 h, ré-estimée chaque semestre sur le passé
    y=np.log(np.sqrt(x[::-1].rolling(72).mean()[::-1])*100);H=F[['rv6','rv24','rv72','rv168','rv720','sea72','wk','semi']].copy();H['c']=1.;H['r24']=((c.shift(1)/c.shift(25)-1)*100).clip(-20,20);H['r24a']=H.r24.abs();fv=np.full(n,np.nan);E=[t[4000]]+[e for e in cuts()[:-1]]+[9e18]
    ok=H.notna().all(axis=1).values&y.notna().values
    for a,b in zip(E[:-1],E[1:]):
        tr=ok&(t<a-73*3600)&(np.arange(n)>900)
        if tr.sum()<3000: tr=ok&(np.arange(n)>900)&(np.arange(n)<9000)
        w=np.linalg.lstsq(H.values[tr],y.values[tr],rcond=None)[0];z=(t>=a)&(t<b);fv[z]=H.values[z]@w
    F['fv']=fv;F['fr']=fv-F.rv24;sg=np.exp(fv)*np.sqrt(72);F['zt']=2.2/sg;F['pt']=2*(1-norm.cdf(F.zt));F['sg']=sg
    # marché large
    B=AH.reindex(t-3600).reset_index(drop=True)
    for k in B: F[k]=B[k].values
    for w in(4,24,72,168): F[f'ar{w}']=((c/c.shift(w)-1)*100).shift(1)-F[f'am{w}']
    # 5 minutes
    a=np.fromfile(f'../r14/data/{s}USDT5m.bin').reshape(-1,8);m=pd.DataFrame(a,columns=['t','o','h','l','c','v','tb','nt']).set_index('t');m.index=m.index.astype(int);m=m[~m.index.duplicated()].sort_index()
    rr=np.log(m.c).diff();q=pd.DataFrame(index=m.index);r2=rr**2
    for w,k in((12,'1h'),(72,'6h'),(288,'24h')):
        q['m5rv'+k]=np.log(np.sqrt(r2.rolling(w).mean()*12)*100);q['m5im'+k]=(2*m.tb-m.v).rolling(w).sum()/m.v.rolling(w).sum()*100
        q['m5dn'+k]=(m.v*(rr<0)).rolling(w).sum()/m.v.rolling(w).sum()
        q['m5jp'+k]=rr.abs().rolling(w).max()/np.sqrt(r2.rolling(w).sum());q['m5ac'+k]=(rr*rr.shift(1)).rolling(w).sum()/r2.rolling(w).sum()
    ts=m.v*m.c/m.nt.clip(lower=1);q['m5ts1h']=np.log(ts.rolling(12).mean()/ts.rolling(2016).mean());q['m5ts24h']=np.log(ts.rolling(288).mean()/ts.rolling(8640).mean())
    q['m5vp']=((2*m.tb-m.v).abs().rolling(288).sum()/m.v.rolling(288).sum());q['m5kyle']=np.log((rr.abs().rolling(288).sum()/(m.v*m.c).rolling(288).sum())/(rr.abs().rolling(8640).sum()/(m.v*m.c).rolling(8640).sum()))
    q=q.reindex(t-300).reset_index(drop=True)
    for k in q: F[k]=q[k].values
    return F.replace([np.inf,-np.inf],np.nan).astype('float32')
G_={'saison':['wk','wknow','hs','hc','sea72','sea6'],'agitation':['fv','fr','zt','pt','dz','semi','jump','rv6','rv72','rv168','rv720'],'marché':['am4','am24','am72','am168','as24','as72','ad4','ad24','ad72','ah24','ah720','ar4','ar24','ar72','ar168'],
 '5min':[f'm5{a}{b}' for a in('rv','im','dn','jp','ac') for b in('1h','6h','24h')]+['m5ts1h','m5ts24h','m5vp','m5kyle']}
def build():
    init();redef();A=rows12();AH=alth();X_=[];P=pickle.load(open('data/v24P.pkl','rb'))[0];A['p']=np.nan
    for s in('BTC','ETH'):
        F=ext(s,AH);m=(A.sy==s).values;i=np.searchsorted(O[s]['d'].time.values,A.t.values[m]);A.loc[m,'p']=P[s][i,np.searchsorted(GR,A.d.values[m])];x=F.iloc[i];x.index=A.index[m];X_.append(x)
    A=pd.concat([A,pd.concat(X_).sort_index()],axis=1);A['dz']=A.d/A.sg;A=A.astype({c:'float32' for c in A.columns if c not in('t','sy')});A['t']=A.t.astype(int);A.to_pickle(R16+'W.pkl');return A
if __name__=='__main__':
    t0=time.time();A=build();print(A.shape,round(time.time()-t0));z=A[A.t>=1.5778e9];print(z[sum(G_.values(),[])].isna().mean().sort_values().tail(5).to_dict())
    from sklearn.metrics import roc_auc_score as auc
    for nm,q in(('2020-23',z[z.t<1.704e9]),('2024+',z[z.t>=1.704e9])):
        for d in(2,5): w=q[q.d==d];print(nm,'baisse',d,'n',len(w),{k:round(auc(w.y[w[k].notna()],w[k][w[k].notna()]),3) for k in['p','vol24','vold','fv','wk','sea72','am24','ar24','ad24','m5rv24h','m5im24h','m5ts24h','semi','jump']})
