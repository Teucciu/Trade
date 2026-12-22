import pickle,json,numpy as np,sys
sys.path.insert(0,'.');P,F=pickle.load(open('data/v24P.pkl','rb'));from t4 import X
o={}
for s in F: k=range(len(F[s])-22000,len(F[s]),37);o[s]=dict(i=list(k),x=F[s].iloc[list(k)].round(9).values.tolist(),p=(P[s][list(k)]*100).round(6).tolist(),k=list(F[s].columns))
json.dump(o,open('data/parite.json','w'))
