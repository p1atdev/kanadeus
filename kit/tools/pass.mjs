// Build a new playable take from one selected .iki and a small editable module.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadIkiModel } from '@ikijs/format'
import { pack } from './bundle.mjs'
import { readRig } from './pass-check.mjs'
import { checkRigChange } from '../src/pass.js'
import { authorScene, authorRepertoire, physicsCheck } from '../src/dynamics.js'

const [role, file, source, out, plan] = process.argv.slice(2)
if (!['physics', 'animator', 'facial'].includes(role) || !file?.endsWith('.iki') || !source || !out)
  throw Error(
    'bun tools/pass.mjs physics|animator|facial input.iki module.mjs new-folder [finish.json]'
  )
if (fs.existsSync(out)) throw Error('Choose a fresh take folder.')
const input = readRig(file),
  model = structuredClone(input)
const edit = await import(pathToFileURL(path.resolve(source)).href)
if (role === 'physics') {
  if (typeof edit.tune !== 'function')
    throw Error('Export tune(model) to edit physics and physicsChains.')
  await edit.tune(model)
} else if (role === 'facial') {
  if (typeof edit.perform !== 'function')
    throw Error('Export perform(model) to polish expression targets and primary face keys.')
  await edit.perform(model)
} else {
  if (model.motions) delete model.motions.Rehearsal
  authorScene(model, edit.scene)
  if (edit.repertoire) {
    const { faces = {}, scenes = {} } = edit.repertoire
    model.expressions = model.expressions?.filter((f) => !Object.hasOwn(faces, f.id)) ?? []
    for (const key of Object.keys(scenes)) delete model.motions['Scene_' + key]
    authorRepertoire(model, edit.repertoire)
  }
}
const raw = JSON.stringify(model)
loadIkiModel(raw)
checkRigChange(role, input, JSON.parse(raw))
const probe = physicsCheck(model)
const base = path.dirname(file)
const finish = plan ?? path.join(base, 'finish.json')
if (!fs.existsSync(finish)) throw Error('Supply the director’s finish.json as the last argument.')
fs.mkdirSync(out, { recursive: true })
fs.copyFileSync(finish, path.join(out, 'finish.json'))
const info = path.join(base, 'inspection.json')
if (fs.existsSync(info)) fs.copyFileSync(info, path.join(out, 'inspection.json'))
fs.writeFileSync(path.join(out, 'character.iki'), raw)
fs.writeFileSync(path.join(out, 'probe.json'), JSON.stringify(probe, null, 2))
await pack(out, raw, model.name || role)
console.log(
  'Saved',
  out,
  '·',
  probe.clip,
  '·',
  probe.channels.length,
  'solver outputs. Run tools/review.mjs on this folder.'
)
