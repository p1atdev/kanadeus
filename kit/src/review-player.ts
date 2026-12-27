import type { Pose, Rectangle } from './types.js'
export interface Difference {
  changed: number
  meanMaxDelta: number
}
interface Shot {
  time: number
  png: string
}
export interface Capture {
  checks: (Difference & { time: number })[]
  frames: Shot[]
  floor: { box: Rectangle; compared: number; changed: number[]; empty: boolean } | null
}
declare global {
  interface Window {
    openRig: typeof openRig
    capturePose(values: Pose): Difference & { png: string }
    captureMotion(soles?: Rectangle): Capture
    nearPeaks(times: number[]): Shot[]
  }
}
import { rehearse } from './dynamics.js'
// This runs in a fresh tab without the product UI or a reference picture.
import { IkiPlayer } from '@ikijs/engine'
import { loadIkiModel } from '@ikijs/format'
import { poseAt, duration } from './acting.js'

const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
async function openRig(source: string) {
  const rig = loadIkiModel(source)
  if (!rig.textures.length || rig.textures.some((t) => !/^data:image\/png;base64,/i.test(t.source)))
    throw Error('Review requires embedded PNG artwork.')
  const scenePose = rehearse(rig, poseAt, duration)
  const { width, height } = rig.canvas
  const scale = Math.min(
    1,
    Math.min(2400 / Math.max(width, height), Math.sqrt(3100000 / (width * height)))
  )
  const v = canvas(Math.round(width * scale), Math.round(height * scale))
  document.body.append(v)
  const player = new IkiPlayer(v)
  const load = await player.load(rig)
  if (load.superseded || load.failedTextures.length)
    throw Error('The model did not load all its textures.')
  const ids = new Set(rig.parameters.map((p) => p.id))
  const render = (values: Pose) => {
    for (const p of rig.parameters) player.setParameter(p.id, p.default)
    for (const [id, x] of Object.entries(values))
      if (ids.has('Param' + id)) player.setParameter('Param' + id, x)
    player.renderFrame()
  }
  const small = canvas(Math.max(16, Math.round((v.width * 180) / v.height)), 180)
  const g = small.getContext('2d', { willReadFrequently: true })
  function pixels() {
    g.fillStyle = '#fff'
    g.fillRect(0, 0, small.width, small.height)
    g.drawImage(v, 0, 0, small.width, small.height)
    return g.getImageData(0, 0, small.width, small.height).data
  }
  function change(a, b) {
    let changed = 0,
      total = 0
    for (let i = 0; i < a.length; i += 4) {
      const delta = Math.max(
        Math.abs(a[i] - b[i]),
        Math.abs(a[i + 1] - b[i + 1]),
        Math.abs(a[i + 2] - b[i + 2])
      )
      total += delta
      if (delta >= 10) changed++
    }
    return { changed, meanMaxDelta: +((4 * total) / a.length).toFixed(4) }
  }
  render({})
  const rest = pixels()
  if (!rest.some((x, i) => i % 4 !== 3 && x < 245)) throw Error('The rig produced a blank image.')
  window.capturePose = (values) => {
    render(values)
    return { png: v.toDataURL('image/png').split(',')[1], ...change(rest, pixels()) }
  }
  // Every trial sees exactly the same ten seconds. Keep every consecutive
  // measurement and twenty full-motion samples, including short blinks.
  window.captureMotion = (soles) => {
    const floor = soles && { box: soles, compared: 0, changed: [], empty: false }
    function solePixels() {
      const [x, y, w, h] = soles.map((v) => Math.round(v * scale))
      const image = canvas(Math.max(1, w), Math.max(1, h))
      const g = image.getContext('2d')
      g.drawImage(v, -x, -y)
      if (!floor.compared)
        floor.empty = !g
          .getImageData(0, 0, image.width, image.height)
          .data.some((n, i) => i % 4 === 3 && n > 0)
      return image.toDataURL('image/png')
    }
    render({})
    const planted = soles && solePixels()
    const frames = [],
      checks = []
    const shots = new Set([0, 6, 11, 16, 20, 21, 25, 28, 32, 38, 45, 50, 56, 64, 68, 74, 79, 83, 91, 98])
    let last
    for (let i = 0; i <= 100; i++) {
      const t = (i * duration) / 100
      render(scenePose(t))
      if (floor) {
        floor.compared++
        if (solePixels() !== planted) floor.changed.push(t)
      }
      const current = pixels()
      if (last) checks.push({ time: t, ...change(last, current) })
      if (shots.has(i)) {
        const thumb = canvas(Math.round((485 * v.width) / v.height), 485)
        const c = thumb.getContext('2d')
        c.fillStyle = 'white'
        c.fillRect(0, 0, thumb.width, thumb.height)
        c.drawImage(v, 0, 0, thumb.width, thumb.height)
        frames.push({ time: t, png: thumb.toDataURL('image/png').split(',')[1] })
      }
      last = current
    }
    return { checks, frames, floor }
  }
  window.nearPeaks = (times) =>
    times.flatMap((t) =>
      [-0.15, -0.1, -0.05, 0, 0.05].map((offset) => {
        const time = Math.max(0, Math.min(duration, t + offset))
        render(scenePose(time))
        const thumb = canvas(Math.round((490 * v.width) / v.height), 490)
        const c = thumb.getContext('2d')
        c.fillStyle = 'white'
        c.fillRect(0, 0, thumb.width, thumb.height)
        c.drawImage(v, 0, 0, thumb.width, thumb.height)
        return { time, png: thumb.toDataURL('image/png').split(',')[1] }
      })
    )
  return {
    width: v.width,
    height: v.height,
    modelSize: rig.canvas,
    parts: rig.parts.length,
    controls: [...ids],
  }
}

window.openRig = openRig
