from ev import *;from g1 import HZ,Y,t,yr
P=np.full((len(t),8,2),np.nan);import glob
for f in glob.glob('P1-*.npy'):q=np.load(f);P=np.where(np.isfinite(q),q,P)
np.save('P1.npy',P);show(P,Y,t,HZ,range(8),('arbres','droite'),[('2020-23',yr<2024),('2024-26',yr>=2024)])
