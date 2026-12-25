import sys;sys.path.insert(0,__import__('os').environ.get('EV','../evolution'));import os;os.chdir(__import__('os').environ.get('EV','../evolution'));from ev import *
load_('chronos');load_('chronos_décalé')
if __name__=='__main__':report(run(list(GR2),4))
