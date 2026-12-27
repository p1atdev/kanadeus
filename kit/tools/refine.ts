// Refresh the ink on a fitted Kanadeus rig without running the solver.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { loadIkiModel } from '@ikijs/format'
import { paintAtlas, pngSize, checkSize } from '../src/rig.js'
import { rigDigest } from './ink-check.js'
import { pack } from './bundle.js'

const [file, input, out, ...extra] = process.argv.slice(2)
if (!out || extra.length)
  throw Error('Usage: kanadeus refine take/character.iki <layers | art.layers.json | --align> new-take')
if (fs.existsSync(out)) throw Error('Choose a fresh take folder.')
const source = fs.readFileSync(file, 'utf8'),
  model = JSON.parse(source)
loadIkiModel(source)
const { width: W, height: H } = model.canvas
const parts = new Map<string, import('@ikijs/format').IkiPart>(model.parts.map((p) => [p.id, p]))
const beside = (name) => path.join(path.dirname(file), name)
const read = (name) => JSON.parse(fs.readFileSync(name, 'utf8'))
const report = fs.existsSync(beside('inspection.json')) ? read(beside('inspection.json')) : {}
const proof = {
  parent: createHash('sha256').update(source).digest('hex'),
  rig: rigDigest(model),
  updated: [],
  fringe: [],
}
const png = (data) => {
  if (typeof data !== 'string' || !data.startsWith('data:image/png;base64,'))
    throw Error('Expected embedded PNG artwork.')
  return Buffer.from(data.slice(22), 'base64')
}
const size = (bytes) => pngSize(new DataView(bytes.buffer, bytes.byteOffset, bytes.length), 1)
const edits = new Map()
function add({ name, x = 0, y = 0, w = W, h = H }, bytes) {
  const id = name?.replace(/\.png$/, '')
  if (!name?.endsWith('.png') || !parts.has(id) || edits.has(id))
    throw Error('Unknown or duplicate layer ' + name)
  if (
    ![x, y, w, h].every(Number.isInteger) ||
    x < 0 ||
    y < 0 ||
    w < 1 ||
    h < 1 ||
    x + w > W ||
    y + h > H
  )
    throw Error('Check registration for ' + name)
  edits.set(id, { x, y, w, h, bytes })
}
if (input !== '--align') {
  if (report.cutout) throw Error('For original pixels use --align or rebuild the verified cutout stack.')
  if (fs.statSync(input).isDirectory()) {
    for (const f of fs.readdirSync(input, { withFileTypes: true }))
      if (f.isFile() && /\.png$/i.test(f.name))
        add({ name: f.name }, () => fs.readFileSync(path.join(input, f.name)))
  } else {
    const stack = read(input)
    if (stack.format !== 'kanadeus-layers-1' || size(png(stack.painting)).join() !== [W, H].join())
      throw Error('Expected a registered .layers.json on this canvas.')
    for (const layer of stack.layers) add(layer, () => png(layer.png))
  }
  if (!edits.size) throw Error('Supply registered PNG layers or a .layers.json stack.')
  checkSize(W, H, edits.size)
}

// Legacy kits placed the endpoints at texel centres. Recover each exact
// rectangle and preserve authored local UVs, including irregular meshes.
const pages = await Promise.all(
  model.textures.map(async (t) => {
    const bytes = png(t.source)
    size(bytes)
    return loadImage(bytes)
  })
)
const crops = new Map(),
  owners = new Map()
