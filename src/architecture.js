import * as T from 'three'
import { TAU,sites,road,dist,spine } from './terrain'
const {cos,sin,PI}=Math

// Masonry is constructed course by course. Each arch stone spans two
// points on a pair of intersecting circular arcs.
export function architecture(ctx){
 const {add,scan,solid,surface,range,random,maps,time}=ctx
 const box=new T.BoxGeometry(),point=new T.CylinderGeometry(.009,.5,1,8),socket=new T.CylinderGeometry(.48,.5,1,8)
 const dark=new T.MeshStandardMaterial({color:0x080a0c,roughness:.9})
 const gold=new T.MeshStandardMaterial({color:0x88562a,metalness:.72,roughness:.46})
 const flag=new T.PlaneGeometry(1,1,9,22)
 const fabric=new T.MeshStandardMaterial({color:0x862520,roughness:.92,side:T.DoubleSide})
 fabric.onBeforeCompile=s=>{
  s.uniforms.clock=time;s.uniforms.weave={value:maps.cloth}
  s.vertexShader='uniform float clock;varying vec2 st;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    st=uv; float fall=1.-uv.y;
    float phase=fall*5.-clock*2.2+instanceMatrix[3].x*.4;
    transformed.z+=fall*.13*sin(phase+uv.x*4.)+.036*sin(uv.x*17.+fall*2.);
    transformed.x+=fall*fall*(.36+.26*sin(phase)+.08*sin(clock*5.));
    transformed.y+=fall*.024*cos(phase+uv.x*5.);`)
  s.fragmentShader='uniform sampler2D weave;varying vec2 st;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    float u=abs(st.x-.5),v=st.y;
    float thread=texture2D(weave,st*vec2(1.,2.3)).r;
    if(v<.16*u+.07*abs(sin(st.x*45.))+.11*pow(sin(st.x*92.),8.))discard;
    if(abs(u-.43)<.012||abs(u-abs(v-.63)*1.45)<.024&&u<.32||abs(u-.025)<.015&&v>.25&&v<.93)diffuseColor.rgb=vec3(.48,.259,.08);
    diffuseColor.rgb*=.65+thread*6.;`)
 }
 function block(x,y,z,w,h,d,r=0,mat='wall',lean=0,tint=1,lim=0){
  add(box,mat,x,y,z,w,h,d,r,0,lean,tint,lim)
 }
 function pedestal(x,z,w,h,base=surface(x,z),r=0){
   block(x,base+h*.5-.9,z,w,h+1.8,w,r)
   for(const [dy,scale] of [[0,1.24],[-.16,1.11],[-.28,1.18]])block(x,base+h+w*dy,z,w*scale,w*.15,w*scale,r,'trim')
   solid(x,z,w*.57,base+h)
 }
 function statue(x,z,s,yaw=0,base=surface(x,z)){
   pedestal(x,z,s*.61,s*.39,base,yaw)
   scan('saint',x,z,s*.76,s,s*.76,yaw,base+s*.93,0,0,1.1)
 }
 function pillar(x,z,y,top,w,rot,banner=false){
   const h=top-y
   if(h<1)return
   block(x,top-h*.5-.65,z,w,h+1.3,w,rot)
   for(let j of [-1,1]){
     const u=j*w*.38
     add(socket,'trim',x+cos(rot)*u+sin(rot)*w*.48,top-h*.5,z-sin(rot)*u+cos(rot)*w*.48,w*.25,h,w*.25,rot)
   }
   for(const [row,m] of [[-.04,1.39],[-.22,1.18],[-.31,1.26],[-.95,1.11]]){
     block(x,top+w*row,z,w*m,w*.13,w*m,rot,'trim')
   }
   if(banner){
     block(x+sin(rot)*w*.76,top-.28,z+cos(rot)*w*.76,w*.94,.086,.086,rot,gold)
     add(flag,fabric,x+sin(rot)*w*.78,top-w*1.1-.28,z+cos(rot)*w*.78,w*.78,w*2.2,w,rot)
   }
   solid(x,z,w*.56,top)
 }
 function arcade(x,z,ang,w,h,num,broken=[],flags=false){
   const y=surface(x,z),dx=cos(ang),dz=-sin(ang)
   for(let i=0;i<=num;i++){
     const X=x+dx*i*w,Z=z+dz*i*w,base=surface(X,Z),top=y+h
     const crack=broken.includes(i),cap=crack?base+range(.27,.67)*(top-base):top
     if(road(X,Z)<1.4&&dist({x:X,z:Z},{x:0,z:128})<40)continue
     pillar(X,Z,base-2,cap,w*.28,ang,flags&&!crack&&i%2===0)
     if(!crack&&random()<.62){
       block(X,cap+.12*w,Z,.215*w,w*.24,.215*w,ang,'trim')
       add(point,'roof',X,cap+.475*w,Z,.25*w,.59*w,.25*w,ang)
     }else{
       for(let k=0;k<4;k++)block(X+range(-.08,.08)*w,cap+.12,Z+range(-.08,.08)*w,.11*w,range(.06,.18)*w,.13*w,ang,'wall',range(-.22,.22))
     }
     if(crack)continue
     for(let j of [-1,1]){
       if(i+j<0||i+j>num)continue
       const N=10,stop=broken.includes(i+j)?Math.floor(range(2,7)):N
       for(let k=0;k<stop;k++){
         const a=(k+.5)*PI/(3*N),u=j*w*(.09+.82*(1-cos(a)))
         const xx=X+dx*u,yy=top+w*.82*sin(a),zz=Z+dz*u
         block(xx,yy,zz,w*.17,w*.094,w*.245,ang,k%5===0?'trim':'wall',-j*a,range(.74,1.1))
         block(xx,yy,zz,w*.099,w*.093,w*.292,ang,'trim',-j*a,.86,135)
       }
     }
   }
 }
 function tower(x,z,w,h,y,broken=false){
   let top=y+h,base=Math.min(surface(x,z)-4,y-4)
   const W=w*.5
   block(x,(top+base)/2,z,w,top-base,w)
   solid(x,z,w*.62,top)
   for(const k of [.27,.72,.76,.96,.995])block(x,y+h*k,z,w*1.095,.061*w,w*1.095,0,'trim')
   if(!broken)add(point,'roof',x,top+w*1.03,z,w*1.28,2.1*w,w*1.28,PI/8)
   for(const i of [-1,1])for(const j of [-1,1]){
     const a=x+W*i,b=z+W*j,H=broken?top+range(-.4,.65)*w:top+.32*w
     block(a,(H+base)/2,b,.22*w,H-base,.22*w)
     block(a,H,b,.266*w,.088*w,.266*w,0,'trim')
     add(point,'roof',a,H+w*.29,b,.28*w,.65*w,.28*w)
   }
   for(let k=0;k<4;k++){
     const a=k*PI/2
     for(let i=-1;i<=1;i++){
       const u=i*w*.206,X=x+cos(a)*u+sin(a)*W,Z=z-sin(a)*u+cos(a)*W
       const hot=random()<.22
       block(X,y+h*.58,Z,w*.092,h*.22,w*.016,a,hot?'coal':dark)
       block(X,y+h*.862,Z,w*.12,h*.14,w*.018,a,dark)
       if(random()<.5)block(X+cos(a)*w*.097,y+h*.57,Z-sin(a)*w*.097,w*.052,h*.31,w*.094,a,'trim')
     }
   }
 }
 function citadel(x,z,scale,y){
   // Cathedral nave with paired towers and lower flying buttresses.
   const s=scale
   block(x,y+11*s,z,26*s,40*s,39*s)
   solid(x,z,16*s,y+32*s)
   for(const i of [-1,1]){
     block(x+i*6.8*s,y+34*s,z,18*s,2.1*s,42*s,0,'roof',-i*.73)
     tower(x+i*14*s,z+18*s,8*s,46*s,y,i>0)
     for(let k=-2;k<=2;k++){
       const Z=z+k*7.7*s
       block(x+i*16*s,y+18*s,Z,s*2.35,s*18,s*1.65,0,'trim',i*.53)
       block(x+i*21*s,y+6*s,Z,3*s,26*s,3*s)
       add(point,'roof',x+i*21*s,y+23*s,Z,s*3.5,s*10,s*3.5)
     }
   }
   tower(x,z-9*s,11*s,55*s,y)
   for(let i=-3;i<=3;i++){
     block(x+i*s*2.3,y+10*s,z+19.6*s,1.4*s,21*s,s*.28,0,i%3===0?'coal':dark)
   }
   add(new T.TorusGeometry(1,.11,6,20),'trim',x,y+25*s,z+20*s,4.7*s,4.7*s,3*s)
   for(let i=0;i<7;i++)block(x,y+25*s,z+20.24*s,9*s,.32*s,.54*s,0,'trim',PI*i/7)
 }
 citadel(17,-199,1.18,38)
 for(const [x,z,w,h] of [[-10,-180,7,37],[44,-181,7,40],[-17,-220,7,42],[69,-183,8,29],[56,-137,6,26],[-150,-124,7,34],[-180,-136,8,38],[191,-86,10,41],[203,-54,7,24],[-46,34,6,29],[61,28,8,33],[79,145,9,27],[-57,191,8,23]]){
    tower(x,z,w,h,surface(x,z),random()<.52)
 }
 for(const a of [[-101,23,-.15,12,18,6,[1,4]],[26,41,.38,12,17,6,[2,5]],[-27,-138,.04,11,16,8,[2,5],true],[-203,-117,-.08,11,12,6,[4],true],[144,-83,-.52,12,15,5,[1,4]],[-53,181,.95,11,12,5,[1]],[-33,88,.2,9,8,3,[1],true],[10,90,-.21,8,7,4,[2],true],[-31,159,.01,10,13,6,[1,4]],[-20,36,0,8,8,3,[1]]])arcade(...a)
 for(const [x,z,s,r] of [[-7.6,117,6.2,.55],[7,111,4.5,-.76],[-17,57,6,.23],[3.5,55,6,-.3],[-192,-94,9,1.2],[152,-42,7,.7],[5,-165,8,.2],[36,-166,8,-.43]])statue(x,z,s,r)
 // Causeway above the ravine is lined with toppled piers, chipped stones and ironwork.
 for(const side of [-1,1])for(let j=0;j<26;j++){
   const z=138-j*2.35,x=spine(z)+side*range(3.75,4.85),y=surface(x,z)
   if(random()>.72)continue
   const h=range(.24,1.48)
   block(x,y+h*.5-.47,z,1.2,h+.94,2.25,range(-.16,.16),'wall',range(-.1,.1))
   if(j%6===0)pillar(x,z,y,y+range(1.6,5.1),1.26,-side*.74,j%12===0)
   else block(x,y+h,z,1.43,.28,2.25,range(-.15,.15),'trim',range(-.25,.25))
   solid(x,z,.78,y+h)
 }
 for(let i=0;i<60;i++){
   const x=range(-238,238),z=range(-211,215),r=range(0,PI)
   if(!ctx.clear(x,z,6))continue
   const L=Math.floor(range(3,9))
   for(let k=0;k<L;k++){
     const u=x+2*k*cos(r),v=z-2*k*sin(r),y=surface(u,v)
     if(!ctx.clear(u,v))continue
     const h=range(1,5)
     block(u,y+h*.5-.7,v,2.1,h+1.4,1.6,r,'wall',range(-.12,.12))
     for(let a=-1;a<=1;a++)block(u+a*.63*cos(r),y+h,v-a*.63*sin(r),.7,range(.26,1.05),1.65,r,'trim',range(-.25,.25),.83,120)
     solid(u,v,1.1,y+h)
   }
 }
 for(let j=0;j<430;j++){
   const z=range(68,150),x=spine(z)+(j%2?1:-1)*range(2.2,6.6),w=range(.14,.74)
   block(x,surface(x,z)+.04,z,w,w*.55,w*.78,random()*PI,'trim',range(-.76,.76),range(.45,.92),56)
 }
}
