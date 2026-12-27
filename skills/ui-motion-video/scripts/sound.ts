// bun sound.ts video.mp4 salida.mp4 efecto@segundo[:volumen[:duración]]… [música.mp3@inicio]
// Sintetiza los efectos, los mezcla con la música, ajusta el volumen a -14 LUFS y revisa el resultado con review.ts.
// Efectos: tap tick pop whoosh rise chime scratch shutter thud. Ejemplo: tap@1.6 whoosh@2:0.7:0.5 chime@4
// La pantalla y el sonido coinciden en ese segundo. En whoosh y rise es el momento de más fuerza.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { run } from './media.ts'

const [input, output, ...cues] = process.argv.slice(2)
if (!input || !output || !cues.length) throw new Error('sound.ts video.mp4 salida.mp4 tap@1.6 whoosh@2:0.7:0.5 [música.mp3@0]')
if (input === output) throw new Error('La salida debe ser otro archivo: el video sin sonido se conserva')
const rate = 48000
const tau = 2 * Math.PI

/** Ruido repetible: el mismo comando da siempre el mismo sonido. */
let state = 1
const noise = () => {
  state = (state * 16807) % 2147483647
  return (state / 2147483647) * 2 - 1
}
/** Filtro de paso banda de estado variable. `tone` puede cambiar en cada muestra. */
function band(width = 0.6) {
  let low = 0
  let middle = 0
  return (value: number, tone: number) => {
    const f = 2 * Math.sin((Math.PI * Math.min(tone, 9000)) / rate)
    low += f * middle
    middle += f * (value - low - width * middle)
    return middle
  }
}
const decay = (time: number, length: number) => (time < 0 ? 0 : Math.min(1, time / 0.0015) * Math.exp(-time / length))

interface Effect {
  length: number
  /** Parte del efecto que suena antes del momento indicado. */
  lead?: number
  /** Devuelve la muestra del segundo `time`, con `part` de 0 a 1. */
  make(): (time: number, part: number) => number
}
const effects: Record<string, Effect> = {
  tap: { length: 0.16, make: () => { const f = band(0.8); return time => 0.9 * Math.sin(tau * (190 * time - 260 * time * time)) * decay(time, 0.028) + 0.9 * f(noise(), 2600) * decay(time, 0.006) } },
  tick: { length: 0.06, make: () => { const f = band(0.3); return time => 1.1 * f(noise(), 4200) * decay(time, 0.005) + 0.25 * Math.sin(tau * 2100 * time) * decay(time, 0.008) } },
  pop: { length: 0.18, make: () => time => Math.sin(tau * (380 * time + 1500 * time * time)) * decay(time, 0.035) },
  thud: { length: 0.45, make: () => { const f = band(0.9); return time => Math.sin(tau * (62 * time + 3.2 * (1 - Math.exp(-time / 0.03)))) * decay(time, 0.12) + 0.3 * f(noise(), 700) * decay(time, 0.012) } },
  shutter: { length: 0.2, make: () => { const f = band(0.5); return time => 1.2 * f(noise(), 3200) * (decay(time, 0.008) + 0.8 * decay(time - 0.07, 0.012)) } },
  chime: { length: 1.6, make: () => time => [[1, 0.5, 0.5], [1.5, 0.3, 0.42], [2.01, 0.22, 0.3], [3.98, 0.08, 0.12]].reduce((sum, [ratio, level, length], i) => sum + level! * Math.sin(tau * 784 * ratio! * time) * decay(time - (i === 1 ? 0.09 : 0), length!), 0) },
  scratch: { length: 0.8, make: () => { const f = band(0.7); return (time, part) => 0.6 * f(noise(), 2400 + 900 * Math.sin(time * 23)) * Math.min(1, part * 40) * Math.min(1, (1 - part) * 6) * (0.65 + 0.35 * Math.sin(time * 61)) } },
  whoosh: { length: 0.6, lead: 0.5, make: () => { const f = band(0.55); return (_, part) => 1.1 * f(noise(), 300 + 2300 * Math.sin(Math.PI * part) ** 2) * Math.sin(Math.PI * part) ** 2.4 } },
  rise: { length: 1, lead: 0.95, make: () => { const f = band(0.4); return (_, part) => 0.9 * f(noise(), 250 + 3800 * part ** 2) * part ** 2.2 * Math.min(1, (1 - part) * 20) } },
}

