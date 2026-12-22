import json,pickle;from w14 import *;import w14
data();XTs();P=pickle.load(open(R16+'P_F0t30.pkl','rb'))[0];FALL=FS_+['s72','fv','fr','zt','dz'];d=json.load(open('/home/user/Trade/tests/fixtures/rebond.json'));c=[]
for k in d:
    s=k['s'];i=int(np.flatnonzero(O[s]['d'].time.values==k['time'])[0]);x=pd.concat([FULL[s].iloc[[i]],XT[s].iloc[[i]]],axis=1).iloc[0];assert abs(O[s]['d'].open.astype(float).values[i]-k['open'])<.02
    c.append(dict(s=s,time=k['time'],open=k['open'],x=[round(float(x[f]),7) if f in x.index else 0 for f in FALL],p=[round(float(v)*100,2) for v in P[s][i]]));print(s,k['p'],c[-1]['p'])
json.dump(c,open('/home/user/Trade/tests/fixtures/rebond.json','w'),separators=(',',':'))
