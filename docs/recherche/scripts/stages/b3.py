from bench import *
F=lambda x:x['F']
T=lambda x:(~(F(x).tight20<1.)).values
v30=lambda x:F(x).vold.fillna(3).values
def by(cond,a,b): return np.where(cond,a,b)
V={'classique':lambda x:{},'pas serré <1':lambda x:dict(ok=T(x))}
B={
'écart P2/P3 3 %':lambda x:dict(s2=3.),
'écart P2/P3 4 %':lambda x:dict(s2=4.),
'écart = 0,6×vol 30 j (1,5-5)':lambda x:dict(s2=np.clip(.6*v30(x),1.5,5)),
'écart = 0,8×vol 30 j (1,5-6)':lambda x:dict(s2=np.clip(.8*v30(x),1.5,6)),
'écart = 2 si Stage 2 (50j), 4 sinon':lambda x:dict(s2=by(F(x).stM==2,2,4)),
'écart = 2 si Stage 2 (50j), 3 sinon':lambda x:dict(s2=by(F(x).stM==2,2,3)),
'écart = 4 si Stage 4 (50j), 2 sinon':lambda x:dict(s2=by(F(x).stM==4,4,2)),
'P1 −1 % si Stage 2 (50j)':lambda x:dict(s1=by(F(x).stM==2,1,2)),
'P1 −4 % si Stage 3-4 (50j)':lambda x:dict(s1=by(F(x).stM.isin([3,4]),4,2)),
'P1 = 0,6×vol 30 j':lambda x:dict(s1=np.clip(.6*v30(x),1,5)),
'gain 3 % en Stage 2 (50j)':lambda x:dict(g=by(F(x).stM==2,3,2)),
'gain 3 % partout':lambda x:dict(g=3.),
'gain 4 % en Stage 2 (30 sem.)':lambda x:dict(g=by(F(x).stL==2,4,2)),
'gain = 0,7×vol 30 j (1,5-5)':lambda x:dict(g=np.clip(.7*v30(x),1.5,5)),
'gain 1,5 % en Stage 4 (50j)':lambda x:dict(g=by(F(x).stM==4,1.5,2)),
'P1+P2/P3+gain ∝ vol 30 j (0,7×)':lambda x:dict(s1=np.clip(.7*v30(x),1,5),s2=np.clip(.7*v30(x),1.5,5),g=np.clip(.7*v30(x),1.5,5)),
}
for k,f in B.items(): V[k]=f
for k,f in B.items(): V['SERRÉ + '+k]=lambda x,f=f:dict(ok=T(x),**f(x))
table(V,'classique')
