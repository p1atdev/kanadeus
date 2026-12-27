import type { Pose } from '../src/types.js'
import type { Capture, Difference } from '../src/review-player.js'
interface ReviewReport extends Partial<Awaited<ReturnType<Window['openRig']>>> {
  version: number
  sha256: string
  poses: Record<string, Difference & { values: Pose; missing: string[] }>
  flags: string[]
  crop: number[] | null
  commission?: unknown
  cutout?: unknown
  physics?: ReturnType<typeof physicsCheck>
  sameRest?: boolean
  floor?: Capture['floor']
  timeline?: Capture['checks']
  largestSteps?: Capture['checks']
  ink?: ReturnType<typeof checkInk>
  previous?: string
  revision?: { compared: number; changedFrames: string[] }
  shoesFixed?: boolean
}
// kanadeus review take-01 check-01 [--reference art.png] [--painting still.png] [--crop x,y,w,h] [--previous check-00]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { parseArgs } from 'node:util'
import players from '../../dist/players.json'
import { chromium } from 'playwright-core'
import { physicsCheck } from '../src/dynamics.js'
import { checkInk } from './ink-check.js'
import { createCanvas, loadImage } from '@napi-rs/canvas'

const { positionals: args, values: opts } = parseArgs({
  allowPositionals: true,
  options: {
    reference: { type: 'string' },
    painting: { type: 'string' },
    previous: { type: 'string' },
    crop: { type: 'string' },
  },
})
const [take, out] = args
if (!take || !out || args.length !== 2)
  throw Error(
    'Usage: kanadeus review take-01 check-01 [--reference art.png] [--painting still.png] [--crop x,y,w,h] [--previous check-00]'
  )
if (fs.existsSync(out)) throw Error('Choose a new review folder. Previous checks are kept intact.')
const files = fs.readdirSync(take).filter((s) => s.endsWith('.iki'))
if (files.length !== 1) throw Error('Supply a take folder with exactly one .iki model.')
const source = fs.readFileSync(path.join(take, files[0]), 'utf8')
const infoFile = path.join(take, 'inspection.json')
const info = fs.existsSync(infoFile) ? JSON.parse(fs.readFileSync(infoFile, 'utf8')) : null
const parsed = JSON.parse(source)
const previous: ReviewReport | undefined =
  opts.previous && JSON.parse(fs.readFileSync(path.join(opts.previous, 'report.json'), 'utf8'))
const reference = opts.reference && (await loadImage(fs.readFileSync(opts.reference)))
const painting = opts.painting && (await loadImage(fs.readFileSync(opts.painting)))
if (painting && (painting.width !== parsed.canvas.width || painting.height !== parsed.canvas.height))
  throw Error('The layered painting must use the model canvas dimensions.')
const crop = opts.crop?.split(',').map(Number)
if (
  crop &&
  (crop.length !== 4 || !crop.every(Number.isFinite) || Math.min(...crop) < 0 || !crop[2] || !crop[3])
)
  throw Error('Use --crop x,y,width,height in model pixels.')
