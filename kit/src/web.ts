import type { Link } from './links.js'
declare const initial: { title: string; data: string; links: Link[] }
// The offline player embeds this data alongside the script.
import { poseLinks } from './links.js'
let linked = (x) => x
import { rehearse } from './dynamics.js'
import { IkiMotion, IkiPlayer } from '@ikijs/engine'
import { loadIkiModel } from '@ikijs/format'
import { layerReader, pngSize } from './rig.js'
import { poseAt, duration } from './acting.js'

type Controls = Record<
  'open' | 'rig' | 'save' | 'setBtn' | 'act' | 'freeze' | 'still' | 'strip' | 'home',
  HTMLElementTagNameMap['button']
> &
  Record<'view', HTMLElementTagNameMap['canvas']> &
  Record<'emotion' | 'motion', HTMLElementTagNameMap['select']> &
  Record<'details' | 'guide', HTMLElementTagNameMap['details']> &
  Record<'model' | 'parts', HTMLElementTagNameMap['input']>
function $<Id extends string>(id: Id): Id extends keyof Controls ? Controls[Id] : HTMLElement
function $(id: string) {
  return document.getElementById(id)
}
const view = $('view'),
  status = (msg, bad = false) => {
    $('status').textContent = msg
    $('status').classList.toggle('error', bad)
  }
let scenePose,
  player,
  model,
  motion,
  parameters,
  data,
  title,
  mode = 'idle',
  paused = false,
  busy = false,
  clock = 0,
  last = 0,
  scene = 0
