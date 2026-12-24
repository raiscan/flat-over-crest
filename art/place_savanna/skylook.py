"""Look at HDR skies as the driver would: upper half, tone mapped, plus numbers."""
import sys, numpy as np, cv2
rows=[]
for s in sys.argv[2:]:
    a=cv2.imread(f'cache/ground/raw/{s}/sky.hdr',cv2.IMREAD_UNCHANGED)
    a=cv2.resize(a,(2048,1024),interpolation=cv2.INTER_AREA)
    l=a@np.array([.0722,.7152,.2126],np.float32)
    y,x=np.unravel_index(l.argmax(),l.shape)
    up=l[:512]
    print(s,'max',l.max(),'at az',x/2048*360,'el',90-y/1024*180,'mean up',up.mean(),'median',np.median(up),'horizon by az',[round(float(l[440:505,k*256:(k+1)*256].mean()),3) for k in range(8)])
    v=a[60:560]/np.median(up)*.32
    v=np.clip(v*(2.51*v+.03)/(v*(2.43*v+.59)+.14),0,1)**(1/2.2)
    im=(v*255).astype(np.uint8)
    cv2.putText(im,s,(10,30),0,.8,(255,255,255),2); rows.append(im)
cv2.imwrite(sys.argv[1],np.vstack(rows),[cv2.IMWRITE_JPEG_QUALITY,85])