const probe = async (path: string) => Number(new TextDecoder().decode(await run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path])))
const duration = await probe(input)
const track = new Float32Array(Math.ceil(duration * rate))
let music: { path: string; from: number } | undefined
const hits: number[] = []
for (const cue of cues) {
  const at = cue.lastIndexOf('@')
  const name = at < 0 ? cue : cue.slice(0, at)
  const [second = 0, volume = 1, length] = (at < 0 ? '0' : cue.slice(at + 1)).split(':').map(Number)
  if (/\.\w+$/.test(name)) {
    music = { path: name, from: second }
    continue
  }
  const effect = effects[name]
  if (!effect) throw new Error(`No existe el efecto ${name}. Hay: ${Object.keys(effects).join(' ')}`)
  if (!(second >= 0 && second < duration)) throw new Error(`${cue} queda fuera del video, que dura ${duration} s`)
  const seconds = length ?? effect.length
  const make = effect.make()
  const start = Math.round((second - (effect.lead ?? 0) * seconds) * rate)
  const total = Math.round(seconds * rate)
  for (let i = 0; i < total; i++) {
    const fade = Math.min(1, (total - i) / (0.01 * rate))
    const value = make(i / rate, i / total) * volume * fade
    if (track[start + i] !== undefined) track[start + i]! += value
  }
  // Los barridos y los roces no tienen un golpe que medir.
  if (!effect.lead && name !== 'scratch') hits.push(second)
}

const folder = `${output}.sound`
await Bun.$`mkdir -p ${folder}`
try {
  const raw = join(folder, 'effects.f32')
  const mix = join(folder, 'mix.wav')
  await Bun.write(raw, track)
  const source = ['-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', raw]
  // Una sala corta une los efectos. Con música, esta baja mientras suenan.
  const room = 'aecho=0.9:0.5:23|41|67:0.16|0.11|0.07,aformat=channel_layouts=stereo'
  const graph = music
    ? `[0:a]${room},apad,atrim=0:${duration},asplit[fx][key];[1:a]aresample=${rate},aformat=channel_layouts=stereo,afade=t=out:st=${Math.max(0, duration - 0.8)}:d=0.8,apad,atrim=0:${duration}[song];[song][key]sidechaincompress=threshold=0.05:ratio=5:attack=8:release=260[low];[low][fx]amix=inputs=2:normalize=0:duration=longest[out]`
    : `[0:a]${room},apad,atrim=0:${duration}[out]`
  await run(['ffmpeg', '-v', 'error', '-y', '-nostdin', ...source, ...(music ? ['-ss', String(music.from), '-i', music.path] : []), '-filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_f32le', mix])

  const loudness = async (filter: string) => {
    const meter = Bun.spawn(['ffmpeg', '-hide_banner', '-nostats', '-nostdin', '-i', mix, '-af', `${filter},loudnorm=print_format=json`, '-f', 'null', '-'], { stdout: 'ignore', stderr: 'pipe' })
    const text = await new Response(meter.stderr).text()
    if (await meter.exited) throw new Error(text)
    return Number((JSON.parse(text.slice(text.lastIndexOf('{'), text.lastIndexOf('}') + 1)) as { input_i: string }).input_i)
  }
  // El limitador quita volumen a los golpes, así que la ganancia se corrige hasta llegar. Más de 30 dB los aplastaría.
  let gain = 0
  const filter = () => `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=0.8:attack=1:release=60:level=0,aresample=${rate}`
  for (let i = 0; i < 6; i++) {
    const level = await loudness(filter())
    if (!Number.isFinite(level)) throw new Error('La mezcla está en silencio')
    if (Math.abs(level + 14) < 0.3) break
    gain = Math.min(30, gain - 14 - level)
  }
  await run(['ffmpeg', '-v', 'error', '-y', '-nostdin', '-i', input, '-i', mix, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-af', filter(), '-c:a', 'aac', '-b:a', '256k', '-t', String(duration), '-movflags', '+faststart', output])
} finally {
  await rm(folder, { recursive: true, force: true })
}
await Bun.spawn([process.execPath, join(import.meta.dir, 'review.ts'), output, ...hits.map(String)], { stdin: 'ignore', stdout: 'inherit', stderr: 'inherit' }).exited
