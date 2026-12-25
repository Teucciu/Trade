import eq1;from eq1 import *
CF.clear();CF['app seule']={}
for on in(.93,.95,.97,.98):
    for tp,sl in((.04,.03),(.06,.03),(.06,.04),(.08,.04),(.1,.05)):CF[f'app + équipe ≥{on} +{tp*100:.0f}/−{sl*100:.0f}']=dict(on=on,tp=tp,sl=sl)
for lw,lo in((82,.5),(82,.8),(82,.93),(80,.5),(80,.7),(80,.9),(80,.95),(80,.8)):CF[f'app, zone {lw} si équipe ≥{lo}']=dict(low=lw,lo=lo)
CF['zone 82 toujours']=dict(low=82,lo=-1);CF['zone 80 toujours']=dict(low=80,lo=-1)
if __name__=='__main__':show(CF,[sys.argv[1]],int(sys.argv[2]))
