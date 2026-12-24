from ev import *
load_('b1')
if __name__=='__main__':
    R=run(list(GR2));report(R);np.savez('../r25/b2.npz',**{f'r{i}':R[g] for i,g in enumerate(R)},noms=np.array(list(R)));print('fin')
