# « zone calme depuis 72 h : exiger 2 points de plus » : coupure fine (20 à 50 %), par année de départ, et en retirant les départs qui contiennent chaque gros blocage
import d1,d2;from d1 import *
from d2 import job,nm
if __name__=='__main__':
    d1.job=job;QS=(.25,.28,.3,.32,.35,.38,.4,.45)
    VA=[(0,0,0,0,0)]+[(f,q,2,0,0) for f in(7,2) for q in QS]
    X=go(VA,nm);g=100*X[...,0].mean((2,3))/12;d=(g-g[:,:1]).mean(0)
    for i,v in enumerate(VA[1:],1):print(nm(v).ljust(44),'par an',' '.join(f'{y}:{d[i,WY==y].mean():+.2f}' for y in range(2020,2026)))
