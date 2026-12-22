# Variantes de la prévision d'agitation : fenêtre de la saisonnalité, HAR récent, amplitude vers le haut, agitation des autres cryptos / de l'autre actif
from w0 import *
def parts(s,AV):
    d=O[s]['d'];o,h,l,c=[d[k].astype(float) for k in('open','high','low','close')];t=d.time.values;n=len(t);x=(np.log(h/l)**2/(4*np.log(2)));r=np.log(c).diff();how=((t//3600)+72)%168;lr=np.clip(x.values/x.rolling(168).mean().values,0,12)
    M=pd.DataFrame({'w':np.arange(n)//168,'h':how,'x':lr}).pivot_table(index='w',columns='h',values='x').reindex(columns=range(168));w_=np.arange(n)//168;o_={}
    for W in(13,26,52,104):
        P=M.rolling(W,min_periods=8).mean().shift(1).reindex(range(n//168+1))
        P=(P+P.shift(1,axis=1).fillna(P)+P.shift(-1,axis=1).fillna(P))/3;P=P.fillna(1.).values;se=np.zeros(n)
        for k in range(72): se+=P[w_,(how+k)%168]/72
        o_[W]=np.log(se)
    y=np.log(np.sqrt(x[::-1].rolling(72).mean()[::-1])*100)
    ru=pd.Series(np.log(h[::-1].rolling(72).max()[::-1].values/o.values)*100)
    H=pd.DataFrame({f'rv{w}':np.log(np.sqrt(x.rolling(w).mean())*100).shift(1) for w in(6,24,72,168,720)});z=((c.shift(1)/c.shift(25)-1)*100).clip(-20,20);H['r24']=z;H['r24a']=z.abs();z=((c.shift(1)/c.shift(169)-1)*100).clip(-40,40);H['r7']=z;H['r7a']=z.abs()
    H['dd']=((c.shift(1)/h.shift(1).rolling(720).max()-1)*100);H['hi24']=((c.shift(1)/h.shift(1).rolling(24).max()-1)*100)
    b=O['ETH' if s=='BTC' else 'BTC']['d'];xb=(np.log(b.high.astype(float)/b.low.astype(float))**2);xb.index=b.time;xb=np.log(np.sqrt(xb.rolling(24).mean())*100).reindex(t-3600).values;H['oth']=xb
    B=AV.reindex(t-3600);H['alt24']=B['24'].values;H['alt168']=B['168'].values;return t,y,ru,H,o_
def fit(t,y,X,hl=None,win=None):
    n=len(t);X=np.c_[X.values,np.ones(n)];ok=np.isfinite(X).all(1)&np.isfinite(y.values);f=np.full(n,np.nan)
    for a,b in zip([t[4000]]+cuts()[:-1],cuts()):
        tr=ok&(t<a-73*3600)&(np.arange(n)>900)
        if tr.sum()<3000: tr=ok&(np.arange(n)<9000)
        if win: tr&=t>=a-win*365*86400
        w=np.sqrt(.5**((a-t[tr])/(365*86400*hl))) if hl else np.ones(tr.sum());k=np.linalg.lstsq(X[tr]*w[:,None],y.values[tr]*w,rcond=None)[0];z=(t>=a)&(t<b);f[z]=X[z]@k
    return f
if __name__=='__main__':
    init();redef();C={}
    for a in AL: q=pd.read_pickle(f'{R15}alt_{a}.pkl').set_index('time');C[a]=np.log(q.high.astype(float)/q.low.astype(float))**2
    C=pd.DataFrame(C).sort_index();AV=pd.DataFrame({str(w):np.log(np.sqrt(C.rolling(w,min_periods=w//2).mean())*100).median(axis=1) for w in(24,168)});W=pd.read_pickle(R16+'W.pkl');out={}
    for s in('BTC','ETH'):
        t,y,ru,H,S_=parts(s,AV);B=['rv6','rv24','rv72','rv168','rv720','r24','r24a'];V={}
        V['sans saison']=fit(t,y,H[B])
        for w in(13,26,52,104): V[f'saison {w} sem']=fit(t,y,H[B].assign(s=S_[w]))
        for hl in(1,2): V[f's26, récent {hl}a']=fit(t,y,H[B].assign(s=S_[26]),hl=hl)
        V['s26+contexte']=fit(t,y,H[B+['r7','r7a','dd','hi24']].assign(s=S_[26]));V['s26+autre actif']=fit(t,y,H[B+['oth']].assign(s=S_[26]));V['s26+alts']=fit(t,y,H[B+['oth','alt24','alt168']].assign(s=S_[26]))
        V['hausse max']=fit(t,np.log(ru.clip(lower=.1)),H[B+['r7','r7a','dd','hi24']].assign(s=S_[26]));V['hausse max, 2a']=fit(t,np.log(ru.clip(lower=.1)),H[B+['r7','r7a','dd','hi24']].assign(s=S_[26]),hl=2)
        m=W.sy.values==s;i=np.searchsorted(t,W.t.values[m]);out[s]=(m,i,V,y)
        for k,f in V.items():
            r=f'{s} {k:18s}'
            for a,b in((1.5778e9,1.704e9),(1.704e9,9e18)): z=(t>=a)&(t<b)&np.isfinite(y.values)&np.isfinite(f);r+=f' R2 {1-((y-f)[z]**2).mean()/y[z].var():.3f}'
            ww=W[m];g=pd.Series(f).ffill().values[i]
            for a,b in((1.5778e9,1.704e9),(1.704e9,9e18)):
                q=(ww.t>=a)&(ww.t<b);r+=' | auc '+' '.join(f'{auc(ww.y[q&(ww.d==dd)],g[(q&(ww.d==dd)).values]):.3f}' for dd in(0,1,2,3))
            print(r,flush=True)
    pickle.dump({s:(v[1],v[2]) for s,v in out.items()},open(R16+'w4.pkl','wb'))
