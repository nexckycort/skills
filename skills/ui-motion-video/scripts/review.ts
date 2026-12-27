// bun review.ts video.mp4 [golpes…]   Revisa destellos, saltos de brillo, volumen y sincronía, y guarda una hoja de contactos.
// Los golpes son segundos en los que un sonido debe coincidir con la imagen. Sin ellos usa los cortes del video.
import { parse, resolve } from 'node:path'
import { attacks } from './attacks.ts'
import { findFlashes, grid } from './flashes.ts'
import { run } from './media.ts'

const [input, ...hits] = process.argv.slice(2)
const given = hits.map(Number)
if (!input || given.some(hit => !Number.isFinite(hit))) throw new Error('review.ts video.mp4 [golpes en segundos…]')
const video = resolve(input)
const { dir, name } = parse(video)
const sheet = `${dir}/${name}.contact.jpg`
interface Stream {
  codec_name: string
  codec_type: string
  width?: number
  height?: number
  avg_frame_rate: string
  nb_frames?: string
  duration?: string
}
const entries = 'stream=codec_name,codec_type,width,height,avg_frame_rate,nb_frames,duration:format=duration'
const info = JSON.parse(new TextDecoder().decode(await run(['ffprobe', '-v', 'error', '-show_entries', entries, '-of', 'json', video]))) as { streams: Stream[]; format: { duration: string } }
const picture = info.streams.find(stream => stream.codec_type === 'video')
const sound = info.streams.find(stream => stream.codec_type === 'audio')
if (!picture) throw new Error('El archivo no tiene video')
const [frames = 0, seconds = 1] = picture.avg_frame_rate.split('/').map(Number)
const fps = frames / seconds
if (!(fps > 0)) throw new Error('No se conoce la velocidad del video')
// Una línea con lo que ffprobe sabe del archivo: el JSON completo no aporta más.
const length = (value?: string) => (value ? `${Number(value).toFixed(2)} s` : 'duración desconocida')
console.log(
  [
    `Video ${picture.codec_name} ${picture.width}x${picture.height}, ${+fps.toFixed(3)} fps, ${picture.nb_frames ?? '?'} fotogramas, ${length(picture.duration)}`,
    sound ? `Audio ${sound.codec_name}, ${length(sound.duration)}` : 'Sin pista de audio',
    `Archivo ${length(info.format.duration)}`,
  ].join('. '),
)

const warnings: string[] = []
const time = (value: number) => `${value.toFixed(2)} s`
const command = ['ffmpeg', '-v', 'error', '-nostdin', '-i', video]

