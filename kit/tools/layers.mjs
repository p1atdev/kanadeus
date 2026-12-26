// Export an inspection copy of registered layers for the client's local desk.
import fs from 'node:fs'
import path from 'node:path'
import { decode, encode } from './pixels.mjs'
import { pngSize, checkBudget } from '../src/rig.js'

const [proof, folder, out] = process.argv.slice(2)
if (!proof || !folder || !out?.endsWith('.layers.json'))
  throw Error('Usage: bun tools/layers.mjs painting.png layers take-01.layers.json')
const names = fs
  .readdirSync(folder, { withFileTypes: true })
  .filter((f) => f.isFile() && /\.png$/i.test(f.name))
  .map((f) => f.name)
  .sort()
checkBudget(names.length, 'painted layers')
if (!names.length) throw Error('No layer PNGs.')
function png(file) {
  const stat = fs.lstatSync(file)
  if (!stat.isFile() || stat.size > 50 * 1024 * 1024) throw Error('Expected a regular PNG up to 50 MB.')
  return fs.readFileSync(file)
}
const data = (b) => 'data:image/png;base64,' + b.toString('base64')
const painting = png(proof)
const [W, H] = pngSize(new DataView(painting.buffer, painting.byteOffset, painting.length), names.length)
const layers = []
let length = painting.length
for (const name of names) {
  if (!/^[a-z0-9_-]{1,120}\.png$/i.test(name)) throw Error('Use a simple layer name: ' + name)
  const pixels = decode(png(path.join(folder, name)), W, H)
  let x = W,
    y = H,
    r = -1,
    b = -1
  for (let i = 0; i < pixels.length; i++)
    if (pixels[i] >>> 24) {
      const col = i % W,
        row = Math.floor(i / W)
      x = Math.min(x, col)
      y = Math.min(y, row)
      r = Math.max(r, col)
      b = Math.max(b, row)
    }
  if (r < 0) throw Error('Empty layer: ' + name)
  const w = r - x + 1,
    h = b - y + 1,
    crop = new Uint32Array(w * h)
  for (let j = 0; j < h; j++) {
    const start = (y + j) * W + x
    crop.set(pixels.subarray(start, start + w), j * w)
  }
  const bytes = encode(w, h, crop)
  length += bytes.length
  if (length > 36 * 1024 * 1024)
    throw Error(
      'Keep the review bundle under 50 MB. Preserve full-size originals in the working folder.'
    )
  layers.push({ name, x, y, w, h, png: data(bytes) })
}
fs.writeFileSync(
  out,
  JSON.stringify({ format: 'kanadeus-layers-1', painting: data(painting), layers }),
  { flag: 'wx' }
)
console.log('Saved', out, layers.length, 'separate painted layers', W, H)
