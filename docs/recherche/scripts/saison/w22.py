from w1 import *;c={}
for f in('w18_a','w18_m2','w18_h2','w21_0','w21_1','w18_d'): c.update(pd.read_pickle(R16+f+'.pkl'))
print('réapprendre tous les mois contre tous les 6 mois (régression + arbres)');rep({'sem2':c['sem2'],'mois2':c['mois2']},'sem2')
print('or, euro, stablecoin (arbres seuls)');rep({k:c[k] for k in('gb','or','euro','stable','tout')},'gb')
