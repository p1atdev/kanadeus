declare const reviewData: {
  source: string
  config: {
    scene?: { intent?: string }
    links?: [string, string, number[][]][]
    viewHeight: number
    head?: number[]
    followThrough?: number[]
    cloth?: number[]
    contact?: number[]
    soles?: number[]
  }
}
// The offline player embeds this data alongside the script.
// Review-only player. The review embeds one saved model, never the reference or source stack.
import { IkiPlayer } from '@ikijs/engine'
import { loadIkiModel } from '@ikijs/format'
import { poseAt, duration } from './acting.js'
import { rehearse, exercise, reversal, extraScenes, probes } from './dynamics.js'
import { poseLinks } from './links.js'
type Controls = Record<'clip' | 'view', HTMLElementTagNameMap['select']> &
  Record<'reveal' | 'paper' | 'play' | 'restart', HTMLElementTagNameMap['button']> &
  Record<'scrub', HTMLElementTagNameMap['input']> &
  Record<'time', HTMLElementTagNameMap['output']>
function $<Id extends string>(id: Id): Id extends keyof Controls ? Controls[Id] : HTMLElement
function $(id: string) {
  return document.getElementById(id)
}
async function open({ source, config }) {
  const rig = loadIkiModel(source)
  if (!rig.textures.length || rig.textures.some((t) => !/^data:image\/png;base64,/i.test(t.source)))
    throw Error('Use embedded textures.')
  const { width: w, height: h } = rig.canvas,
    scale = Math.min(1, 2160 / Math.max(w, h))
  const surface = Object.assign(document.createElement('canvas'), {
    width: Math.round(w * scale),
    height: Math.round(h * scale),
  })
  // Iki sizes the drawing buffer from layout. Give it a real, nonzero CSS box
  // and limit its backing area even on a high density screen.
  const density = window.devicePixelRatio || 1
  Object.assign(surface.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    width: Math.max(1, Math.round(surface.width / density)) + 'px',
    height: Math.max(1, Math.round(surface.height / density)) + 'px',
  })
  surface.setAttribute('aria-hidden', 'true')
  document.body.append(surface)
  const player = new IkiPlayer(surface)
  const result = await player.load(rig)
  if (result.failedTextures.length || result.superseded) throw Error('Texture load failed.')
  const apply = poseLinks(rig, config.links)
  const client = rehearse(rig, poseAt, duration)
  const clips = []
  function add(label, pose, length, description, number?: number) {
    $('clip').add(new Option(number ? 'Scene ' + number : label, String(clips.length)))
    clips.push({ label, pose, length, description, number, revealed: false })
  }
  if (client.client)
    add(
      'Client scene',
      client,
      duration,
      config.scene?.intent || 'Check the performance against the brief and watch the loop boundary.',
      1
    )
  add(
    'Standard exercise',
    exercise(rig, poseAt, apply, duration),
    duration,
    (client.client ? '' : 'No client scene supplied. ') +
      'This comparison exercise includes a laugh and a wink. Check the turn, lids and weight transfer.'
  )
  add(
    'Reverse and settle',
    exercise(rig, reversal, apply, 6),
    6,
    'Follow the first stop at 0.80 s, the reversal at 2.20 s and the return at 3.70 s. Watch until rest.'
  )
  extraScenes(rig).forEach((key, i) =>
    add(
      key.slice(6).replaceAll('_', ' '),
      rehearse(rig, poseAt, duration, key),
      duration,
      rig.motions[key][0].description,
      i + (client.client ? 2 : 1)
    )
  )
  add(
    'Nod only',
    exercise(rig, probes.Nod, (x) => x, 6),
    6,
    'Watch the fringe and the chin shadow as pitch changes. The body controls stay at rest.'
  )
  add(
    'Weight shift only',
    exercise(rig, probes.Shift, (x) => x, 6),
    6,
    'Keep the head controls still. Follow the waist, hem and feet at the first stop, reversal and release.'
  )
  const views = []
  for (const [label, box] of [
    ['Full figure', [0, 0, w, h]],
    ['Head', config.head],
    ['Attachment', config.followThrough],
    ['Cloth', config.cloth],
    ['Contact', config.contact],
    ['Soles', config.soles],
  ]) {
    if (!box) continue
    $('view').add(
      new Option(
        views.length ? label : 'Viewing size · ' + config.viewHeight + ' px',
        String(views.length)
      )
    )
    views.push(box)
  }
  $('view').add(new Option('Full figure', String(views.length)))
  views.push(views[0])
  const panels = [...document.querySelectorAll<HTMLCanvasElement>('figure canvas')].map((c) =>
    c.getContext('2d')
  )
  const active = panels[1].canvas
  function measure() {
    const r = active.getBoundingClientRect(),
      s = Math.min(r.width / active.width, r.height / active.height)
    const height = Math.round(active.height * s)
    $('size').textContent =
      Math.round(active.width * s) +
      ' × ' +
      height +
      ' px' +
      ($('view').selectedIndex === 0 && height < config.viewHeight ? ' · scaled down' : '')
  }
  new ResizeObserver(measure).observe(active)
  let clip,
    box,
    running = false,
    elapsed = 0,
    start = 0
  function paint(t, simulate, g) {
    const pose = clip.pose(t, simulate)
    for (const p of rig.parameters) player.setParameter(p.id, pose[p.id.slice(5)] ?? p.default)
    player.renderFrame()
    g.clearRect(0, 0, g.canvas.width, g.canvas.height)
    g.drawImage(
      surface,
      ...box.map((v, i) => v * (i % 2 ? surface.height / h : surface.width / w)),
      0,
      0,
      g.canvas.width,
      g.canvas.height
    )
  }
  function draw() {
    const end = elapsed >= clip.length * 2
    const t = end ? clip.length : elapsed % clip.length
    $('scrub').value = String(t)
    $('time').textContent = t.toFixed(2) + ' s'
    $('progress').textContent =
      '1× · ' + (end ? 'Finished' : elapsed < clip.length ? 'Loop 1 of 2' : 'Loop 2 of 2')
    panels.forEach((g, i) => {
      if (i || !document.body.classList.contains('blind')) paint(t, i === 1, g)
    })
  }
  function frame() {
    box = views[$('view').selectedIndex]
    for (const g of panels) {
      g.canvas.width = Math.max(1, Math.round(box[2] * scale))
      g.canvas.height = Math.max(1, Math.round(box[3] * scale))
      g.canvas.style.maxHeight = $('view').selectedIndex === 0 ? config.viewHeight + 'px' : ''
      g.canvas.style.maxWidth =
        $('view').selectedIndex === 0 ? Math.ceil((config.viewHeight * w) / h) + 'px' : ''
    }
    measure()
    draw()
  }
  function pause() {
    running = false
    $('play').textContent = elapsed === 0 || elapsed >= clip.length * 2 ? 'Play twice' : 'Resume'
  }
  function direction() {
    const blind = !!clip.number && !clip.revealed
    document.body.classList.toggle('blind', blind)
    panels[0].canvas.closest('figure').hidden = blind
    $('reveal').hidden = !clip.number
    $('reveal').textContent = blind ? 'Reveal direction' : 'Hide direction'
    $('clip').selectedOptions[0].textContent = blind ? 'Scene ' + clip.number : clip.label
    $('direction').textContent = blind
      ? 'Watch at normal speed. What changed her mind, and when? Write your reading before the reveal.'
      : clip.description
    $('note').textContent = blind
      ? (client.outputs ? 'Physics on' : 'No simulated outputs') +
        ' · Reveal the direction for a side-by-side comparison.'
      : client.outputs
        ? 'Both views share the same primary motion. Watch where each attachment stops and when its free end catches up.'
        : 'This rig has no simulated outputs. Both panels should match.'
  }
  $('reveal').onclick = () => {
    clip.revealed = !clip.revealed
    direction()
    draw()
  }
  function reset() {
    elapsed = 0
    clip = clips[$('clip').selectedIndex]
    direction()
    $('scrub').max = clip.length
    pause()
    frame()
  }
  function tick(now) {
    if (running) {
      elapsed = Math.min(clip.length * 2, Math.max(0, (now - start) / 1000))
      draw()
      if (elapsed >= clip.length * 2) pause()
    }
    requestAnimationFrame(tick)
  }
  $('play').onclick = () => {
    if (running) return pause()
    if (elapsed >= clip.length * 2) elapsed = 0
    start = performance.now() - elapsed * 1000
    running = true
    $('play').textContent = 'Pause'
  }
  $('scrub').oninput = () => {
    const t = Number($('scrub').value)
    elapsed = t === clip.length ? clip.length * 2 : t
    pause()
    draw()
  }
  $('view').onchange = frame
  $('clip').onchange = $('restart').onclick = reset
  $('paper').onclick = () => {
    $('paper').textContent = document.body.classList.toggle('dark')
      ? 'Light background'
      : 'Dark background'
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause()
  })
  reset()
  $('play').disabled = false
  requestAnimationFrame(tick)
}
open(reviewData).catch((err) => {
  $('direction').textContent = err.message
})
