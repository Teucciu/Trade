from bench import *
F=lambda x:x['F']
T=lambda x:(~(F(x).tight20<1.)).values
def tight(x,w,b,th):
    h,l=pd.Series(x['high']),pd.Series(x['low']); r=h.rolling(w*24).max()/l.rolling(w*24).min()-1
    return ~((r/r.rolling(b*24,min_periods=1000).median()).shift(1)<th).values
V={'classique':lambda x:{}}
for w in (7,14,20,30):
    for b in (90,180,365):
        for th in (.85,1.,1.15): V[f'range {w} j / médiane {b} j ≥ {th}']=lambda x,w=w,b=b,th=th:dict(ok=tight(x,w,b,th))
for th in (8,10,12,15,18): V[f'range 20 j ≥ {th} % (absolu)']=lambda x,th=th:dict(ok=~(F(x).rng20<th).values)
for th in (.9,1.,1.1): V[f'vol 24 h / 30 j ≥ {th}']=lambda x,th=th:dict(ok=~(F(x).volratio<th).values)
table(V,'classique')
print('\nENTRÉES (achat à l’ouverture suivant le signal)')
def fvg(x):
    o,h,l,c=[pd.Series(x[k]) for k in('open','high','low','close')]; a=(h-l).rolling(24).mean()
    up=(l>h.shift(2))&((c.shift(1)-o.shift(1))>1.5*a.shift(1)); top=l.where(up).ffill(limit=72); bot=h.shift(2).where(up).ffill(limit=72)
    return ((l<=top)&(c>bot)&~up&(l.shift(1)>top)).shift(1).fillna(False).values
def ob(x):
    o,h,l,c=[pd.Series(x[k]) for k in('open','high','low','close')]; brk=(c>h.shift(1).rolling(24).max())
    red=(c<o); ot=h.where(red).ffill(); obt=ot.where(brk&~brk.shift(1).fillna(False)).ffill(limit=168)
    return ((l<=obt)&(l.shift(1)>obt)&(c>obt*.985)).shift(1).fillna(False).values
def conf(x): # P1 touché dans les 12 h puis clôture > plus haut de la bougie d'avant
    h,l,c=[pd.Series(x[k]) for k in('high','low','close')]; tch=(l<=pd.Series(x['hi'])*.98).rolling(12).max()>0
    return (tch&(c>h.shift(1))).shift(1).fillna(False).values
sg={'P1 confirmé (clôture > haut précédent)':conf,'AMD bas asiatique repris':lambda x:(F(x).amdL==1).values,'spring/balayage 1 j':lambda x:((F(x).sweep1==1)|(F(x).spring1==1)).values,'spring/balayage 7 j':lambda x:((F(x).sweep7==1)|(F(x).spring7==1)).values,'FVG haussier retesté':fvg,'order block retesté':ob,'n’importe quand':lambda x:np.ones(len(x['t']),bool)}
E=lambda x,m:np.where(m,1e12,0.)
V={'classique':lambda x:{},'P1 + range large':lambda x:dict(ok=T(x))}
for k,f in sg.items(): V['E: '+k]=lambda x,f=f:dict(hi=E(x,f(x)))
for k,f in sg.items(): V['E+range large: '+k]=lambda x,f=f:dict(hi=E(x,f(x)),ok=T(x))
for k,f in sg.items(): V['E+range large+pas Stage4(50j): '+k]=lambda x,f=f:dict(hi=E(x,f(x)),ok=T(x)&(F(x).stM!=4).values)
table(V,'classique')
