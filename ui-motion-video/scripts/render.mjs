import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {writeFileSync,existsSync} from 'node:fs'

const [scene,output,duration,...samples]=process.argv.slice(2)
const count=Math.round(Number(duration)*30)
if(!scene||!output||!Number.isSafeInteger(count)||count<1||samples.some(t=>!(+t>=0&&+t<count/30)))throw Error('render.mjs scene.html output.mp4 seconds [sample times...]')
const require=createRequire(resolve(scene))
const {chromium}=require(require.resolve('playwright-core',{paths:[resolve(scene,'..'),process.cwd()]}))
const times=samples.length?samples.map(Number):Array.from({length:count},(_,i)=>i/30)
const paths=samples.length?times.map(t=>output+'.'+t+'.jpg'):[output]
if(paths.some(p=>existsSync(p)))throw Error('Choose a fresh output path')
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--allow-file-access-from-files']})
let encoder,done
try{
 const url=pathToFileURL(resolve(scene))
 const studio=await browser.newPage({viewport:{width:1080,height:1920}})
 studio.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await studio.goto(new URL('studio.html?render',url).href)
 await studio.waitForFunction(()=>typeof window.project==='function')
 const {cameraAt}=await import(new URL('camera.mjs',url))
 const pages=await Promise.all(Array.from({length:Math.min(3,times.length)},async()=>{
  const page=await browser.newPage({viewport:{width:1080,height:1920}})
  await page.goto(pathToFileURL(resolve(scene)).href)
  for(const frame of page.frames())await frame.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
  return page
 }))
 if(!samples.length){
  encoder=spawn('ffmpeg',[...'-loglevel error -n -f image2pipe -framerate 30 -vcodec mjpeg -i - -vf scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -threads 6 -preset veryfast -crf 15 -movflags +faststart'.split(' '),resolve(output)],{stdio:['pipe','inherit','inherit']})
  done=once(encoder,'close')
 }
 for(let i=0;i<times.length;i+=pages.length){
  const batch=await Promise.all(times.slice(i,i+pages.length).map(async(t,j)=>{
   await pages[j].evaluate(time=>window.draw(time),t)
   return pages[j].screenshot({type:'png'})
  }))
  for(const [j,png] of batch.entries()){
   const time=times[i+j]
   if(process.env.SAVE_UI)writeFileSync(output+'.'+time+'.png',png,{flag:'wx'})
   await studio.evaluate(([src,params])=>window.project(src,params),['data:image/png;base64,'+png.toString('base64'),cameraAt(time)])
   const data=await studio.screenshot({type:'jpeg',quality:97})
   if(!encoder)writeFileSync(paths[i+j],data,{flag:'wx'})
   else if(!encoder.stdin.write(data))await once(encoder.stdin,'drain')
  }
 }
 if(encoder){encoder.stdin.end();if((await done)[0]!==0)throw Error('FFmpeg failed')}
}finally{encoder?.kill();await browser.close()}
