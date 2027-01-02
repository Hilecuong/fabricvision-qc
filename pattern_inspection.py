"""Periodic fabric inspection for square grayscale swatches, adapted from V44 and V46."""
import numpy as np
import cv2 as cv

def heat(a):
 g=a.astype('float32')
 if g.std()<42:return None
 g=cv.GaussianBlur(g,(3,3),.75);g=(g-g.mean())/g.std()
 ac=np.fft.ifft2(abs(np.fft.fft2(g))**2).real/g.size
 ac=np.fft.fftshift(ac)[88:169,88:169].astype('float32')
 y,x=np.indices(ac.shape)-40
 mask=(ac==cv.dilate(ac,np.ones((7,7),'uint8')))&(np.hypot(x,y)>8)&(ac>.48)
 if mask.sum()<6:return None
 shifts=sorted(zip(np.hypot(x[mask],y[mask]),x[mask],y[mask]))[:12]
 if not any(abs(u*y-v*x)>100 for _,u,v in shifts for _,x,y in shifts):return None
 maps=[]
 for _,u,v in shifts:
  err=np.full_like(g,100)
  for i in range(-2,3):
   for j in range(-2,3):
    dx,dy=u+i,v+j
    cur=cv.blur((g-np.roll(g,(dy,dx),(0,1)))**2,(9,9))
    if dx>0:cur[:,:dx+4]=100
    elif dx<0:cur[:,dx-4:]=100
    if dy>0:cur[:dy+4]=100
    elif dy<0:cur[dy-4:]=100
    np.minimum(err,cur,out=err)
  maps.append(err)
 stack=np.stack(maps)
 n=(stack<50).sum(0)
 h=np.take_along_axis(np.sort(stack,axis=0),np.maximum(0,(n-1)//3)[None],axis=0)[0]
 h[n<2]=0
 return cv.GaussianBlur(h,(7,7),1.5)
def regs(h,t):
 if h is None:return []
 m=cv.morphologyEx(np.uint8(h>=t),cv.MORPH_CLOSE,np.ones((7,7),np.uint8))
 _,id,st,_=cv.connectedComponentsWithStats(m)
 return [(int(n),[int(x),int(y),int(w),int(l)],round(float(h[id==i].max()),3)) for i,(x,y,w,l,n) in enumerate(st[1:],1) if n>=45]

def desc(a):
 g=a.astype('float32')
 z=g-g.mean();ac=np.fft.ifft2(abs(np.fft.fft2(z))**2).real/(z.size*z.var()+1)
 lr=ac[0,10:38];ud=ac[10:38,0]
 return g,[int(g.std()),int(lr.argmax()+10),round(float(lr.max()),2),int(ud.argmax()+10),round(float(ud.max()),2)]

def route(a):
 g,(std,x,u,y,v)=desc(a)
 if 18<=std<=41 and min(u,v)>=.30 and 1.2<max(x/y,y/x)<1.65:
  # Require a periodic peak distinct from the low-frequency background.
  z=g-g.mean()
  ac=np.fft.ifft2(abs(np.fft.fft2(z))**2).real/(z.size*z.var()+1)
  if min(u-ac[0,x//2],v-ac[y//2,0])>.15:return 'dot',g
 if min(u,v)>=.72 and max(x/y,y/x)<1.18 and std>=42:return 'box',g
 return 'fallback',g
def rectangle(x,y,w,l,p,margin):
 return [1,float(p),[max(0,x-margin)/256,max(0,y-margin)/256,min(256,x+w+margin)/256,min(256,y+l+margin)/256]]
def dots(g):
 dark=cv.blur(np.float32(g<g.mean()-2*g.std()),(13,13))
 m=cv.morphologyEx(np.uint8(dark>.135),cv.MORPH_CLOSE,np.ones((17,17),np.uint8))
 _,ids,stats,_=cv.connectedComponentsWithStats(m)
 res=[]
 for i,(x,y,w,l,n) in enumerate(stats[1:],1):
  peak=float(dark[ids==i].max())
  if min(w,l)<14 or max(w,l)>135 or n<350 or n<.27*w*l or not .22<=peak<=.60:continue
  if min(w,l)<.25*max(w,l):continue
  res.append(rectangle(x,y,w,l,peak,4))
 return res
def boxes(a):
 h=heat(a);res=[]
 for n,(x,y,w,l),peak in regs(h,.08):
  if n<240 or min(w,l)<16 or max(w,l)>80 or max(w/l,l/w)>3.3 or peak<.3:continue
  b=rectangle(x,y,w,l,peak/(1+peak),3)
  gray=a.astype('float32')
  left,top,right,bottom=np.rint(np.array(b[2])*256).astype(int)
  local=gray[top:bottom,left:right]
  if abs(local.mean()-gray.mean())>.35*gray.std() or np.percentile(local,99)<.92*np.percentile(gray,99) or peak>1.25:continue
  res.append(b)
 return res
def special(a,kind,g):
 if kind=='box':return boxes(a)
 if kind=='dot':return dots(g)
 raise ValueError(kind)


def inspect(gray):
    kind, g = route(gray)
    if kind == 'fallback':
        return None
    return [[round(256*float(v)) for v in box] for _, _, box in special(gray,kind,g)]
