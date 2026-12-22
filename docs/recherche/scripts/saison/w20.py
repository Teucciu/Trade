from w1 import *;import glob
c={}
for f in glob.glob(R16+'w1[028]_*.pkl'): c.update(pd.read_pickle(f))
B=c['base'];M=lambda *k:np.mean([c[x] if isinstance(x,str) else x for x in k],0)
o={'base':B,**{'· '+k:c[k] for k in('nn16','nn8x11','nn32','mono','resid')},'base+nn16':(3*B+c['nn16'])/4,'base+nn8x11':(3*B+c['nn8x11'])/4,'base+nn32':(3*B+c['nn32'])/4,'base+nn tous':(3*B+c['nn16']+c['nn32']+c['nn8x11'])/6,'arbres→mono':M('lin8b','mono','et_l800'),'arbres→resid':M('lin8b','resid','et_l800'),'lin→nn8x11':M('nn8x11','x_col15','et_l800'),'+resid':(3*B+c['resid'])/4,'+mono+resid+nn':(3*B+c['resid']+c['mono']+c['nn16'])/6}
rep(o,'base')