const near = (a, b) => Math.abs(a - b) < 0.0001
for (const p of model.parts) {
  const { index, uv } = p.texture,
    page = pages[index],
    { width: w, height: h } = p
  const sx = uv.width * page.width,
    sy = uv.height * page.height
  const inset = near(sx, w - 1) && near(sy, h - 1) ? 0.5 : 0
  const x = uv.x * page.width - inset,
    y = uv.y * page.height - inset
  if (
    ![w, h].every(Number.isInteger) ||
    !near(x, Math.round(x)) ||
    !near(y, Math.round(y)) ||
    !near(sx, w - 2 * inset) ||
    !near(sy, h - 2 * inset) ||
    sx <= 0 ||
    sy <= 0 ||
    Math.round(x) < 0 ||
    Math.round(y) < 0 ||
    Math.round(x) + w > page.width ||
    Math.round(y) + h > page.height
  )
    throw Error('Expected a registered Kanadeus tile for ' + p.id + '. Rebind this drawing instead.')
  const open = p.id.replace(/^lash_(closed|smile)_/, 'lash_')
  const shares = (id) => JSON.stringify(parts.get(id)?.texture) === JSON.stringify(p.texture)
  const closed = p.id.replace(/^lash_smile_/, 'lash_closed_')
  // A smile can inherit a newly supplied closed stroke or an existing
  // closed tile. Keep a separately painted smile independent on a refit.
  let id = p.id
  if (open !== p.id && !edits.has(id)) {
    if (closed !== id && shares(closed) && (!shares(open) || edits.has(closed))) id = closed
    else if (shares(open)) id = open
  }
  owners.set(p.id, id)
  if (crops.has(id)) continue
  const img = createCanvas(w, h),
    g = img.getContext('2d'),
    edit = edits.get(id)
  if (!edit) g.drawImage(page, Math.round(x), Math.round(y), w, h, 0, 0, w, h)
  else {
    const bbox = report.layers?.find((l) => l.role === open)?.bbox
    const left = bbox?.x ?? W / 2 + p.transform.x - w / 2,
      top = bbox?.y ?? H / 2 - p.transform.y - h / 2
    if (![left, top].every(Number.isInteger) || (bbox && (bbox.w !== w || bbox.h !== h)))
      throw Error('Check original registration for ' + id)
    const bytes = edit.bytes(),
      [iw, ih] = size(bytes)
    if (iw !== edit.w || ih !== edit.h) throw Error('Check PNG dimensions for ' + id)
    const image = await loadImage(bytes),
      dx = edit.x - left,
      dy = edit.y - top
    const tmp = createCanvas(iw, ih).getContext('2d')
    tmp.drawImage(image, 0, 0)
    const rgba = tmp.getImageData(0, 0, iw, ih).data
    let inside = false,
      count = 0,
      maxAlpha = 0
    for (let j = 0; j < ih; j++)
      for (let i = 0; i < iw; i++) {
        const a = rgba[(j * iw + i) * 4 + 3]
        if (!a) continue
        if (i + dx >= 0 && j + dy >= 0 && i + dx < w && j + dy < h) inside = true
        else {
          count++
          maxAlpha = Math.max(a, maxAlpha)
        }
      }
    if (!inside || maxAlpha >= 8)
      throw Error('Check ' + id + ' against its original bounds. Rebind to extend the silhouette.')
    if (count) proof.fringe.push({ id, count, maxAlpha })
    g.drawImage(image, dx, dy)
    proof.updated.push(id)
  }
  crops.set(id, { img })
}
const sources = Array.from(crops, ([id, { img }]) => ({ id, width: img.width, height: img.height }))
delete report.atlasOrder
const { atlas, rects } = paintAtlas(sources, crops, createCanvas, report)
for (const p of model.parts) {
  const uv = rects.get(owners.get(p.id)),
    old = p.texture.uv
  p.mesh.uvs = p.mesh.uvs.map((v, i) =>
    i % 2 ? uv.y + ((v - old.y) * uv.height) / old.height : uv.x + ((v - old.x) * uv.width) / old.width
  )
  p.texture = { index: 0, uv }
}
model.textures = [{ source: atlas.toDataURL('image/png') }]
const data = JSON.stringify(model)
loadIkiModel(data)
if (rigDigest(JSON.parse(data)) !== proof.rig) throw Error('The fitted rig changed.')
report.atlas = [atlas.width, atlas.height]
report.lidInk = [...crops.keys()].filter((k) => /^lash_(closed|smile)_[LR]$/.test(k))
for (const role of report.lidInk) {
  const alternateFor = role.replace(/^lash_(closed|smile)_/, 'lash_')
  const open = report.layers?.find((l) => l.role === alternateFor)
  if (open && !report.layers.some((l) => l.role === role))
    report.layers.push({ role, bbox: open.bbox, alternateFor })
}
report.refinement = proof
fs.mkdirSync(out)
if (fs.existsSync(beside('finish.json')))
  fs.copyFileSync(beside('finish.json'), path.join(out, 'finish.json'))
fs.writeFileSync(path.join(out, 'character.iki'), data)
fs.writeFileSync(path.join(out, 'inspection.json'), JSON.stringify(report, null, 2))
fs.writeFileSync(path.join(out, 'atlas.png'), atlas.toBuffer('image/png'))
await pack(out, data, path.parse(file).name)
console.log('Saved', out, '·', proof.updated.length, 'repainted tiles · same rig', proof.rig)
if (proof.fringe.length) console.log('Faint samples outside the fit', proof.fringe)
