// Local handoff for a single Kanadeus workspace. No provider calls.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { write } from './write.js'
import { handoff, deliveryFiles, pathOK } from '../../kit/src/studio.js'
import { checkPass } from '../../kit/tools/pass-check.js'
import { settings } from '../../kit/tools/settings.js'
import { checkRetouch } from '../../kit/tools/stack-proof.js'

const [command, id, ...args] = process.argv.slice(2)
const session = () => JSON.parse(fs.readFileSync('session.json', 'utf8'))
const { ticket, role, painting, rig, briefHash } = session()
if (!/^[a-f0-9]{16}$/.test(id) || ticket !== id)
  throw Error('That request is no longer active. Get the current request from the studio.')
const dir = 'requests/' + ticket
const target = dir + '/progress.json'
const previous = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target, 'utf8')) : null
const previews = previous?.ticket === ticket && Array.isArray(previous.previews) ? previous.previews : []
let phase = previous?.phase
function report(state: 'working' | 'paused' | 'ready', message: string, data: object = {}) {
  if (session().ticket !== ticket) throw Error('Request superseded.')
  const at = Date.now()
  const delta = previous?.state === 'working' ? Math.max(0, at - previous.at) : 0
  const elapsed = (previous?.elapsed || 0) + delta
  const recent = Array.isArray(previous?.recent) ? previous.recent.slice(-2) : []
  if (state === 'working' && recent.at(-1) !== message) recent.push(message)
  return write(
    target,
    JSON.stringify({ ticket, state, message, at, elapsed, phase, previews, recent, ...data })
  )
}
function check(file: string) {
  let p = '.'
  if (!pathOK(file)) throw Error('Use a portable relative filename with forward slashes.')
  for (const name of file.split('/')) {
    p = path.join(p, name)
    if (fs.lstatSync(p).isSymbolicLink()) throw Error('Use ordinary files.')
  }
  const info = fs.statSync(p)
  if (!info.isFile() || info.nlink !== 1 || !info.size)
    throw Error('Expected a nonempty file at ' + file)
  return info.size
}
// Freeze the shared frame so later edits to the artist's file cannot change a milestone.
async function share(file: string, caption: string, kind: string, crop: string) {
  const ext = path.extname(file || '').toLowerCase()
  if (kind && (ext !== '.png' || !['rough', 'detail', 'painting', 'retouch'].includes(kind)))
    throw Error('Use --kind rough, detail, painting or retouch only with a PNG preview.')
  if (!['.png', '.iki'].includes(ext) || check(file) > 16 * 1024 * 1024)
    throw Error('Share a PNG or Iki file up to 16 MB. For a larger rig, share a still frame.')
  let bytes = fs.readFileSync(file)
  if (ext === '.png') {
    if (
      bytes.length < 24 ||
      bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
      ![16, 20].every((i) => bytes.readUInt32BE(i) > 0 && bytes.readUInt32BE(i) <= 4096)
    )
      throw Error('Share a PNG up to 4096 pixels per side.')
    if (crop) {
      const w = bytes.readUInt32BE(16),
        h = bytes.readUInt32BE(20)
      const [x, y, width, height] = crop.split(',').map(Number)
      if (!/^\d{1,4}(,\d{1,4}){3}$/.test(crop) || !width || !height || x + width > w || y + height > h)
        throw Error('Use --crop x,y,width,height in whole pixels within the PNG.')
      // Only the requested detail is frozen, leaving the artist’s file intact.
      const { decode, encode } = await import('../../kit/tools/pixels.js')
      const src = decode(bytes, w, h)
      const detail = new Uint32Array(width * height)
      for (let row = 0; row < height; row++) {
        const start = (y + row) * w + x
        detail.set(src.subarray(start, start + width), row * width)
      }
      bytes = encode(width, height, detail)
      if (bytes.length > 16 * 1024 * 1024) throw Error('Choose a smaller preview crop.')
    }
  } else {
    const model = JSON.parse(bytes.toString('utf8'))
    if (
      !model.parts?.length ||
      !model.textures?.length ||
      !model.textures.every((t) => t.source?.startsWith('data:image/png;base64,'))
    )
      throw Error('Share an Iki rig with embedded PNG textures.')
  }
  const key = createHash('sha256').update(bytes).digest('hex') + ext
  if (!previews.some((p) => p.key === key)) {
    if (previews.length >= 8) throw Error('Eight previews shared. Continue with a text update.')
    await write(dir + '/' + key, bytes)
    previews.push({ key, caption, at: Date.now(), ...(kind ? { kind } : {}) })
  }
}
if (command === 'begin') {
  const text = fs.readFileSync(dir + '/brief.txt', 'utf8')
  if (
    briefHash &&
    [text, fs.readFileSync('brief.txt', 'utf8')].some(
      (t) => createHash('sha256').update(t).digest('hex') !== briefHash
    )
  )
    throw Error(
      'The prepared brief changed. Keep your edits and withdraw this request before preparing another.'
    )
  if (role === 'one-shot') phase ??= 'plan'
  await report('working', 'Reading the brief')
  console.log(text)
} else if (command === 'status' || command === 'pause') {
  function option(flag) {
    const i = args.indexOf(flag)
    if (i < 0) return null
    if (!args[i + 1] || args[i + 1].startsWith('--') || args.lastIndexOf(flag) !== i)
      throw Error('Give ' + flag + ' one value.')
    return args.splice(i, 2)[1]
  }
  const next = option('--phase')
  const preview = command === 'status' ? option('--preview') : null
  const crop = option('--crop')
  const kind = option('--kind') ?? (crop ? 'detail' : null)
  if (kind && !preview) throw Error('Include --preview file.png with --kind or --crop.')
  if (crop && kind !== 'detail') throw Error('Use --crop for a detail only.')
  if (next !== null) {
    if (role !== 'one-shot' || !['plan', 'paint', 'rig', 'animate', 'review'].includes(next))
      throw Error('For artist self-review use --phase plan, paint, rig, animate or review.')
    phase = next
  }
  const text = args.join(' ').trim()
  if (!text || text.length > 260) throw Error('Write a progress message of 1 to 260 characters.')
  if (preview !== null) await share(preview, text, kind, crop)
  await report(command === 'pause' ? 'paused' : 'working', text)
  const drawing = phase === 'paint' || role === 'artist' || role === 'retoucher'
  if (
    command === 'status' &&
    drawing &&
    previews.length < 6 &&
    !preview &&
    Date.now() - (previews.at(-1)?.at ?? 0) >= 180000
  )
    console.log(
      'When the next detail is visible, share a real work-in-progress PNG with --preview file.png --kind detail. Keep the final painting and motion slots free.'
    )
} else if (command === 'finish') {
  let reply
  if (role !== 'one-shot') {
    check(args[0])
    reply = JSON.parse(fs.readFileSync(args[0], 'utf8').replace(/^\uFEFF/, ''))
    const order = settings(dir + '/commission.json')
    handoff(order, reply)
    reply.evidence.forEach(check)
    if (role === 'retoucher') check(painting)
    checkRetouch(order, reply, painting)
    if (rig) check(rig)
    checkPass(order, reply, rig)
  }
  const files = deliveryFiles(role, reply, args)
  files.forEach(check)
  await report('ready', 'Ready for review', { reply, files })
  console.log('The studio can now pick up this delivery.')
} else throw Error('Use begin, status, pause or finish with the current request ID.')
