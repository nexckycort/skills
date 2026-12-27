// Detector de ataques de sonido. Lo comparten beats.ts y review.ts.
import { run } from './media.ts'

const rate = 11025
const hop = 55
const size = 512

/** FFT radix 2 en el sitio, con las raíces de la unidad calculadas una sola vez. */
const cosines = Float64Array.from({ length: size / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / size))
const sines = Float64Array.from({ length: size / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / size))
const reversed = Uint16Array.from({ length: size }, (_, i) => parseInt(i.toString(2).padStart(Math.log2(size), '0').split('').reverse().join(''), 2))
function fft(re: Float64Array, im: Float64Array) {
  for (let width = 2; width <= size; width *= 2) {
    const half = width / 2
    const step = size / width
    for (let start = 0; start < size; start += width)
      for (let k = 0; k < half; k++) {
        const a = start + k
        const b = a + half
        const c = cosines[k * step]!
        const s = sines[k * step]!
        const x = re[b]! * c - im[b]! * s
        const y = re[b]! * s + im[b]! * c
        re[b] = re[a]! - x
        im[b] = im[a]! - y
        re[a]! += x
        im[a]! += y
      }
  }
}

const hann = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)))

/** Flujo espectral: cuánta energía nueva aparece en cada ventana. El ataque cae en el centro de la ventana. */
export async function attacks(path: string, filters: string[] = []) {
  const audio = new Float32Array((await run(['ffmpeg', '-v', 'error', '-nostdin', '-i', path, ...filters, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'])).buffer)
  const count = Math.floor((audio.length - size) / hop) + 1
  if (count < 2) throw new Error('El audio es demasiado corto')
  const flux = new Float64Array(count - 1)
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  let previous = new Float64Array(size / 2 + 1)
  let current = new Float64Array(size / 2 + 1)
  for (let frame = 0; frame < count; frame++) {
    for (let i = 0; i < size; i++) {
      const j = reversed[i]!
      re[i] = audio[frame * hop + j]! * hann[j]!
    }
    im.fill(0)
    fft(re, im)
    let rise = 0
    for (let i = 0; i <= size / 2; i++) {
      current[i] = Math.log1p(30 * Math.hypot(re[i]!, im[i]!))
      rise += Math.max(0, current[i]! - previous[i]!)
    }
    if (frame) flux[frame - 1] = rise
    ;[previous, current] = [current, previous]
  }
  return { audio, flux, rate, hop, size }
}
