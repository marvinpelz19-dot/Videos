# Erzeugt assets/planet_extra.jpg: Rot = Wolken, Grün = Stadtlichter. Selbst berechnet, nahtlos in Längsrichtung.
import numpy as np
from PIL import Image, ImageFilter
W,H=1024,512; r=np.random.default_rng(45127)
lon=np.linspace(0,2*np.pi,W,endpoint=False); lat=np.linspace(np.pi/2,-np.pi/2,H); lo,la=np.meshgrid(lon,lat)
P=np.stack([np.cos(la)*np.cos(lo),np.sin(la),np.cos(la)*np.sin(lo)],-1)
def lattice(n=64): return r.random((n,n,n))
G=lattice()
def noise(p):
    i=np.floor(p).astype(int); f=p-i; f=f*f*(3-2*f); o=0
    for dx in (0,1):
        for dy in (0,1):
            for dz in (0,1): o=o+G[(i[...,0]+dx)%64,(i[...,1]+dy)%64,(i[...,2]+dz)%64]*np.where(dx,f[...,0],1-f[...,0])*np.where(dy,f[...,1],1-f[...,1])*np.where(dz,f[...,2],1-f[...,2])
    return o
def fbm(p,o=6):
    s=0;a=.5
    for k in range(o): s=s+a*noise(p); p=p*2.07+13.1; a*=.52
    return s
sm=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
warp=np.stack([fbm(P*2.2+k,4) for k in (3,19,41)],-1)
c=fbm(P*np.array([2.6,5.2,2.6])+warp*2.6+20); cl=sm(.50,.72,c)*(.55+.45*fbm(P*22+7,3)*1.6)
land=sm(.44,.56,fbm(P*2.4+50,5)); dicht=sm(.45,.75,fbm(P*7+80,4))*land*np.clip(np.cos(la)*1.3-.15,0,1)
city=np.zeros((H,W)); pts=r.random((26000,3)); X=(pts[:,0]*W).astype(int); Y=(pts[:,1]*H).astype(int); ok=pts[:,2]<dicht[Y,X]**2*.9; city[Y[ok],X[ok]]=r.random(ok.sum())*.7+.3
im=Image.fromarray((city*255).astype('uint8')); gl=np.asarray(im.filter(ImageFilter.GaussianBlur(3)),float)/255*5
ci=np.clip(np.asarray(im.filter(ImageFilter.GaussianBlur(.6)),float)/255*1.6+gl*dicht*.6,0,1)
Image.fromarray((np.stack([np.clip(cl,0,1),ci,np.zeros((H,W))],-1)*255).astype('uint8')).save('assets/planet_extra.jpg',quality=88,subsampling=0)
