import type { IkiModel } from '@ikijs/format'
import type { Pose } from '../src/types.js'
interface PerformanceReport {
  client: boolean
  intent: string | null
  frames: number
  loop?: { key: string; start: number; end: number; delta: number; simulated: boolean }[]
  closures?: { paired: number[]; single: number[] }
  contact?: {
    interval: number[]
    seconds: number
    range: Record<string, number[] | null>
    gaze?: { target: number[]; tolerance: number; error: number }
  }
}
// Pick an actual paired closure with the most head travel. Keep native samples,
// including abrupt closes. A synthetic half lid would hide a one-frame pop.
export function blinkWindow(model: IkiModel, frames: Pose[]) {
  const params = new Map(model.parameters.map((p) => [p.id.slice(5), p]))
  const eyes = ['EyeLOpen', 'EyeROpen']
  if (!eyes.every((k) => params.get(k)?.max > params.get(k)?.min))
    return { reason: 'Missing paired lid controls' }
  const value = (i, k) => frames[i][k] ?? params.get(k)?.default ?? 0
  const lids = frames.map((_, i) =>
    eyes.map((k) => {
      const p = params.get(k)
      return (value(i, k) - p.min) / (p.max - p.min)
    })
  )
  const closed = (i) => Math.max(...lids[i]) < 0.15
  const open = (i) => Math.min(...lids[i]) >= 0.7
  let best,
    sawClosure = false
  for (let i = 0; i < frames.length; i++) {
    if (!closed(i)) continue
    sawClosure = true
    const start = i
    let trough = i
    while (i + 1 < frames.length && closed(i + 1)) {
      i++
      if (Math.max(...lids[i]) < Math.max(...lids[trough])) trough = i
    }
    let a = start,
      b = i
    while (a > 0 && start - a < 18 && !open(a)) a--
    while (b + 1 < frames.length && b - i < 18 && !open(b)) b++
    if (!open(a) || !open(b)) continue
    const span = ['AngleX', 'AngleY', 'AngleZ'].map((k) => {
      const v = frames.slice(a, b + 1).map((_, j) => value(a + j, k))
      return Math.max(...v) - Math.min(...v)
    })
    const travel = Math.hypot(...span)
    if (best && best.travel >= travel) continue
    const halfway = (lo, hi) => {
      let pick = lo,
        error = Infinity
      for (let j = lo; j <= hi; j++) {
        const d = Math.abs((lids[j][0] + lids[j][1]) / 2 - 0.5)
        if (d < error) {
          pick = j
          error = d
        }
      }
      return pick
    }
    const samples = [...new Set([a, halfway(a, start), trough, halfway(i, b), b])]
    best = {
      travel,
      span,
      samples: samples.map((frame) => ({ frame, time: frame / 60, open: lids[frame] })),
    }
  }
  return (
    best ?? {
      reason: sawClosure
        ? 'No paired closure with open eyes on both sides within 0.3 s'
        : 'No paired closure',
    }
  )
}

// Pick native samples from the actual 60 Hz rehearsal. A held smile and its
// first opening sliver are different poses, as are two vowels in a short reply.
export function actingWindows(model: IkiModel, frames: Pose[]) {
  const params = new Map(model.parameters.map((p) => [p.id.slice(5), p]))
  const has = (k) => params.get(k)?.max > params.get(k)?.min
  function unit(i, k) {
    if (!has(k)) return null
    const p = params.get(k)
    return ((frames[i][k] ?? p.default) - p.min) / (p.max - p.min)
  }
  const jaw = frames.map((_, i) => unit(i, 'MouthOpenY'))
  const lids = frames.map((_, i) => ['EyeLOpen', 'EyeROpen'].map((k) => unit(i, k)))
  const sample = (frame) => ({
    frame,
    time: frame / 60,
    open: lids[frame],
    jaw: jaw[frame],
    form: frames[frame].MouthForm ?? params.get('MouthForm')?.default ?? null,
  })
  const rows: Record<string, ReturnType<typeof sample>[]> = {}
  if (has('MouthOpenY')) {
    // Coalesce plateaus, then prefer the closest distinct pair with a deep
    // valley. Avoid pairing the first word with an unrelated laugh seconds later.
    const peaks = []
    for (let i = 1; i < jaw.length - 1; i++) {
      if (jaw[i] < 0.08 || jaw[i] <= jaw[i - 1]) continue
      const start = i
      while (i + 1 < jaw.length && jaw[i + 1] === jaw[i]) i++
      if (jaw[i] > jaw[i + 1]) peaks.push(Math.floor((start + i) / 2))
    }
    let best = 0,
      ids = []
    for (const [j, b] of peaks.entries()) {
      const a = peaks[j - 1]
      if (!j || b - a > 54) continue
      const valley = jaw.indexOf(Math.min(...jaw.slice(a, b + 1)), a)
      const score = (Math.min(jaw[a], jaw[b]) - jaw[valley]) / (1 + (b - a) / 60)
      if (score > best) {
        best = score
        ids = [a, valley, b]
      }
    }
    if (!ids.length && peaks.length) ids = [peaks.reduce((a, b) => (jaw[a] >= jaw[b] ? a : b))]
    if (ids.length) {
      const start = ids[0],
        end = ids.at(-1)
      rows.speech = [Math.max(0, start - 6), ...ids, Math.min(frames.length - 1, end + 6)].map(sample)
    }
  }
  if (['EyeLOpen', 'EyeROpen', 'EyeLSmile', 'EyeRSmile'].every(has)) {
    const gap = (i) => Math.max(...lids[i])
    let best = 0
    for (let i = 0; i < frames.length - 1; i++) {
      if (gap(i) > 0.02 || gap(i + 1) <= 0.02) continue
      const smile = Math.min(unit(i, 'EyeLSmile'), unit(i, 'EyeRSmile'))
      if (smile <= best) continue
      const ids = [i, i + 1]
      for (const level of [0.1, 0.35, 0.7]) {
        const j = lids.findIndex((_, k) => k > i && k <= i + 24 && gap(k) >= level)
        if (j !== -1) ids.push(j)
      }
      best = smile
      rows.smile = [...new Set(ids)].map(sample)
    }
  }
  return rows
}

