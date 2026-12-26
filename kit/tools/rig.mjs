import { authorScene, authorRepertoire } from '../src/dynamics.js'
import { cutout, saveProof } from './cutout.mjs'
import { loadIkiModel } from '@ikijs/format'
import { pack } from './bundle.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createCanvas, Path2D, loadImage } from '@napi-rs/canvas'
import { checkBudget, layerReader, pngSize, linkBends, joinLayers, shapePitch } from '../src/rig.js'
import { assignmentArgs } from './settings.mjs'
import { assessment } from '../src/commission.js'

const { args, order } = assignmentArgs()
if (!args[0] || args[0] === '--demo') throw Error('Supply registered layers, --draw or --cutout.')
const from = args[0],
  custom = from === '--draw',
  keep = from === '--cutout'
if (custom && !args[1])
  throw Error('Supply a trusted drawing module. Example: bun run rig --draw art.mjs take-01')
if (keep && !args[1]) throw Error('Supply a folder with manifest.json.')
let output = args[custom || keep ? 2 : 1]
if (!output) {
  let i = 1
  do {
    output = 'take-' + String(i++).padStart(2, '0')
  } while (fs.existsSync(output))
}
if (fs.existsSync(output)) throw Error('Keep the last take. Choose a new output folder.')
const title = 'character'
if ((order.artwork === 'cutout') !== keep)
  throw Error(
    'Match commission.json to the build. Use --cutout for original pixels and --draw or a PNG folder for redraw.'
  )
const checkedStack = keep ? cutout(args[1]) : null
const painted = new Map(checkedStack?.images)
let result
const moduleFile = custom ? args[1] : keep ? args[3] : null
const program = moduleFile ? await import(pathToFileURL(path.resolve(moduleFile)).href) : null
if (custom) {
  const draw = program.paint
  const images = await draw(createCanvas, Path2D, order)
  if (Object.keys(images).some((name) => !/^[a-z0-9_-]+\.png$/i.test(name)))
    throw Error('Use role names with the .png extension for painted layers.')
  const reader = layerReader(Object.keys(images), createCanvas, program?.rigOptions)
  for (const name of Object.keys(images)) {
    // A large drawing can supply a lazy painter per part to bound canvas memory.
    const image = typeof images[name] === 'function' ? await images[name]() : images[name]
    reader.add(name, image)
    painted.set(name, image.toBuffer('image/png'))
  }
  result = reader.finish()
} else {
  const files = keep
    ? Array.from(painted.keys(), (name) => ({ name }))
    : fs.readdirSync(from, { withFileTypes: true }).filter((f) => f.isFile() && /\.png$/i.test(f.name))
  checkBudget(files.length, 'painted layers')
  const reader = layerReader(
    files.map((f) => f.name),
    createCanvas,
    program?.rigOptions
  )
  let surface
  for (const { name } of files) {
    const bytes = keep ? painted.get(name) : fs.readFileSync(path.join(from, name))
    const [w, h] = pngSize(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), files.length)
    surface ??= createCanvas(w, h)
    if (w !== surface.width || h !== surface.height)
      throw Error('Use the same canvas dimensions for ' + name)
    const g = surface.getContext('2d')
    g.clearRect(0, 0, w, h)
    g.drawImage(await loadImage(bytes), 0, 0)
    reader.add(name, surface)
  }
  result = reader.finish()
}
const { data: base, report, atlas } = result
let data = base
if (
  keep ||
  program?.calibrate ||
  program?.scene !== undefined ||
  program?.repertoire !== undefined ||
  program?.follow !== undefined ||
  program?.joins ||
  program?.pitch
) {
  const model = JSON.parse(base)
  if (keep) {
    const stack = new Map(checkedStack.report.layers.map(({ role }, i) => [role, i]))
    const z = (p) => stack.get(p.id.replace(/^lash_(closed|smile)_/, 'lash_'))
    if (model.parts.some((p) => z(p) === undefined))
      throw Error('Cannot resolve cutout order for generated rig parts.')
    model.parts.sort((a, b) => z(a) - z(b)).forEach((p, i) => (p.order = i))
    const { layers, ...proof } = checkedStack.report
    report.cutout = { ...proof, layers: layers.length }
  }
  if (program?.follow !== undefined) {
    linkBends(model, program.follow)
    report.follow = program.follow
  }
  if (program?.joins) {
    joinLayers(model, program.joins)
    report.joins = program.joins
  }
  if (program?.pitch) {
    shapePitch(model, program.pitch)
    report.pitch = program.pitch
  }
  if (program?.calibrate) report.calibration = await program.calibrate(model, report, order)
  if (program?.scene !== undefined) authorScene(model, program.scene)
  if (program?.repertoire !== undefined) authorRepertoire(model, program.repertoire)
  checkBudget(model.parts.length)
  data = JSON.stringify(model)
  const checked = loadIkiModel(data)
  report.parts = checked.parts.length
  report.parameters = checked.parameters.map((p) => p.id)
}
report.commission = assessment(order, report.parts)
console.log(
  'Commission',
  order.frame,
  order.chibi ? 'chibi' : 'original proportions',
  '·',
  report.parts,
  report.commission.status,
  'target range',
  report.commission.min + '–' + report.commission.max
)
fs.mkdirSync(output, { recursive: true })
if (keep) saveProof(output, checkedStack)
if (custom || keep) {
  fs.mkdirSync(path.join(output, 'layers'))
  for (const [name, bytes] of painted) fs.writeFileSync(path.join(output, 'layers', name), bytes)
}
fs.writeFileSync(path.join(output, title + '.iki'), data)
fs.writeFileSync(path.join(output, 'inspection.json'), JSON.stringify(report, null, 2))
fs.writeFileSync(path.join(output, 'atlas.png'), atlas.toBuffer('image/png'))
await pack(output, data, title)
console.log(
  'Saved',
  output,
  report.layers.length,
  'painted layers →',
  report.parts,
  'rig parts,',
  report.parameters.length,
  'controls, embedded PNG',
  report.atlas
)
