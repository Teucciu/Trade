from bench import *
F=lambda x:x['F']
def tight(x,w,b,th):
    h,l=pd.Series(x['high']),pd.Series(x['low']); r=h.rolling(w*24).max()/l.rolling(w*24).min()-1
    return ~((r/r.rolling(b*24,min_periods=1000).median()).shift(1)<th).values
A=lambda x,d:x['hi']*0+1e12 if d is None else x['hi']
for x in X.values(): x['hinan']=np.nan_to_num(x['hi'])
P1={'P1 −2 %':2.,'P1 −1,5 %':1.5,'P1 −1 %':1.,'P1 −0,5 %':.5,'P1 maintenant':None}
R={'':None,' · R14/180≥1,15':(14,180,1.15),' · R20/365≥1,15':(20,365,1.15),' · R20/180≥1':(20,180,1.)}
V={}
for r,a in R.items():
    for p,q in P1.items():
        def f(x,a=a,q=q):
            k={} if a is None else dict(ok=tight(x,*a))
            if q is None: k['hi']=np.full(len(x['t']),1e12)
            else: k['s1']=q
            return k
        V[p+r]=f
table(V,'P1 −2 %')
print()
A80=lambda x:~(x['app']<80)
V2={'app ≥80 (P1 −2 %)':lambda x:dict(ok=A80(x))}
for k,f in V.items(): V2[k]=f
for k,f in V.items():
    def g(x,f=f):
        d=f(x); d['ok']=d.get('ok',True)&A80(x); return d
    V2['80+ '+k]=g
table(V2,'app ≥80 (P1 −2 %)',T0='2024-07-01',cuts=('2024','2025','2026','2027'))
