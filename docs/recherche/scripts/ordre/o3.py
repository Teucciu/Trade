# comme o1, mais « dans la zone maintenant » l'emporte sur l'ordre gardé : on achète tout de suite (c'est ce que dit l'app)
import o1;from o1 import *
import inspect,re
S=inspect.getsource(o1.sk.py_func).replace("def sk(","def sk3(").replace("                if not keep:","                if keep and O[s0,k]<=Zt[s0,k]:keep=False\n                if not keep:",1)
exec(S)
def jb3(c):
    sc,tg,lo,hi,m,mode,sd=c;T5,O,H,L,C,Z,hr,ag,bu=n1.D;hs=np.zeros(24,np.bool_);hs[n1.SCH[sc]]=1
    r=sk3(O,H,L,C,Z[tg],Z[lo],Z[hi],ag|bu,looks(T5,hr,hs,sd,.15),m,mode);return r[0]*5500,r[1],r[2],r[3],r[4]
if __name__=='__main__':
    from o2 import pr
    n1.TH[:]=[78.,80.,84.,88.];SC=['8h 12h 16h 20h 24h','8h 23h','chaque heure'];CF=[(84.,84.,88.,0,0),(84.,80.,88.,9.,1)]
    with ProcessPoolExecutor(3,initializer=init) as e:R=list(e.map(jb3,[(s,)+c+(d,) for s in SC for c in CF for d in range(8)],chunksize=4))
    for j,s in enumerate(SC):pr(s,CF,R[j*8*len(CF):],lambda i:0)
