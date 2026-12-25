// Motor de demos con un teléfono 3D: easings, texto, modelo, poses y desenfoque de movimiento. Todo depende solo del tiempo.
import * as THREE from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'

export {THREE}
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t
export const io=x=>{x=clamp(x);return x<.5?4*x*x*x:1-(2-2*x)**3/2},out=x=>1-(1-clamp(x))**4
export function cover(c,im,x,y,w,h,z=1,fx=.5,fy=.5){const k=Math.max(w/im.width,h/im.height)*z,sw=w/k,sh=h/k;c.drawImage(im,(im.width-sw)*fx,(im.height-sh)*fy,sw,sh,x,y,w,h)}
export async function fonts(map){for(const [name,url] of Object.entries(map)){const f=new FontFace(name,`url(${url})`);await f.load();document.fonts.add(f)}}
export async function pictures(map){const r={};await Promise.all(Object.entries(map).map(async([k,u])=>{const im=new Image();im.src=u;await im.decode();r[k]=im}));return r}
/**
 * `canvas` recibe el fotograma. `ui` es un lienzo 2D con la pantalla del teléfono, cuya proporción fija la del modelo.
 * `shutter` es el tiempo de obturador en segundos: más largo, más estela.
 */
export function createStage({canvas:cv,ui,wide,shutter=.42/30,samples=28}){
const g=cv.getContext('2d',{alpha:false}),L=wide,W=cv.width=L?1920:1080,H=cv.height=L?1080:1920,X=W/2,Y=H/2,UW=ui.width,UH=ui.height
/** Palabras que suben desde una máscara y ganan foco. */
function words(lines,t,end=99,{x=X,y=Y,al='center'}={}){
 let n=0;const total=lines.reduce((s,l)=>s+l.size*.98,0);let yy=y-total/2
 for(const l of lines){
  yy+=l.size*.49;g.font=`${l.size}px ${l.f}`;g.letterSpacing=-l.size*.018+'px'
  const parts=l.s.split(' '),sp=g.measureText(' ').width,ws=parts.map(p=>g.measureText(p).width),full=ws.reduce((a,b)=>a+b,0)+sp*(parts.length-1)
  let xx=al==='center'?x-full/2:x
  parts.forEach((p,i)=>{const a=out((t-(l.at||0)-.07*n)/.62),b=io((t-end)/.38);n++
   const al2=clamp(a*1.3)*(1-b);if(al2>.003){g.save();g.globalAlpha=al2;const bl=(1-a)*18+b*14;if(bl>.4)g.filter=`blur(${bl}px)`
   g.textAlign='left';g.textBaseline='middle';g.font=`${l.size}px ${l.f}`;g.letterSpacing=-l.size*.018+'px';g.fillStyle=l.c||'#FAF3E6';g.fillText(p,xx,yy+(1-a)*l.size*.55-b*l.size*.2);g.restore()}
   xx+=ws[i]+sp})
  g.letterSpacing='0px';yy+=l.size*.49
 }
}
const gl=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
gl.setSize(W,H,false);gl.toneMapping=THREE.NoToneMapping
const VH=L?2.75:3.3,VW=VH*W/H,fov=26,dist=VH/2/Math.tan(fov*Math.PI/360)
const scene=new THREE.Scene(),cam3=new THREE.PerspectiveCamera(fov,W/H,.05,60);cam3.position.z=dist
{const e=new THREE.Scene();e.background=new THREE.Color('#050505');const soft=(x,y,z,w,h,i,col='#fff')=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)}
 soft(-6,2,2,1.6,9,14,'#fff3e2');soft(6,1,1,1,9,10,'#ffe6c8');soft(0,7,2,9,1.6,9);soft(2,-6,4,7,.8,5,'#ffcf9a');soft(-3,3,8,2.4,3,.8);soft(4,-1,-7,3,8,7);soft(-5,0,-6,1,8,9,'#ffd9ae')
 scene.environment=new THREE.PMREMGenerator(gl).fromScene(e,.015).texture}
const SW=.94,SH=SW*UH/UW,BW=.982,BH=SH+.042
function shape(w,h,r){const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,Math.PI*1.5);return s}
const flat=(w,h,r)=>{const q=new THREE.ShapeGeometry(shape(w,h,r),24),p=q.attributes.position,u=q.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return q}
const phone=new THREE.Group();scene.add(phone)
const metal=new THREE.MeshStandardMaterial({color:'#cbbfae',metalness:1,roughness:.24}),dark=new THREE.MeshStandardMaterial({color:'#0a0908',metalness:.2,roughness:.25})
{const b=new THREE.Mesh(toCreasedNormals(new THREE.ExtrudeGeometry(shape(BW-.03,BH-.03,.12),{depth:.062,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:8,curveSegments:40}),.6),metal);b.position.z=-.031;phone.add(b)
 for(const [y,h] of [[.42,.16],[.18,.26]]){const m=new THREE.Mesh(new THREE.CapsuleGeometry(.011,h,6,12),metal);m.position.set(BW/2+.008,y,0);phone.add(m)}}
