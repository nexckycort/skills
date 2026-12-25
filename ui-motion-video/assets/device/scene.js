// Ejemplo mínimo: tres planos sobre la misma línea de tiempo. Sustituye drawUI y los planos por los del producto.
import {createStage,fonts,pictures,cover,clamp,io} from './engine.js'
const wide=new URLSearchParams(location.search).get('f')!=='reel',BEAT=.6
const ui=document.createElement('canvas');ui.width=1170;ui.height=2598
const c=ui.getContext('2d')
const {g,W,H,X,Y,uv,setPhone,render3D,words,shade,capture,corners,LENS}=createStage({canvas:document.querySelector('canvas'),ui,wide})
let I
function drawUI(v){ // medidas en puntos del producto; escala 3
 c.setTransform(3,0,0,3,0,0);c.fillStyle='#111110';c.fillRect(0,0,390,866)
 c.save();c.beginPath();c.rect(31,98,328,410);c.clip();cover(c,I.before,31,98,328,410);c.beginPath();c.rect(31,98,328*v,410);c.clip();cover(c,I.after,31,98,328,410);c.restore()
 c.fillStyle='#F5F0E9';c.font='16px Label';c.fillText('Intensidad',31,570);c.textAlign='right';c.fillStyle='#FFB45C';c.fillText(Math.round(v*100),359,570);c.textAlign='left'
 c.fillStyle='#302E2A';c.fillRect(31,596,328,3);c.fillStyle='#FFB45C';c.fillRect(31,596,328*v,3);c.beginPath();c.arc(31+328*v,597.5,10,0,7);c.fillStyle='#FAF3E6';c.fill()
}
const at=side=>wide?[side*1.16,0]:[0,-.46],S=wide?1.13:1.18,place=side=>wide?{x:X-side*W*.235,y:Y}:{x:X,y:H*.155}
function control(b){
 const v=io((b-1.6)/2.4);drawUI(v);const a=at(1),k=wide?[1,-.05]:[0,-.4]
 render3D(t=>setPhone([[0,uv(585,1300),a,S*.95,[5,30,-3]],[1.4,uv(585,1300),a,S,[0,-12,0]],[3.4,uv(585,1750),k,wide?2.2:1.7,[-24,-20,9]],[6,uv(585,1300),a,S,[0,8,0]]],t/BEAT),b*BEAT)
 shade(io(b/.6));words([{s:'Un gesto.',size:160,f:'Title'},{s:'Otra foto.',size:176,f:'TitleItalic',c:'#FFB45C',at:.5*BEAT}],b*BEAT,5.4*BEAT,place(1))
}
function lens(b){ // gira el teléfono y entra por la cámara trasera
 drawUI(1);render3D(t=>setPhone([[0,uv(585,1300),at(1),S,[0,8,0]],[1.3,[0,0],[0,0],1,[4,130,2]],[2,LENS,[0,0],1.7,[2,180,0]],[3,LENS,[0,0],34,[0,180,0]]],t/BEAT),b*BEAT)
}
function result(b){cover(g,I.after,0,0,W,H,1.02+.03*b);words([{s:'Tu mirada.',size:200,f:'TitleItalic'}],b*BEAT-.2,99,{x:X,y:H*.8})}
const plan=[[control,6],[lens,3],[result,4]]
let end=0;const table=plan.map(([f,n])=>{const s=end;end+=n;return [f,s]})
window.duration=end*BEAT
window.draw=t=>{const b=t/BEAT+1e-6,[f,s]=table.findLast(x=>x[1]<=b);g.globalAlpha=1;g.filter='none';g.fillStyle='#000';g.fillRect(0,0,W,H);f(b-s)}
/** Capas de la portada. `back` va detrás de la persona. Añade `front` con lo que deba pasar por delante. */
window.cover=()=>{drawUI(1);const pose=[uv(585,1300),[.02,-.8],1.14,[-3,-13,4]];setPhone([[0,...pose],[1,...pose]],0);return {layers:{back:capture()},corners:corners()}}
window.ready=(async()=>{
 await fonts({Title:'media/title.ttf',TitleItalic:'media/title-italic.ttf',Label:'media/label.ttf'})
 I=await pictures({before:'media/before.jpg',after:'media/after.jpg'});draw(0)
})()
