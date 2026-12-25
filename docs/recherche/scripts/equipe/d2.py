import re;s=open('b3.py').read().replace("'b2.pkl'","'d1.pkl'").split("if __name__")[0];exec(s)
for c in('base','souches'):
    a,x,b,d=[rk(D[f'{f}|Y1|{c}']) for f in('scanner','x_scanner','graphique','deux')];M=rk((a+b)/2);Mx=rk((x+b)/2);A3=rk((a+b+d)/3)
    for nm,v in(('scanner (prix, volume)',a),('scanner complet',x),('graphique',b),('moyenne',M),('moyenne, scanner complet',Mx),('un seul modèle',d),('moyenne des 3',A3)):ev(v>=.93,f'{c} {nm} 7 % hauts')
    ev(A3>=.98,f'{c} moyenne des 3, 2 % hauts');ev(A3<=.07,f'{c} moyenne des 3, 7 % bas');ev(A3<=.3,f'{c} moyenne des 3, 30 % bas')
    for lb,p in(('20-23',yr<2024),('24-26',yr>=2024)):print('   déciles',lb,' '.join(f'{100*(D.Y1[p&(A3>=x)&(A3<x+.1001)&np.isin(D.Y1,(1,-1))]==1).mean():.0f}' for x in np.arange(0,1,.1)))