// Evaluate the *delivered* take at 60 Hz. These are observations, never an art verdict.
export function performanceReport(model: IkiModel, plan, frames: Pose[], physics, flags: string[]) {
  const client = physics.clip === 'Rehearsal'
  const { intent, pairedBlink, contact, gaze } = plan ?? {}
  if (
    gaze !== undefined &&
    (!contact ||
      !Array.isArray(gaze) ||
      gaze.length !== 3 ||
      !gaze.every(Number.isFinite) ||
      gaze[2] <= 0)
  )
    throw Error('Give a contact interval and gaze [x, y, tolerance] in rig control units.')
  if (
    plan !== undefined &&
    (!plan ||
      typeof intent !== 'string' ||
      !intent.trim() ||
      intent.length > 240 ||
      (pairedBlink !== undefined && typeof pairedBlink !== 'boolean') ||
      (contact !== undefined &&
        (!Array.isArray(contact) ||
          contact.length !== 2 ||
          !contact.every(Number.isFinite) ||
          contact[0] < 0 ||
          contact[0] >= contact[1] ||
          contact[1] > 10)))
  )
    throw Error(
      'Supply a scene intent, optional pairedBlink boolean and optional contact [start,end] in seconds.'
    )
  const report: PerformanceReport = { client, intent: intent ?? null, frames: frames.length }
  if (!client) flags.push('Only the standard exercise played. No ten-second client scene was supplied.')
  if (!plan) flags.push('No scene intent in finish.json. Compare the acting with the brief by hand.')
  const params = new Map(model.parameters.map((p) => [p.id.slice(5), p]))
  const sample = (v, k) => v[k] ?? params.get(k)?.default
  const read = (v, k) => {
    const p = params.get(k)
    if (!p || p.min === p.max) return null
    return (sample(v, k) - p.min) / (p.max - p.min)
  }
  const driven = new Set(physics.channels.map((c) => c.id.slice(5)))
  const seam = []
  for (const [key, p] of params) {
    if (p.max === p.min) continue
    const start = sample(frames[0], key),
      end = sample(frames.at(-1), key)
    const delta = Math.abs(end - start) / (p.max - p.min)
    if (delta > 1e-6) seam.push({ key, start, end, delta, simulated: driven.has(key) })
  }
  report.loop = seam.sort((a, b) => b.delta - a.delta)
  if (seam[0]?.delta > 0.01)
    flags.push('Inspect the loop boundary on ' + seam[0].key + ' and the return to idle.')
  const eyes = ['EyeLOpen', 'EyeROpen']
  const hasEyes = eyes.every((k) => read(frames[0], k) !== null)
  if (hasEyes) {
    const events = { paired: [], single: [] }
    let prev
    for (const [i, v] of frames.entries()) {
      const [l, r] = eyes.map((k) => read(v, k))
      const event =
        Math.max(l, r) < 0.15
          ? 'paired'
          : Math.min(l, r) < 0.15 && Math.max(l, r) > 0.6
            ? 'single'
            : null
      if (event && event !== prev) events[event].push(i / 60)
      prev = event
    }
    report.closures = events
    if (pairedBlink && (!events.paired.length || events.single.length))
      flags.push(
        'Check paired blinks. Found ' +
          events.paired.length +
          ' paired and ' +
          events.single.length +
          ' one-sided closures.'
      )
  } else if (pairedBlink) flags.push('Cannot verify blink timing without both eyelid controls.')
  if (contact) {
    const [a, b] = contact
    const range = frames.filter((_, i) => i / 60 >= a && i / 60 < b)
    if (!range.length) throw Error('Use a contact interval long enough to sample at 60 Hz.')
    const stats: Record<string, number[] | null> = {}
    for (const key of ['AngleX', 'AngleY', 'EyeBallX', 'EyeBallY', ...eyes, 'MouthOpenY']) {
      const values = range.map((v) => sample(v, key))
      stats[key] = params.has(key) ? [Math.min(...values), Math.max(...values)] : null
    }
    report.contact = { interval: contact, seconds: b - a, range: stats }
    if (gaze && stats.EyeBallX && stats.EyeBallY) {
      const error = Math.max(
        ...range.map((v) => Math.hypot(sample(v, 'EyeBallX') - gaze[0], sample(v, 'EyeBallY') - gaze[1]))
      )
      report.contact.gaze = { target: gaze.slice(0, 2), tolerance: gaze[2], error }
      if (error > gaze[2])
        flags.push('Gaze left its planned target during contact. Verify the rendered pupils.')
    }
    if (!stats.MouthOpenY || !stats.EyeBallX || !stats.EyeBallY || !hasEyes)
      flags.push('The eye contact check lacks controls. Inspect the planned pause visually.')
    else if (range.some((v) => read(v, 'MouthOpenY') > 0.08 || eyes.some((k) => read(v, k) < 0.5)))
      flags.push('Check the planned eye contact pause for an early reply or closed lids.')
  }
  return report
}
