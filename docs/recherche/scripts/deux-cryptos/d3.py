# les deux seules pistes un peu positives : réglages voisins, et 12 témoins décalés dans le temps
import d1,d2;from d1 import *
from d2 import job,nm
if __name__=='__main__':
    d1.job=job;SH=(60,120,180,240,300,420,480,540,600,660,780,840)
    VA=[(0,0,0,0,0)]+[(f,q,a,0,0) for f in(7,2) for q in(.2,.35,.5,.65) for a in(1,2,3,4)]+[(f,.35,2,0,s) for f in(7,2) for s in SH]
    X=go(VA,nm);g=100*X[...,0].mean((2,3))/12;d=(g-g[:,:1]).mean((0,2))
    for f,i0 in((7,33),(2,45)):z=d[i0:i0+12];r=d[VA.index((f,.35,2,0,0))];print(FE[f],f'vrai {r:+.2f} | témoins moyenne {z.mean():+.2f} écart type {z.std():.2f} max {z.max():+.2f} | {(z>=r).sum()} témoins sur 12 font aussi bien')