// El volumen se mide mientras se decodifica la imagen.
const meter = sound && Bun.spawn(['ffmpeg', '-hide_banner', '-nostats', '-nostdin', '-i', video, '-map', '0:a:0', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { stdout: 'ignore', stderr: 'pipe' })
const report = meter && new Response(meter.stderr).text()

// Imagen. La hoja sale del video, así que se puede rehacer tras cada corrección.
const pixels = await run([
  ...command, '-y',
  '-map', '0:v:0', '-vf', `fps=${picture.avg_frame_rate},scale=${grid}:${grid}:flags=area,format=rgb24`, '-f', 'rawvideo', 'pipe:1',
  '-map', '0:v:0', '-vf', `fps=20/${info.format.duration},scale=180:-2,tile=5x4`, '-frames:v', '1', '-update', '1', sheet,
])
const size = grid * grid * 3
const count = Math.floor(pixels.length / size)
if (!count) throw new Error('El video no tiene fotogramas')
const levels = new Float64Array(count)
/** Cuánto cambia cada fotograma respecto al anterior, de 0 a 255: en todo el cuadro y en la zona que más cambia. */
const changes = new Float64Array(count)
const peaks = new Float64Array(count)
const tile = grid / 6
for (let frame = 0; frame < count; frame++) {
  const tiles = new Float64Array(36)
  for (let i = 0; i < size; i += 3) {
    const at = frame * size + i
    levels[frame]! += (0.299 * pixels[at]! + 0.587 * pixels[at + 1]! + 0.114 * pixels[at + 2]!) / (grid * grid)
    if (!frame) continue
    const cell = i / 3
    const area = Math.floor(cell / grid / tile) * 6 + Math.floor((cell % grid) / tile)
    for (let c = 0; c < 3; c++) tiles[area]! += Math.abs(pixels[at + c]! - pixels[at + c - size]!)
  }
  changes[frame] = tiles.reduce((sum, value) => sum + value, 0) / size
  peaks[frame] = Math.max(...tiles) / (tile * tile * 3)
}
const spikes = [...levels].flatMap((level, i) => {
  const before = level - (levels[i - 1] ?? level)
  const after = level - (levels[i + 1] ?? level)
  return Math.abs(before) > 10 && Math.abs(after) > 10 && before * after > 0 ? [i] : []
})
console.log(`Fotogramas leídos ${count}. Saltos de brillo aislados${spikes.length ? ` (fotogramas desde cero): ${spikes.join(' ')}` : ': ninguno'}`)
if (spikes.length) warnings.push(`${spikes.length} fotogramas con un salto de brillo aislado`)

const flashes = findFlashes(pixels, fps)
for (const { kind, from, to, rate, zone } of flashes) {
  const [x, y, width, height] = zone.map(value => `${Math.round(value * 100)}%`)
  warnings.push(`Destellos de ${kind}: ${rate} por segundo entre ${time(from)} y ${time(to)}, zona x ${x}, y ${y}, ancho ${width}, alto ${height}. El máximo es 3`)
}
if (!flashes.length) console.log('Destellos: ningún tramo supera 3 por segundo')

const median = (values: Float64Array) => values.toSorted()[Math.floor(values.length / 2)] ?? 0
/** Instante del valor más alto a menos de 0,15 s. Nada si no destaca sobre lo que lo rodea. */
function nearest(values: Float64Array, rate: number, offset: number, at: number, floor: number) {
  const slice = (reach: number): [number, number] => [Math.max(0, Math.ceil((at - reach - offset) * rate)), Math.floor((at + reach - offset) * rate) + 1]
  const [from, to] = slice(0.15)
  let best = from
  for (let i = from; i < Math.min(to, values.length); i++) if (values[i]! > values[best]!) best = i
  const value = values[best] ?? 0
  return value > floor && value > 3 * median(values.subarray(...slice(0.5))) ? best / rate + offset : undefined
}

// Sonido
if (!sound || !meter || !report) {
  if (given.length) console.log('Sin audio: los golpes no se comprueban')
} else {
  const text = await report
  if (await meter.exited) throw new Error(`No se pudo medir el audio\n${text}`)
  const measured = JSON.parse(text.slice(text.lastIndexOf('{'), text.lastIndexOf('}') + 1)) as { input_i: string; input_tp: string }
  const loudness = Number(measured.input_i)
  const peak = Number(measured.input_tp)
  if (Number.isFinite(loudness)) console.log(`Volumen ${loudness} LUFS, pico real ${peak} dBTP`)
  // loudnorm escribe "-inf", que Number no entiende.
  if (!Number.isFinite(loudness)) warnings.push('La pista de audio está en silencio')
  else if (Math.abs(loudness + 14) > 1) warnings.push(`El volumen es ${loudness} LUFS. El objetivo es -14, con 1 de margen`)
  if (peak > -1) warnings.push(`El pico real es ${peak} dBTP. El máximo es -1`)
  const gap = Number(sound.duration) - Number(picture.duration)
  if (Math.abs(gap) > 0.1) warnings.push(`El audio dura ${time(Math.abs(gap))} ${gap > 0 ? 'más' : 'menos'} que la imagen`)

  const cuts = [...changes].flatMap((change, i) => (change > 20 && change > 3 * Math.max(changes[i - 1] ?? 0, changes[i + 1] ?? 0) ? [i / fps] : []))
  const cues = given.length ? given : cuts
  if (cues.length && Number.isFinite(loudness)) {
    // Conserva el silencio inicial si el audio empieza después que la imagen.
    const { flux, rate, hop, size: length } = await attacks(video, ['-map', '0:a:0', '-af', 'aresample=async=1:first_pts=0'])
    const start = (hop + length / 2) / rate
    console.log(given.length ? 'Golpes' : 'Cortes (un corte sin sonido propio no es un fallo)')
    console.log(given.length ? 'segundo imagen sonido diferencia' : 'corte sonido diferencia')
    for (const cue of cues) {
      const seen = given.length ? nearest(peaks, fps, 0, cue, 4) : cue
      const heard = nearest(flux, rate / hop, start, cue, 5)
      const delta = seen === undefined || heard === undefined ? undefined : Math.round((heard - seen) * 1000)
      const cell = (value?: number) => value?.toFixed(2) ?? '-'
      // Sin golpes, la imagen es el propio corte.
      console.log([cue.toFixed(2), ...(given.length ? [cell(seen)] : []), cell(heard), delta === undefined ? '-' : `${delta > 0 ? '+' : ''}${delta} ms`].join(' '))
      if (!given.length) continue
      if (heard === undefined) warnings.push(`No se distingue un sonido cerca de ${time(cue)}`)
      if (seen === undefined) warnings.push(`No se distingue un cambio de imagen cerca de ${time(cue)}. Compruébalo a ojo`)
      if (delta !== undefined && Math.abs(delta) > 60) warnings.push(`En ${time(cue)} el sonido llega ${Math.abs(delta)} ms ${delta > 0 ? 'después' : 'antes'} que la imagen`)
    }
  }
}

console.log(sheet)
console.log(warnings.length ? `Avisos:\n${warnings.map(warning => `- ${warning}`).join('\n')}` : 'Sin avisos')
