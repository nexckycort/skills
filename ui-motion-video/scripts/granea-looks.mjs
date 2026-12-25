// Revela una foto con el motor de Granea (photoStages) sobre CanvasKit, sin teléfono.
// bun granea-looks.mjs foto.jpg salida.jpg '{"camera":"silver","crop":"16:9","long":2112,"edit":{"grain":40}}'
// Desde la raíz de Granea. Tarda entre 5 y 20 s por foto de 12 MP: genera las variantes una vez y anima entre ellas.
import {mock} from 'bun:test'
import {readFileSync} from 'node:fs'
const [input,output,json='{}']=process.argv.slice(2),{camera='field',crop='4:5',long=1800,film,edit:patch}=JSON.parse(json)
const app=process.cwd()+'/apps/mobile/',{Skia,skiaModule}=await import(app+'tests/fixtures/skia.mjs')
class File{constructor(...p){this.uri=p.join('/')}}
mock.module('expo',()=>({requireOptionalNativeModule:()=>null}))
mock.module('expo-file-system',()=>({File,Directory:File,Paths:{document:{uri:'x'},cache:{uri:'x'}}}))
mock.module('@shopify/react-native-skia',()=>skiaModule)
mock.module('react-native',()=>({AppState:{addEventListener(){}},PixelRatio:{get:()=>1},Platform:{OS:'android'}}))
const {photoStages}=await import(app+'src/render/compose'),{cropSize}=await import(app+'src/editor/model'),{cameraEdit}=await import(app+'src/camera/analog-camera')
const edit={...cameraEdit({profile:camera,film,crop,seed:50,exposure:0,temperature:0}),...patch}
const image=Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(readFileSync(input)))),W=image.width(),H=image.height()
const c=cropSize(W,H,edit),s=long/Math.max(c.w,c.h);let previous
for(const stage of photoStages({image,edit,width:Math.round(c.w*s),height:Math.round(c.h*s),sourceW:W,sourceH:H}).stages){
 const surface=Skia.Surface.Make(stage.width,stage.height),paint=Skia.Paint();paint.setShader(stage.build(x=>x,previous))
 surface.getCanvas().drawRect(Skia.XYWHRect(0,0,stage.width,stage.height),paint);previous=surface.makeImageSnapshot()
}
const done=Bun.spawnSync(['magick','png:-','-quality','93',output],{stdin:previous.encodeToBytes(skiaModule.ImageFormat.PNG,100)})
if(done.exitCode)throw Error(done.stderr.toString())
