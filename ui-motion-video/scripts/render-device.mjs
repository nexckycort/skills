// node render-device.mjs wide|reel salida.mp4 [tiempos…]   Desde la carpeta de producción. Con tiempos solo guarda fotogramas. FROM y TO limitan los fotogramas, para rehacer un tramo. COVER=1 guarda en salida/ las capas de la portada.
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFile,writeFile} from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {resolve,extname,sep} from 'node:path'
const [f,output,...times]=process.argv.slice(2),root=resolve(process.env.SCENE||'.'),mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png'}
const {chromium}=createRequire(resolve(root,'package.json'))('playwright-core')
const server=createServer(async(q,s)=>{const p=resolve(root,'.'+decodeURIComponent(new URL(q.url,'http://x').pathname));try{if(!p.startsWith(root+sep))throw 0;s.setHeader('content-type',mime[extname(p)]||'application/octet-stream');s.end(await readFile(p))}catch{s.statusCode=404;s.end()}}).listen(0,'127.0.0.1');await once(server,'listening')
const browser=await chromium.launch({executablePath:process.env.CHROME,args:(process.env.GL||'--use-angle=gl-egl --ignore-gpu-blocklist --enable-gpu').split(' ')})
try{
 const open=async()=>{const p=await browser.newPage();p.on('pageerror',e=>console.error('PAGE',e.message));p.on('console',m=>['error','warning'].includes(m.type())&&console.error(m.text().slice(0,400)));await p.goto(`http://127.0.0.1:${server.address().port}/index.html?f=${f}`);await p.waitForFunction(()=>window.ready);await p.evaluate(()=>window.ready);return p}
 const pages=await Promise.all(Array.from({length:times.length||process.env.COVER?1:+(process.env.PAGES||3)},open))
 const info=await pages[0].evaluate(()=>{const g=document.createElement('canvas').getContext('webgl');const e=g.getExtension('WEBGL_debug_renderer_info');return [duration,g.getParameter(e.UNMASKED_RENDERER_WEBGL)]});console.log(...info)
 if(process.env.COVER){const {layers,corners}=await pages[0].evaluate(()=>cover());for(const [k,v] of Object.entries(layers))for(const [i,s] of v.entries())await writeFile(`${output}${k}-${i}.png`,Buffer.from(s,'base64'));await writeFile(output+'corners.json',JSON.stringify(corners))}
 const cover=!!process.env.COVER,seq=cover?[]:times.length?times.map(Number):Array.from({length:Math.round(info[0]*30)},(_,i)=>i/30).slice(+(process.env.FROM||0),+(process.env.TO||1e9))
 let ff,done
 if(!times.length&&!cover){ff=spawn('ffmpeg',[...'-v error -y -f image2pipe -framerate 30 -vcodec mjpeg -i - -vf scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:v libx264 -threads 6 -preset fast -crf 15 -movflags +faststart'.split(' '),output],{stdio:['pipe','inherit','inherit']});done=once(ff,'close')}
 const t0=Date.now()
 for(let i=0;i<seq.length;i+=pages.length){
  const shots=await Promise.all(seq.slice(i,i+pages.length).map((t,j)=>pages[j].evaluate(t=>{draw(t);return document.querySelector('canvas').toDataURL('image/jpeg',.96).split(',')[1]},t)))
  for(const [j,s] of shots.entries()){const b=Buffer.from(s,'base64');if(!ff)await writeFile(output+String(i+j).padStart(3,'0')+'.jpg',b);else if(!ff.stdin.write(b))await once(ff.stdin,'drain')}
  if(i%150<pages.length)console.log(i,((Date.now()-t0)/1000).toFixed(0)+'s')
 }
 if(ff){ff.stdin.end();if((await done)[0])throw Error('ffmpeg')}
}finally{await browser.close();server.close()}