const sliders = []
function busyState(value) {
  busy = value
  for (const el of document.querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLSelectElement>(
    'button:not(#setBtn),select,input[type=range]'
  ))
    el.disabled = value || !model
}
const defaults = () => {
  for (const q of model.parameters) player.setParameter(q.id, q.default)
}
function set(values) {
  for (const [id, v] of Object.entries(values))
    if (parameters.has('Param' + id)) player.setParameter('Param' + id, v)
}
function sync() {
  for (const { ids, input, out } of sliders) {
    const v = player.getParameter(ids[0])
    input.value = v
    out.value = (Math.abs(v) < Number(input.step) / 2 ? 0 : v).toFixed(input.step === '1' ? 0 : 2)
  }
}
function draw() {
  player.renderFrame()
  sync()
}
function transition(next) {
  mode = next
  paused = false
  $('act').textContent = next === 'scene' ? '↻　Replay scene' : '▶　Play scene'
  $('freeze').textContent = 'Pause'
  $('explain').textContent =
    next === 'idle'
      ? 'Move your pointer over the stage to guide the gaze.'
      : next === 'scene'
        ? scenePose.client
          ? 'Client scene · 10 seconds'
          : 'Standard exercise · no client scene'
        : 'Adjust the controls together. Reset brings back idle motion.'
  $('motion').value = ''
  $('emotion').value = ''
}
let settling
function idle() {
  settling = undefined
  defaults()
  transition('idle')
  motion = new IkiMotion(
    model,
    (id) => player.getParameter(id),
    (id, v) => player.setParameter(id, v)
  )
  status('Idle · running locally')
}
function inspect(values) {
  if (mode !== 'pose') {
    defaults()
    transition('pose')
  }
  set(linked(values))
  paused = true
  $('freeze').textContent = 'Resume'
  status('Manual pose · held')
  draw()
}
function seek(t) {
  if (mode !== 'scene') {
    defaults()
    transition('scene')
  }
  scene = Math.min(duration, Math.max(0, t))
  set(scenePose(scene))
  draw()
  status('Scene · ' + scene.toFixed(1) + ' / ' + duration + ' s')
}
function tick(now) {
  const dt = last ? Math.min(80, now - last) : 0
  last = now
  if (model && !busy && !paused) {
    clock += dt
    if (mode === 'scene') {
      if (scene >= duration) {
        const pose = scenePose(duration)
        idle()
        settling = { pose, at: clock }
      } else seek(scene + dt / 1000)
    } else if (mode === 'idle') {
      motion.update(clock)
      if (settling) {
        const u = Math.min(1, (clock - settling.at) / 420),
          blend = u * u * (3 - 2 * u)
        for (const p of model.parameters) {
          const from = settling.pose[p.id.slice(5)] ?? p.default
          const to = player.getParameter(p.id)
          player.setParameter(p.id, p.id.startsWith('ParamSwap_') ? to : from + (to - from) * blend)
        }
        if (u === 1) settling = undefined
      }
      draw()
    }
  }
  requestAnimationFrame(tick)
}
function controls() {
  const options = (id, label, items) =>
    $(id).replaceChildren(
      new Option(label, ''),
      ...items.map((s) => new Option(s[0].toUpperCase() + s.slice(1), s))
    )
  const expressions = (model.expressions || []).map((e) => e.id)
  options('emotion', 'Expression', expressions)
  options('motion', 'Gesture', Object.keys(model.motions || {}))
  $('summary').textContent =
    model.parts.length +
    ' parts  ·  ' +
    model.parameters.length +
    ' controls  ·  ' +
    expressions.length +
    ' expressions'
  $('sliders').replaceChildren()
  sliders.length = 0
  const extra = model.parameters
    .filter((p) => p.id.startsWith('ParamDetail_'))
    .map((p) => [p.name || p.id.slice(12), p.id.slice(5)])
  $('details').hidden = !extra.length
  $('detailControls').replaceChildren()
  for (const [label, ...keys] of [
    ['Turn', 'AngleX'],
    ['Nod', 'AngleY'],
    ['Tilt', 'AngleZ'],
    ['Eyes', 'EyeLOpen', 'EyeROpen'],
    ['Mouth', 'MouthOpenY'],
    ['Smile', 'MouthForm'],
    ['Stance', 'Stance'],
    ...extra,
  ]) {
    const ids = keys.map((k) => 'Param' + k).filter((k) => parameters.has(k))
    if (!ids.length) continue
    const { min, max } = parameters.get(ids[0])
    const row = document.createElement('label'),
      text = document.createElement('span'),
      input = document.createElement('input'),
      out = document.createElement('output')
    row.className = 'row'
    text.textContent = label
    Object.assign(input, { type: 'range', min, max, step: max > 1 ? 1 : 0.01 })
    input.setAttribute('aria-label', label)
    input.oninput = () => {
      const val = Number(input.value)
      if (mode !== 'pose') {
        const frozen = paused
        transition('pose')
        if (!frozen) defaults()
      }
      set(linked(Object.fromEntries(ids.map((id) => [id.slice(5), val]))))
      inspect({})
    }
    row.append(text, input, out)
    $(ids[0].startsWith('ParamDetail_') ? 'detailControls' : 'sliders').append(row)
    sliders.push({ ids, input, out })
  }
}
async function display(source, name) {
  const next = loadIkiModel(source)
  if (!next.textures.length || next.textures.some((t) => !/^data:image\/png;base64,/i.test(t.source)))
    throw Error('Use a self-contained .iki with embedded PNG textures.')
  const act = rehearse(next, poseAt, duration)
  const result = await player.load(next)
  if (result.failedTextures.length || result.superseded) {
    if (model) await player.load(model)
    throw Error('Could not load the artwork.')
  }
  linked = poseLinks(next, source === initial.data ? initial.links : [])
  scenePose = act
  model = next
  data = source
  title = name || 'Character'
  parameters = new Map(model.parameters.map((p) => [p.id, p]))
  $('name').textContent = title
  controls()
  idle()
  draw()
}
async function safely(job) {
  if (busy) return
  busyState(true)
  try {
    await job()
  } catch (e) {
    status(e.message || String(e), true)
    if (!model) $('name').textContent = 'Cannot start'
  } finally {
    busyState(false)
    $('open').disabled = $('rig').disabled = !player
  }
}
function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
async function rig(files) {
  const reader = layerReader(
    files.map((file) => file.name),
    canvas
  )
  let surface
  for (const file of files) {
    const [w, h] = pngSize(new DataView(await file.slice(0, 24).arrayBuffer()), files.length)
    surface ??= canvas(w, h)
    if (w !== surface.width || h !== surface.height)
      throw Error('Use the same canvas dimensions for ' + file.name)
    const img = new Image(),
      url = URL.createObjectURL(file)
    try {
      img.src = url
      await img.decode()
      const g = surface.getContext('2d', { willReadFrequently: true })
      g.clearRect(0, 0, w, h)
      g.drawImage(img, 0, 0)
      reader.add(file.name, surface)
    } finally {
      URL.revokeObjectURL(url)
    }
  }
  const result = reader.finish()
  await display(result.data, 'Character')
  status(result.report.layers.length + ' layers rigged · ready to save')
}
function reviewStrip() {
  const saved = model.parameters.map(({ id }) => [id, player.getParameter(id)])
  const tests = [
    ['Turn −20', { AngleX: -20 }],
    ['Rest', {}],
    ['Turn +20', { AngleX: 20 }],
    ['Half blink', { EyeLOpen: 0.5, EyeROpen: 0.5, MouthOpenY: 0.4 }],
    [
      'Laugh',
      { EyeLOpen: 0, EyeROpen: 0, EyeLSmile: 1, EyeRSmile: 1, MouthForm: 0.76, MouthOpenY: 0.84 },
    ],
  ]
  const width = 400,
    height = 480,
    output = canvas(width * tests.length, height + 54),
    g = output.getContext('2d')
  g.font = '600 21px system-ui, sans-serif'
  g.textAlign = 'center'
  try {
    tests.forEach(([label, values], i) => {
      defaults()
      set(values)
      player.renderFrame()
      const size = model.canvas
      const fit = Math.min(view.width / size.width, view.height / size.height)
      const sw = size.width * fit,
        sh = size.height * fit
      const scale = Math.min(width / sw, height / sh)
      const w = sw * scale,
        h = sh * scale
      g.fillStyle = i % 2 ? '#f7ead9' : '#dcefe6'
      g.fillRect(i * width, 0, width, height + 54)
      g.drawImage(
        view,
        (view.width - sw) / 2,
        (view.height - sh) / 2,
        sw,
        sh,
        i * width + (width - w) / 2,
        (height - h) / 2,
        w,
        h
      )
      g.fillStyle = '#193e40'
      g.fillRect(i * width, height, width, 54)
      g.fillStyle = '#fffaf3'
      g.fillText(String(label), i * width + width / 2, height + 34)
    })
  } finally {
    for (const [id, value] of saved) player.setParameter(id, value)
    draw()
  }
  send(output.toDataURL('image/png'), title + '-review.png')
}
$('strip').onclick = reviewStrip
function send(url, fileName) {
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 20000)
}
for (const [button, input] of [
  ['open', 'model'],
  ['rig', 'parts'],
] as const) {
  $(button).onclick = () => $(input).click()
  $(input).onchange = () => {
    const files = Array.from($(input).files)
    $(input).value = ''
    if (!files.length) return
    safely(async () => {
      if (input === 'parts') {
        status('Measuring and rigging…')
        await rig(files)
      } else {
        status('Loading model…')
        await display(await files[0].text(), files[0].name.replace(/\.iki$/i, ''))
      }
    })
  }
}
$('save').onclick = () =>
  send(URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })), title + '.iki')
