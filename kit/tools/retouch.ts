import type { Rectangle } from '../src/types.js'
interface CropResult {
  label: string
  box: Rectangle
  changed: number
}
interface RetouchReport {
  canvas: number[]
  registration: Rectangle
  crops: (CropResult & { total: number; file: string })[]
  blind?: { folder: string; answers: string; areas: number }
  proof?: {
    reference: string
    before: string
    after: string
    registration: Rectangle
    crops: CropResult[]
  }
  changedLayers?: string[]
}
// Evidence for the art review, before a rig exists. No layers are modified.
// Boxes are in painting coordinates, with the same registration as kanadeus review.
import fs from 'node:fs'
import path from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readStack, referenceId } from './stack-proof.js'
import { assignmentArgs } from './settings.js'

const { args, order: job } = assignmentArgs('retoucher')
const [config, reference, before, after, out, registration, ...extra] = args
if (!out || extra.length)
  throw Error(
    'Use kanadeus retouch finish.json reference.png before.layers.json after.layers.json proof-dir [x,y,w,h]'
  )
const { crops }: { crops: { label: string; box: Rectangle }[] } = JSON.parse(
  fs.readFileSync(config, 'utf8')
)
if (!Array.isArray(crops) || !crops.length || crops.length > 10)
  throw Error('Supply 1 to 10 named crops in finish.json.')
const layered = before.endsWith('.layers.json')
if (layered !== after.endsWith('.layers.json')) throw Error('Compare two layer files or two PNGs.')
const ref = fs.readFileSync(reference)
const [first, last] = layered ? [before, after].map(readStack) : []
if (
  layered &&
  (first.layers.length !== last.layers.length ||
    first.layers.some((l, i) => l.name !== last.layers[i].name))
)
  throw Error(
    'Keep layer identities and order intact. Send construction changes back to the layer artist.'
  )
const [source, old, paint] = await Promise.all(
  [ref, first?.painting ?? fs.readFileSync(before), last?.painting ?? fs.readFileSync(after)].map(
    (data) => loadImage(data)
  )
)
const W = paint.width,
  H = paint.height
if (old.width !== W || old.height !== H) throw Error('Use the same painting canvas before and after.')
if (!registration && (source.width !== W || source.height !== H))
  throw Error('Supply x,y,w,h for the registered illustration.')
const register = registration ? registration.split(',').map(Number) : [0, 0, W, H]
function valid(box): box is Rectangle {
  if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isInteger)) return false
  const [x, y, w, h] = box
  return x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= W && y + h <= H
}
if (!valid(register)) throw Error('Invalid illustration placement.')
if (
  crops.some(
    (c) =>
      !c ||
      typeof c.label !== 'string' ||
      !c.label.trim() ||
      c.label.length > 100 ||
      !valid(c.box) ||
      Math.max(...c.box.slice(2)) > 512
  )
)
  throw Error('Use named detail crops up to 512 × 512 inside the painting.')
const original = createCanvas(W, H)
original.getContext('2d').drawImage(source, ...register)
const report: RetouchReport = { canvas: [W, H], registration: register, crops: [] }
fs.mkdirSync(out)
// Keep the answer key and change counts outside the first-look packet. Shuffle
// each area independently so one obvious repair cannot give away all the rest.
fs.mkdirSync(path.join(out, 'blind'))
const key = {}
function blind(file, label, images, w, h, order) {
  const cell = Math.max(w + 16, 132)
  const sheet = createCanvas(cell * 3, h + 68),
    g = sheet.getContext('2d')
  g.fillStyle = '#f6f3ef'
  g.fillRect(0, 0, sheet.width, sheet.height)
  g.fillStyle = '#382e36'
  g.font = '600 17px sans-serif'
  g.fillText(label, 12, 22, sheet.width - 24)
  g.font = '15px sans-serif'
  for (const [i, index] of order.entries()) {
    const x = i * cell + Math.floor((cell - w) / 2)
    g.fillText(['Reference', 'A', 'B'][i], x, 48)
    g.fillStyle = 'white'
    g.fillRect(x, 59, w, h)
    g.drawImage(images[index], x, 59, w, h)
    g.fillStyle = '#382e36'
  }
  fs.writeFileSync(path.join(out, 'blind', file), sheet.toBuffer('image/png'))
  key[file] = { label, retouch: order[1] === 2 ? 'A' : 'B' }
}
const shuffle = () => (Math.random() < 0.5 ? [0, 1, 2] : [0, 2, 1])
// Tiny, value-only read for large shapes. Preserve the source registration and
// alpha on white. Keep its randomization independent of the color comparison.
const tinyScale = Math.min(1, 210 / W, 230 / H)
const tw = Math.max(1, Math.round(W * tinyScale)),
  th = Math.max(1, Math.round(H * tinyScale))
