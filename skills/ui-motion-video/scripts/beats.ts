// bun beats.ts cancion.mp3 [bpm aproximado]   Tempo, fase y energía por compás, para que la entrada de la canción caiga en el plano clave.
import { attacks } from './attacks.ts'

const [path, guess] = process.argv.slice(2)
if (!path) throw new Error('beats.ts cancion.mp3 [bpm aproximado]')
const { audio, flux, rate, hop, size } = await attacks(path)

const mean = (values: Float64Array) => values.reduce((sum, value) => sum + value, 0) / values.length
const average = mean(flux)
const fps = rate / hop
const length = audio.length / rate
interface Beat {
  score: number
  bpm: number
  phase: number
}
function score(bpm: number, phase: number): Beat {
  const beats = Math.floor(((length - 2) * bpm) / 60)
  let sum = 0
  for (let i = 0; i < beats; i++) sum += flux[Math.floor((phase + (i * 60) / bpm) * fps)] ?? 0
  return { score: sum / beats / average, bpm, phase }
}
const range = (from: number, to: number, step: number) => Array.from({ length: Math.ceil((to - from) / step - 1e-9) }, (_, i) => from + i * step)
const best = (beats: Beat[]) => beats.reduce((a, b) => (b.score > a.score ? b : a))

const tempos = guess ? range(Number(guess) - 2, Number(guess) + 2, 0.05) : range(80, 160, 0.25)
const { bpm } = best(tempos.flatMap(bpm => range(0, 60 / bpm, 0.02).map(phase => score(bpm, phase))))
const beat = best(range(0, 60 / bpm, 0.005).map(phase => score(bpm, phase)))
// El ataque cae en el centro de la ventana de análisis.
const first = (beat.phase + size / 2 / rate) % (60 / bpm)
console.log(`${bpm.toFixed(2)} BPM, primer pulso en ${first.toFixed(2)} s, nitidez ${beat.score.toFixed(1)}`)
console.log('segundo  volumen  ataques')
const bar = 240 / bpm
for (let i = 0; i < Math.floor(length / bar); i++) {
  const from = i * bar
  const volume = Math.sqrt(mean(Float64Array.from(audio.subarray(Math.floor(from * rate), Math.floor((from + bar) * rate)), value => value * value)))
  const attacks = mean(flux.subarray(Math.floor(from * fps), Math.floor((from + bar) * fps)))
  console.log(`${from.toFixed(1).padStart(7)}  ${volume.toFixed(2)}     ${attacks.toFixed(0)}`)
}