const filename = (n) => path.join(out, n)
const save = (n, canvas) => fs.writeFileSync(filename(n + '.png'), canvas.toBuffer('image/png'))
const frameFile = (dir, name) => path.join(dir, 'frames', name + '.png')
const poses: Record<string, Pose> = {
  rest: {},
  left: { AngleX: -20 },
  right: { AngleX: 20 },
  up: { AngleY: 16 },
  down: { AngleY: -16 },
  tilt: { AngleZ: 18 },
  glance: { EyeBallX: 0.9, EyeBallY: 0.5 },
  wink: { EyeLOpen: 0 },
  smile: { MouthForm: 0.9, Cheek: 0.6 },
  reply: { MouthOpenY: 0.68, MouthForm: 0.27, AngleX: 15, BodyAngleX: -4, AngleY: 6, EyeBallX: -0.55 },
  cornerA: {
    AngleX: -23,
    AngleY: 14,
    AngleZ: -10,
    BodyAngleX: 6,
    EyeBallX: 0.42,
    EyeLOpen: 0.45,
    EyeROpen: 0.45,
    MouthOpenY: 0.56,
  },
  cornerB: { AngleX: 23, AngleY: -14, AngleZ: 10, BodyAngleX: -6, EyeBallX: -0.42, MouthOpenY: 0.79 },
  hairLeft: { HairSwayX: -7 },
  hairRight: { HairSwayX: 7 },
  hairRoll: { HairSwayZ: 9 },
  hairBack: { HairBackSway: 8 },
  lean: { BodyAngleX: 6, BodyAngleZ: -5 },
  breath: { Breath: 1 },
}
for (const i of [5, 25, 50, 75, 100]) {
  poses['speak' + i] = { MouthOpenY: i / 100 }
  poses['blink' + i] = { EyeLOpen: 1 - i / 100, EyeROpen: 1 - i / 100 }
}
poses.blink90 = { EyeLOpen: 0.1, EyeROpen: 0.1 }
poses.blink97 = { EyeLOpen: 0.03, EyeROpen: 0.03 }
poses.smileClosed = { ...poses.blink100, EyeLSmile: 1, EyeRSmile: 1 }
poses.pitchLow = { AngleY: -10 }
poses.pitchHigh = { AngleY: 10 }
if (parsed.parameters.some((p) => p.id === 'ParamStance')) {
  poses.weightLeft = { Stance: -1 }
  poses.weightRight = { Stance: 1 }
}
const dynamics = physicsCheck(parsed)
for (const [i, { input, output }] of dynamics.frames.entries()) {
  poses['still' + i] = input
  poses['spring' + i] = { ...input, ...output }
}
import { inspect } from './inspection.js'
import { playback } from './playback.js'
import { prepareReader } from './face-proof.js'
const finishFile = path.join(take, 'finish.json')
const finishConfig = fs.existsSync(finishFile) ? JSON.parse(fs.readFileSync(finishFile, 'utf8')) : {}
const finishSheets = inspect(parsed, finishConfig, poses)
poses.return = {}
const script = players.review
let browser
for (const option of process.env.KANADEUS_BROWSER
  ? [{ executablePath: process.env.KANADEUS_BROWSER }]
  : [{ channel: 'chrome' }, { channel: 'msedge' }, {}]) {
  try {
    browser = await chromium.launch({
      ...option,
      headless: true,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    break
  } catch (e) {
    if (option.executablePath || !option.channel)
      throw Error('Set KANADEUS_BROWSER to your local Chrome, Edge or Chromium executable. ' + e.message)
  }
}
const report: ReviewReport = {
  version: 1,
  sha256: createHash('sha256').update(source).digest('hex'),
  poses: {},
  flags: [],
  crop: crop || null,
}
report.commission = info?.commission
if (info?.cutout) report.cutout = info.cutout
report.physics = dynamics
if (!dynamics.channels.length) report.flags.push('No simulated output channels in this model.')
if (dynamics.resets.some((n) => n > 0)) report.flags.push('Solver reset during reversal.')
for (const c of dynamics.channels) {
  // Audition checks the independent probes before flagging silent outputs.
  if (c.clipped) report.flags.push(c.id + ' reached its travel limit.')
  if (c.end > c.peak * 0.03) report.flags.push('Check settling on ' + c.id)
}
if (info?.commission?.frame === 'full' && !poses.weightLeft)
  report.flags.push('Full body requested. Check custom stance and footwear by hand.')
const pictures: Record<string, Awaited<ReturnType<typeof loadImage>>> = {},
  motion = [],
  peaks = []
const parts = parsed.parts
const fade = parts.filter((p) =>
  p.bindings?.some((b) => b.parameter === 'ParamMouthOpenY' && b.channel === 'opacity')
)
if (fade.length >= 2)
  report.flags.push(
    'Opacity controls on ' +
      fade.map((p) => p.id).join(', ') +
      '. Check for two contours or a translucent cavity while speaking.'
  )
if (info?.turn?.clamped?.length)
  report.flags.push('The turn solver reported a clamp. Compare both endpoints.')
for (const [name, item] of Object.entries<{ tail?: { lashToLock: number; deg: number } }>(
  info?.turn?.hairSide || {}
)) {
  if (item.tail?.lashToLock < 0)
    report.flags.push(
      'Check the ' +
        name +
        ' lash against the lock at ' +
        item.tail.deg +
        ' degrees. Reported clearance ' +
        item.tail.lashToLock +
        ' px.'
    )
}
try {
  const page = await browser.newPage({ viewport: { width: 1536, height: 1536 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => report.flags.push(e.message))
  await page.setContent(
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; img-src blob: data:; connect-src data:"><body></body>'
  )
  await page.addScriptTag({ content: script })
  Object.assign(report, await page.evaluate((data) => window.openRig(data), source))
  if (
    crop &&
    (crop[0] + crop[2] > report.modelSize.width + 0.1 ||
      crop[1] + crop[3] > report.modelSize.height + 0.1)
  )
    throw Error('Crop extends beyond the painted canvas.')
  fs.mkdirSync(filename('frames'), { recursive: true })
  for (const [id, values] of Object.entries(poses)) {
    const { png, ...dif } = await page.evaluate((values) => window.capturePose(values), values)
    const buf = Buffer.from(png, 'base64')
    fs.writeFileSync(frameFile(out, id), buf)
    pictures[id] = await loadImage(buf)
    const missing = Object.keys(values).filter((k) => !report.controls.includes('Param' + k))
    report.poses[id] = { values, missing, ...dif }
    if (
      !/^(still|spring|return|rest|view4$|travel4$|reach|everyday|beat|faceTest|probe|stream|speak5$|blink5$)/.test(
        id
      ) &&
      !missing.length &&
      dif.changed === 0
    )
      report.flags.push('No visible change at thumbnail size for ' + id)
  }
  report.sameRest = fs
    .readFileSync(frameFile(out, 'rest'))
    .equals(fs.readFileSync(frameFile(out, 'return')))
  if (!report.sameRest) report.flags.push('Neutral changed after resetting all controls.')
  const { frames, checks, floor } = await page.evaluate(
    (box) => window.captureMotion(box),
    finishConfig.soles
  )
  if (floor) report.floor = floor
  report.timeline = checks
  report.largestSteps = [...checks].sort((a, b) => b.meanMaxDelta - a.meanMaxDelta).slice(0, 5)
  const peakTimes = []
  for (const step of [...checks].sort((a, b) => b.meanMaxDelta - a.meanMaxDelta)) {
    if (peakTimes.every((t) => Math.abs(t - step.time) > 0.5)) peakTimes.push(step.time)
    if (peakTimes.length === 3) break
  }
  const near = await page.evaluate((times) => window.nearPeaks(times), peakTimes)
  for (const { time, png } of near)
    peaks.push({ label: time.toFixed(2) + ' s', image: await loadImage(Buffer.from(png, 'base64')) })
  if (!checks.some((c) => c.changed > 0)) report.flags.push('The entire scene looks still.')
  for (const { time, png } of frames)
    motion.push({ label: time.toFixed(1) + ' s', image: await loadImage(Buffer.from(png, 'base64')) })
} finally {
  await browser.close()
}

// All crops use the same painted coordinate system. The reference is only
// laid beside the result, and has no path to the renderer or drawing module.
function sheet(name, title, items, cols, w, h) {
  const rows = Math.ceil(items.length / cols)
  const page = createCanvas(w * cols + 24, rows * (h + 36) + 84),
    g = page.getContext('2d')
  g.fillStyle = '#f5f1ec'
  g.fillRect(0, 0, page.width, page.height)
  g.fillStyle = '#372631'
  g.font = 'bold 25px sans-serif'
  g.fillText(title, 18, 40)
  items.forEach(({ label, image, box }, i) => {
    const x = 12 + (i % cols) * w,
      y = 65 + Math.floor(i / cols) * (h + 36)
    const [sx, sy, sw, sh] = box || [0, 0, image.width, image.height],
      k = Math.min((w - 4) / sw, (h - 4) / sh)
    g.fillStyle = 'white'
    g.fillRect(x + 2, y, w - 4, h)
    g.drawImage(image, sx, sy, sw, sh, x + (w - sw * k) / 2, y + (h - sh * k) / 2, sw * k, sh * k)
    g.fillStyle = '#593449'
    g.font = '600 16px sans-serif'
    g.fillText(label, x + 10, y + h + 23, w - 20)
  })
  save(name, page)
}
function region(box, r = report) {
  if (!box) return undefined
  const sx = r.width / r.modelSize.width,
    sy = r.height / r.modelSize.height
  return [box[0] * sx, box[1] * sy, box[2] * sx, box[3] * sy]
}
const full = (key: string, label = key, box?: number[]) => ({
  label,
  image: pictures[key],
  box: region(box),
})
function bounds(names, pad = 0.18) {
  const bb = (info?.layers || []).filter((l) => names.includes(l.role)).map((l) => l.bbox)
  if (!bb.length) return undefined
  const min = (k) => Math.min(...bb.map((b) => b[k]))
  const W = report.modelSize.width,
    H = report.modelSize.height
  const x = min('x'),
    y = min('y'),
    r = Math.max(...bb.map((b) => b.x + b.w)),
    b = Math.max(...bb.map((b) => b.y + b.h))
  const grow = Math.max(r - x, b - y) * pad
  const L = Math.max(0, x - grow),
    T = Math.max(0, y - grow)
  return [L, T, Math.min(W, r + grow) - L, Math.min(H, b + grow) - T]
}
const mouth = bounds(['mouth', 'mouth_inner', 'mouth_open', 'lip_upper', 'lip_lower'], 0.33)
const eyeL = bounds(['eye_L', 'lash_L'], 0.16),
  eyeR = bounds(['eye_R', 'lash_R'], 0.16)
const head = bounds(['face'], 0.16)
const nodBox = bounds(['face', 'hair_front'], 0.24)
const first = []
if (reference) first.push({ label: 'Input image', image: reference })
async function prior(id, box, label) {
  if (box && box !== previous.crop) {
    const rx = previous.modelSize.width / report.modelSize.width,
      ry = previous.modelSize.height / report.modelSize.height
    box = [box[0] * rx, box[1] * ry, box[2] * rx, box[3] * ry]
  }
  const pic = await loadImage(fs.readFileSync(frameFile(opts.previous, id)))
  return { image: pic, label, box: region(box, previous) }
}
if (previous) first.push(await prior('rest', previous.crop, 'Earlier take'))
if (painting) first.push({ label: 'Layered painting', image: painting, box: crop })
first.push(full('rest', 'Export at rest', crop))
sheet('00-likeness', 'At rest', first, first.length, first.length > 2 ? 530 : 680, 775)
const inkBoxes = [
  ['L', eyeL],
  ['R', eyeR],
  ['Face', head],
].filter(([, box]) => box)
if (!inkBoxes.length) inkBoxes.push(['Drawing', crop])
report.ink = checkInk(
  parsed,
  painting,
  pictures.rest,
  inkBoxes.map(([label, box]) => [label, region(box)]),
  sheet
)
if (previous?.ink) {
  report.ink.sameRig = previous.ink.performance
    ? previous.ink.performance === report.ink.performance
    : previous.ink.rig === report.ink.rig || null
  if (report.ink.sameRig === null)
    report.flags.push(
      'Earlier report uses a name-sensitive comparison. Review the earlier model again to compare motion.'
    )
}
sheet(
  '01-poses',
  'Rig check',
  Object.keys(poses)
    .slice(0, 12)
    .map((id) => full(id)),
  4,
  345,
  402
)
const details = []
for (const [part, box, prefix] of [
  ['Open', mouth, 'speak'],
  ['R closed', eyeR, 'blink'],
  ['L closed', eyeL, 'blink'],
] as const) {
  for (const i of [0, 5, 25, 50, 75, 100])
    details.push(full(i ? prefix + i : 'rest', part + ' ' + i + '%', box))
}
sheet('02-details', 'Intermediate poses', details, 6, 256, 210)
const lids = ['rest', 'blink75', 'blink90', 'blink97', 'blink100', 'smileClosed']
sheet(
  '02-lids',
  'Inspect highlights and the meeting edge of each lid',
  [eyeL, eyeR].flatMap((box, i) =>
    lids.map((id) => full(id, (i ? 'R' : 'L') + ' / ' + id, box || head || crop))
  ),
  6,
  250,
  182
)
sheet(
  '03-nod',
  'Pitch alone · follow the crown, ears, jaw and collar',
  ['down', 'pitchLow', 'rest', 'pitchHigh', 'up'].map((id) =>
    full(id, id === 'rest' ? 'Rest' : poses[id].AngleY + '°', nodBox || crop)
  ),
  5,
  315,
  370
)
sheet(
  '03-isolation',
  'Change one group at a time',
  ['rest', 'hairLeft', 'hairRight', 'hairRoll', 'rest', 'hairBack', 'lean', 'breath'].map((id) =>
    full(id)
  ),
  4,
  365,
  469
)
sheet('04-motion', 'Rehearsal samples', motion, 5, 288, 342)
if (previous) {
  if (
    previous.modelSize.width !== report.modelSize.width ||
    previous.modelSize.height !== report.modelSize.height
  )
    report.flags.push('Canvas dimensions changed. Confirm the detail crops still match.')
  const pairs = []
  for (const [id, box] of [
    ['rest', head],
    ['left', head],
    ['right', head],
    ['blink75', eyeR],
    ['speak25', mouth],
    ['speak50', mouth],
    ['hairRoll'],
    ['cornerA'],
    ['reply'],
  ] as const) {
    pairs.push(await prior(id, box, 'Earlier / ' + id), full(id, 'New / ' + id, box))
  }
  sheet('05-changes', 'Same parameters in both exports', pairs, 6, 248, 240)
  report.previous = previous.sha256
  const overlap = Object.keys(report.poses).filter(
    (id) => Object.hasOwn(previous.poses, id) && fs.existsSync(frameFile(opts.previous, id))
  )
  const differences = overlap.filter(
    (id) => !fs.readFileSync(frameFile(opts.previous, id)).equals(fs.readFileSync(frameFile(out, id)))
  )
  report.revision = { compared: overlap.length, changedFrames: differences }
  if (!differences.length)
    report.flags.push(
      overlap.length
        ? 'All matched pose frames are identical. Recheck the rejected motion at its original timestamps before approval.'
        : 'No matched frames available for revision review.'
    )
  for (const [id, p] of Object.entries(previous.poses)) {
    if (p.changed > 4 && report.poses[id]?.changed === 0)
      report.flags.push('Previously visible movement disappeared in ' + id)
  }
}
// Mark every region affected by a single control against a pale rest pose.
// A dependency map highlights a symptom. The agent determines if it is wanted.
function changeMap(id) {
  const W = report.width,
    H = report.height
  const c = createCanvas(W, H),
    g = c.getContext('2d')
  const read = (im) => {
    g.fillStyle = 'white'
    g.fillRect(0, 0, W, H)
    g.drawImage(im, 0, 0)
    return g.getImageData(0, 0, W, H)
  }
  const rest = read(pictures.rest),
    a = rest.data,
    b = read(pictures[id]).data
  for (let i = 0; i < a.length; i += 4) {
    if (
      Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 14
    ) {
      a[i] = 183
      a[i + 1] = 23
      a[i + 2] = 76
    } else {
      const v = 156 + Math.round((a[i] + a[i + 1] + a[i + 2]) * 0.1294)
      a[i] = a[i + 1] = a[i + 2] = v
    }
  }
  g.putImageData(rest, 0, 0)
  return { image: c, label: id }
}
const tested = [
  'hairRight',
  'hairRoll',
  'hairBack',
  'lean',
  'breath',
  'glance',
  'speak50',
  'blink50',
].filter((id) => !report.poses[id].missing.length)
if (tested.length) sheet('06-links', 'Red shows change from rest', tested.map(changeMap), 4, 325, 378)
sheet('07-peaks', 'Three fast moments, 50 ms apart within each row', peaks, 5, 265, 317)
const drill = ['still', 'spring'].flatMap((prefix) =>
  dynamics.frames.map(({ t }, i) =>
    full(prefix + i, (prefix === 'still' ? 'Off' : 'On') + ' · ' + t.toFixed(2) + ' s')
  )
)
sheet('08-physics', 'Turn, reverse and settle · same primary inputs', drill, 6, 244, 365)
if (poses.weightLeft) {
  const ids = ['weightLeft', 'rest', 'weightRight']
  const shoes = bounds(['shoe_L', 'shoe_R'], 0)
  const mid = bounds(['body'], 0.04)
  const standing = [undefined, mid, shoes]
    .filter((b, i) => i === 0 || b)
    .flatMap((box) => ids.map((id) => full(id, id, box)))
  sheet('09-stance', 'Weight shift · follow the waist and floor', standing, 3, 392, 392)
  if (shoes) {
    const [x, y, w, h] = region(shoes).map(Math.round)
    function sole(id) {
      const cv = createCanvas(w, h),
        g = cv.getContext('2d')
      g.drawImage(pictures[id], -x, -y)
      return cv.toBuffer('image/png')
    }
    const neutral = sole('rest')
    report.shoesFixed = ids.every((id) => sole(id).equals(neutral))
    if (!report.shoesFixed)
      report.flags.push('Pixels changed inside the shoe region during stance. Check foot contact.')
  }
}
finishSheets({ report, sheet, full, head, painting, reference, crop })
prepareReader(out, parsed, report)
await playback(out, source, finishConfig)
fs.writeFileSync(filename('report.json'), JSON.stringify(report, null, 2))
console.log(
  out,
  report.parts +
    ' parts, ' +
    report.controls.length +
    ' controls, ' +
    Object.keys(poses).length +
    ' test frames, ' +
    (report.timeline.length + 1) +
    ' scene frames.'
)
console.log(
  report.flags.length ? report.flags : 'No automatic warnings. Visual review is still required.'
)
console.log('Open the numbered sheets, inspect full-size frames, and record findings before revising.')
