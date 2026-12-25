# keeps one twelfth of the crystal: arrival (16 bit), mass, distance to the finished edge
import sys,json,numpy as np
src,dst=sys.argv[1:3]; h=np.fromfile(src,np.int32,4); S,end,turn,far=map(int,h); a=np.fromfile(src,np.float32,offset=16).reshape(S,S,2)
T,M=a[...,0],a[...,1]; ice=T<=end; F=20
o=~ice; d=np.full(T.shape,1e6,np.float32)
for y in range(-F,F+1):
    for x in range(-F,F+1):
        r=x*x+y*y
        if r<=F*F: d=np.minimum(d,np.where(np.roll(o,(y,x),(0,1)),r,1e6))
d=np.clip(np.sqrt(d)/F,0,1); d[o]=0
R=S//2; pad=6; W=int(far*1.03)+pad; W+=W%2; H=int(W*.5774)+2*pad; H+=H%2
cut=lambda q:q[R-pad:R-pad+H,R-pad:R-pad+W]
t=np.clip(cut(T)/(end*1.03),0,1); m=np.clip(cut(M)/np.percentile(M[ice],99.5),0,1)
out=np.zeros((H,W,4),np.uint8); v=(t*65535).astype(np.uint16); out[...,0]=v>>8; out[...,1]=v&255; out[...,2]=m*255; out[...,3]=cut(d)*255
out.tofile(dst+'.bin'); 
# when the front reaches each radius along an arm, so the page can ask for a size
arm=T[R,R:R+far]/(end*1.03); arm=np.maximum.accumulate(arm)
print(json.dumps(dict(w=W,h=H,pad=pad,far=far,turn=round(turn/(end*1.03),4),end=round(1/1.03,4),arm=[round(float(arm[int(i*(far-1)/40)]),4) for i in range(41)]))); 