$('still').onclick = () => {
  player.renderFrame()
  send(view.toDataURL('image/png'), title + '-pose.png')
}
$('act').onclick = () => {
  transition('scene')
  defaults()
  seek(0)
}
$('freeze').onclick = () => {
  if (mode === 'pose') {
    idle()
    return
  }
  paused = !paused
  $('freeze').textContent = paused ? 'Resume' : 'Pause'
  status(paused ? 'Paused · pose held' : mode === 'scene' ? 'Rehearsing' : 'Idle · running locally')
}
$('emotion').onchange = (e) => {
  const id = (e.target as HTMLSelectElement).value
  if (mode !== 'idle' || paused) idle()
  $('emotion').value = id
  settling = undefined
  if (id) motion.playExpression(id)
  else motion.stopExpression()
  status(id ? 'Expression · ' + id : 'Idle · running locally')
}
$('motion').onchange = (e) => {
  const id = (e.target as HTMLSelectElement).value
  if (!id) return
  if (mode !== 'idle' || paused) idle()
  settling = undefined
  motion.playMotion(id, 0)
  $('motion').value = ''
  status('Gesture · ' + id)
}
$('home').onclick = idle
$('setBtn').onclick = () => {
  const stage = $('stage')
  stage.className = stage.className === 'dark' ? 'plain' : stage.className === 'plain' ? '' : 'dark'
}
view.onpointermove = (e) => {
  if (mode !== 'idle' || paused || !motion) return
  const r = view.getBoundingClientRect()
  motion.setGazeTarget(
    ((e.clientX - r.left) / r.width) * 2 - 1,
    1 - ((e.clientY - r.top) / r.height) * 2
  )
}
view.onpointerleave = () => motion?.clearGazeTarget()
// A wrap in the status, model title or controls can resize the canvas too.
new ResizeObserver(() => {
  if (player && model && !busy && paused) draw()
}).observe(view)
safely(async () => {
  player = new IkiPlayer(view)
  await display(initial.data, initial.title)
  requestAnimationFrame(tick)
})
