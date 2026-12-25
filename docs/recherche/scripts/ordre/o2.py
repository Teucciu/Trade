# voisins, « ne jamais changer de crypto », cible 80 % (3 paliers), et écart apparié par trimestre
import o1;from o1 import *
n1.TH[:]=[74.,76.,78.,79.,80.,81.,82.,84.,86.,87.,88.,89.,90.]
def pr(s,CF,R,base):
    print(s);rng=np.random.default_rng(0);V=[np.mean([x[0] for x in R[8*i:8*i+8]],0) for i in range(len(CF))]
    for i,c in enumerate(CF):
        v=V[i];nd=len(v);y=pd.date_range('2020-07-01',periods=nd).year.values;p=np.diff(v,prepend=0);d=(p-np.diff(V[base(i)],prepend=0))[:nd//91*91].reshape(-1,91).sum(1);bs=np.array([d[rng.integers(0,len(d),len(d))].mean() for _ in range(2000)])*365/91;X=R[8*i:8*i+8]
        print(f"  cible {c[0]:.0f} {'reposé' if not c[4] else f'gardé {c[1]:.0f}-{c[2]:.0f} m {c[3]}':22s} {v[-1]/nd*365:+6.0f}/an | 20-22 {p[y<2023].sum():+6.0f} 23-26 {p[y>=2023].sum():+6.0f} | écart {d.mean()*365/91:+5.0f} (de {np.quantile(bs,.05):+.0f} à {np.quantile(bs,.95):+.0f}) | changements/mois {np.mean([x[3] for x in X])/nd*30.4:3.0f}")
if __name__=='__main__':
    SC=['8h 12h 16h 20h 24h','8h 23h'];CF=[(84.,84.,0,0,0)]+[(84.,lo,hi,9.,1) for lo in(79.,80.,81.) for hi in(87.,88.,89.,90.)]+[(80.,80.,0,0,0)]+[(80.,lo,hi,9.,1) for lo in(74.,76.,78.) for hi in(82.,84.,86.)]
    with ProcessPoolExecutor(3,initializer=init) as e:R=list(e.map(jb,[(s,)+c+(d,) for s in SC for c in CF for d in range(8)],chunksize=8))
    for j,s in enumerate(SC):pr(s,CF,R[j*8*len(CF):],lambda i:0 if i<13 else 13)