const bezel=new THREE.Mesh(flat(BW-.008,BH-.008,.135),new THREE.MeshBasicMaterial({color:'#020202'}));bezel.position.z=.0515;phone.add(bezel)
const uiTex=new THREE.CanvasTexture(ui);uiTex.colorSpace=THREE.SRGBColorSpace;uiTex.anisotropy=16;uiTex.generateMipmaps=true;uiTex.minFilter=THREE.LinearMipmapLinearFilter
const screen=new THREE.Mesh(flat(SW,SH,.115),new THREE.MeshBasicMaterial({map:uiTex}));screen.position.z=.0525;phone.add(screen)
const glass=new THREE.Mesh(flat(BW-.008,BH-.008,.135),new THREE.MeshStandardMaterial({color:'#000',metalness:0,roughness:.06,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,envMap:scene.environment,envMapIntensity:.13}));glass.position.z=.0535;phone.add(glass)
const back=new THREE.Mesh(flat(BW-.012,BH-.012,.133),new THREE.MeshStandardMaterial({color:'#3a332c',metalness:.55,roughness:.42}));back.rotation.y=Math.PI;back.position.z=-.0517;phone.add(back)
const LENS=[.27,.8]
{const tex=(()=>{const k=document.createElement('canvas');k.width=k.height=1024;const q=k.getContext('2d');q.fillStyle='#050506';q.fillRect(0,0,1024,1024);q.translate(512,512)
  for(let i=0;i<9;i++){q.beginPath();q.arc(0,0,500-i*42,0,7);q.strokeStyle=i%2?'#1d1b1a':'#0b0b0c';q.lineWidth=i%2?5:34;q.stroke()}
  const d=q.createRadialGradient(-60,-80,10,0,0,300);d.addColorStop(0,'#3a2b55');d.addColorStop(.35,'#1b2440');d.addColorStop(.7,'#0b0d14');d.addColorStop(1,'#040405');q.beginPath();q.arc(0,0,300,0,7);q.fillStyle=d;q.fill()
  q.beginPath();q.arc(0,0,105,0,7);q.fillStyle='#000';q.fill()
  for(const [x,y,r,a] of [[-120,-140,70,.5],[110,130,38,.35]]){const e=q.createRadialGradient(x,y,0,x,y,r);e.addColorStop(0,`rgba(255,214,170,${a})`);e.addColorStop(1,'rgba(255,190,140,0)');q.fillStyle=e;q.beginPath();q.arc(x,y,r,0,7);q.fill()}
  const s=new THREE.CanvasTexture(k);s.colorSpace=THREE.SRGBColorSpace;s.anisotropy=16;return s})()
 for(const [x,y,r] of [[...LENS,.125],[.27,.49,.125],[.0,.645,.085]]){const cyl=(R,h,m,z)=>{const q=new THREE.Mesh(new THREE.CylinderGeometry(R,R*1.03,h,72),m);q.rotation.x=-Math.PI/2;q.position.set(x,y,z);phone.add(q)}
  cyl(r,.05,metal,-.07);cyl(r*.88,.052,dark,-.0705);const d=new THREE.Mesh(new THREE.CircleGeometry(r*.84,72),new THREE.MeshBasicMaterial({map:tex}));d.rotation.y=Math.PI;d.position.set(x,y,-.0968);phone.add(d)
  const gg=new THREE.Mesh(new THREE.CircleGeometry(r*.84,72),glass.material);gg.rotation.y=Math.PI;gg.position.set(x,y,-.0975);phone.add(gg)}
 const led=new THREE.Mesh(new THREE.CircleGeometry(.03,40),new THREE.MeshStandardMaterial({color:'#fff0d5',roughness:.5}));led.rotation.y=Math.PI;led.position.set(.0,.84,-.053);phone.add(led)}