// Average registered pixels on white in strips. One-step canvas minification
// can discard narrow embroidery and break ink on the high-resolution source.
const strip = createCanvas(W, Math.ceil(H / th) + 1).getContext('2d')
const tiny = [original, old, paint].map((image) => {
  const c = createCanvas(tw, th),
    g = c.getContext('2d')
  const pixels = g.getImageData(0, 0, tw, th),
    d = pixels.data
  for (let j = 0; j < th; j++) {
    const y = Math.floor((j * H) / th),
      h = Math.floor(((j + 1) * H) / th) - y
    strip.fillStyle = 'white'
    strip.fillRect(0, 0, W, h)
    strip.drawImage(image, 0, -y)
    const src = strip.getImageData(0, 0, W, h).data
    for (let i = 0; i < tw; i++) {
      const x = Math.floor((i * W) / tw),
        end = Math.floor(((i + 1) * W) / tw)
      let sum = 0
      for (let row = 0; row < h; row++)
        for (let col = x; col < end; col++) {
          const k = 4 * (row * W + col)
          sum += 0.2126 * src[k] + 0.7152 * src[k + 1] + 0.0722 * src[k + 2]
        }
      const pos = 4 * (j * tw + i)
      d[pos] = d[pos + 1] = d[pos + 2] = Math.round(sum / (h * (end - x)))
      d[pos + 3] = 255
    }
  }
  g.putImageData(pixels, 0, 0)
  return c
})
blind('values.png', 'Silhouette and large shadows', tiny, tw, th, shuffle())
const scale = Math.min(1, 540 / W, 960 / H)
blind(
  'full.png',
  'Whole silhouette and light',
  [original, old, paint],
  Math.max(1, Math.round(W * scale)),
  Math.max(1, Math.round(H * scale)),
  shuffle()
)
for (const [n, { label, box }] of crops.entries()) {
  const [, , w, h] = box
  const cw = Math.max(206, 3 * w + 20)
  const sheet = createCanvas(cw * 3 + 12, h * 4 + 124),
    g = sheet.getContext('2d')
  g.fillStyle = '#f6f3ef'
  g.fillRect(0, 0, sheet.width, sheet.height)
  g.fillStyle = '#382e36'
  g.font = '600 19px sans-serif'
  g.fillText(label, 18, 28, sheet.width - 32)
  const tiles = []
  const rows = [original, old, paint].map((image, i) => {
    const col = i * cw + 6
    g.fillStyle = ['#504951', '#864e52', '#246360'][i]
    g.font = '600 16px sans-serif'
    g.fillText(['Reference', 'Before', 'After'][i], col + 10, 56)
    const tile = createCanvas(w, h),
      ctx = tile.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(image, ...box, 0, 0, w, h)
    tiles.push(tile)
    // Enlarge the registered sample, never the adjacent pixels across its boundary.
    g.drawImage(tile, col + Math.floor((cw - w) / 2), 66)
    g.drawImage(tile, col + Math.floor((cw - w * 3) / 2), 78 + h, w * 3, h * 3)
    return ctx.getImageData(0, 0, w, h).data
  })
  let changed = 0
  const [, a, b] = rows
  for (let k = 0; k < a.length; k += 4)
    if (a[k] !== b[k] || a[k + 1] !== b[k + 1] || a[k + 2] !== b[k + 2]) changed++
  const file = String(n + 1).padStart(2, '0') + '.png'
  const order = shuffle()
  blind(file, label + ' · 1×', tiles, w, h, order)
  blind(file.replace('.png', '-detail.png'), label + ' · 3×', tiles, 3 * w, 3 * h, order)
  g.font = '15px sans-serif'
  g.fillStyle = '#504951'
  g.fillText(
    '1× and 3×   ·   ' +
      (changed ? changed + ' of ' + w * h + ' pixels changed' : 'No visible change') +
      ' on white',
    18,
    sheet.height - 16
  )
  fs.writeFileSync(path.join(out, file), sheet.toBuffer('image/png'))
  report.crops.push({ label, box, changed, total: w * h, file })
}
fs.writeFileSync(path.join(out, 'reveal.json'), JSON.stringify(key, null, 2))
report.blind = { folder: 'blind', answers: 'reveal.json', areas: crops.length }
if (crops.length < 5)
  console.warn('Plan five visible areas when possible. Explain any omissions in the review.')
if (layered) {
  report.proof = {
    reference: referenceId(ref),
    before: first.id,
    after: last.id,
    registration: register,
    crops: report.crops.map(({ label, box, changed }) => ({ label, box, changed })),
  }
  report.changedLayers = last.layers
    .filter((layer, i) => JSON.stringify(layer) !== JSON.stringify(first.layers[i]))
    .map((l) => l.name)
  if (job?.retouch) {
    const { nextStage, handoff } = await import('../src/studio.js')
    const { role, turn } = nextStage(job)
    if (role === 'retoucher') {
      const relative = (file) => path.relative(process.cwd(), file).split(path.sep).join('/')
      const reply = {
        job: job.job,
        role,
        turn,
        outcome: 'ready',
        notes: 'Draft',
        evidence: [relative(after), relative(path.join(out, 'report.json'))],
        proof: report.proof,
      }
      handoff(job, reply)
      reply.notes = 'Replace with findings and what the next person should check.'
      fs.writeFileSync(path.join(out, 'reply.json'), JSON.stringify(reply, null, 2))
      console.log(
        'Inspect each sheet, edit notes in ' +
          out +
          '/reply.json and add the editable source to evidence.'
      )
    }
  }
}
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2))
console.log(
  report.crops.map((c) => c.file + '   ' + c.label + '   ' + c.changed + '/' + c.total).join('\n')
)