/** Punto de la interfaz, en píxeles del lienzo, dentro del teléfono. */
const uv=(x,y)=>[(x/UW-.5)*SW,(.5-y/UH)*SH]
/** Claves: [tiempo, punto de la pantalla, lugar en el encuadre, escala, giros]. Hermite para que la cámara nunca se frene. */
function setPhone(keys,b){
 const K=keys.map(([t,f,a,s,r])=>[t,[...f,...a,Math.log(s),...r]]);let i=0;while(i<K.length-2&&b>K[i+1][0])i++
 const [t0,p0]=K[i],[t1,p1]=K[i+1],h=t1-t0,u=clamp((b-t0)/h),prev=K[i-1],next=K[i+2]
 const v=p0.map((a,j)=>{const d=(p1[j]-a)/h;const m=(q,r)=>Math.sign(q)===Math.sign(r)?2*q*r/(q+r||1):0;const m0=prev?m((a-prev[1][j])/(t0-prev[0]),d):0,m1=next?m(d,(next[1][j]-p1[j])/(next[0]-t1)):0
  return (2*u**3-3*u*u+1)*a+(u**3-2*u*u+u)*h*m0+(-2*u**3+3*u*u)*p1[j]+(u**3-u*u)*h*m1})
 const [fx,fy,ax,ay,ls,rx,ry,rz]=v,s=Math.exp(ls),R=Math.PI/180
 phone.rotation.set((rx+1.2*Math.sin(b*.9))*R,(ry+1.8*Math.sin(b*.65+1))*R,(rz+.6*Math.sin(b*.5))*R,'XYZ');phone.scale.setScalar(s)
 const p=new THREE.Vector3(fx,fy,0).applyEuler(phone.rotation).multiplyScalar(s);phone.position.set(ax-p.x,ay-p.y,-p.z)
}
// Acumulación para el desenfoque de movimiento
const mk=o=>new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,...o}),one=mk({samples:4}),acc=mk()
const quadCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),add=new THREE.ShaderMaterial({uniforms:{m:{value:one.texture},k:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D m;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(m,u).rgb,vec3(4.))*k,1.);}',blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,depthTest:false,depthWrite:false})
const show=new THREE.ShaderMaterial({uniforms:{m:{value:acc.texture}},vertexShader:add.vertexShader,fragmentShader:'uniform sampler2D m;varying vec2 u;void main(){vec3 c=texture2D(m,u).rgb;c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,1.);}',depthTest:false})
const qs=new THREE.Scene(),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),add);qs.add(quad)
function render3D(set,t){
 uiTex.needsUpdate=true;gl.autoClear=false;gl.setClearColor(0,1);gl.setRenderTarget(acc);gl.clear()
 const n=samples;for(let i=0;i<n;i++){set(t+((i+.5)/n-.5)*shutter);gl.setRenderTarget(one);gl.clear();gl.render(scene,cam3);quad.material=add;add.uniforms.k.value=1/n;gl.setRenderTarget(acc);gl.render(qs,quadCam)}
 quad.material=show;gl.setRenderTarget(null);gl.render(qs,quadCam);g.drawImage(gl.domElement,0,0)
}
/** En vertical el título va arriba: funde a negro lo que pase por detrás. */
const shade=a=>{if(L||a<=0)return;const q=g.createLinearGradient(0,0,0,H*.31);q.addColorStop(0,`rgba(0,0,0,${.96*a})`);q.addColorStop(.72,`rgba(0,0,0,${.9*a})`);q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,W,H*.31)}

/** Imagen fija para componer portadas: la misma pose sobre negro y sobre blanco, suavizada con 25 desplazamientos de subpíxel. */
function capture(){
 uiTex.needsUpdate=true;gl.autoClear=false;const rough=metal.roughness;metal.roughness=.5;scene.updateMatrixWorld()
 const shots=[0,0xffffff].map(bg=>{gl.setClearColor(0,1);gl.setRenderTarget(acc);gl.clear()
  for(let i=0;i<25;i++){cam3.setViewOffset(W,H,(i%5-2)/5,(Math.floor(i/5)-2)/5,W,H);gl.setClearColor(bg,1);gl.setRenderTarget(one);gl.clear();gl.render(scene,cam3);quad.material=add;add.uniforms.k.value=1/25;gl.setRenderTarget(acc);gl.render(qs,quadCam)}
  cam3.clearViewOffset();quad.material=show;gl.setRenderTarget(null);gl.render(qs,quadCam);return gl.domElement.toDataURL('image/png').split(',')[1]})
 metal.roughness=rough;return shots
}
/** Esquinas de la pantalla en píxeles del encuadre, para pegar una foto con la perspectiva del teléfono. */
const corners=()=>{scene.updateMatrixWorld();return [[0,0],[UW,0],[UW,UH],[0,UH]].map(([x,y])=>{const q=screen.localToWorld(new THREE.Vector3(...uv(x,y),0)).project(cam3);return [(q.x+1)/2*W,(1-q.y)/2*H]})}

return {capture,corners,g,W,H,X,Y,VW,VH,scene,camera:cam3,phone,LENS,uv,setPhone,render3D,words,shade}
}
