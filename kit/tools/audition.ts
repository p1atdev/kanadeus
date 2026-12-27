// Evaluation of the saved file. Keep answer keys out of the artwork.
import { randomInt } from 'node:crypto'
import { IkiMotion, ParameterStore } from '@ikijs/engine'
import { extraScenes, rehearse, exercise, probes } from '../src/dynamics.js'
import { performanceReport } from './performance.js'

function shuffle(items) {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Pin the base at neutral so procedural blink, gaze and breath cannot determine
// a blind vote. Evaluate the actual expression mixer, including native blends.
export function holdFace(model, id, base = {}, driven = new Set()) {
  const curves = model.parameters
    .filter((p) => !driven.has(p.id))
    .map((p) => {
      const v = base[p.id.slice(5)] ?? p.default
      return {
        parameter: p.id,
        interpolation: 'linear',
        keys: [
          [0, v],
          [10, v],
        ],
      }
    })
  const clip = { duration: 10, fadeIn: 0, fadeOut: 0, curves }
  const store = new ParameterStore(model.parameters)
  const motion = new IkiMotion(
    { ...model, physics: [], physicsChains: [], motions: { Test: [clip] } },
    store.get.bind(store),
    store.set.bind(store)
  )
  if (!motion.playMotion('Test', 0) || !motion.playExpression(id)) throw Error('Cannot sample ' + id)
  for (let i = 0; i <= 60; i++) motion.update((1000 * i) / 60)
  const out = { ...base }
  for (const p of model.parameters) {
    if (driven.has(p.id)) continue
    const v = store.get(p.id)
    if (Math.abs(v - p.default) > 1e-6 || Object.hasOwn(base, p.id.slice(5))) out[p.id.slice(5)] = v
  }
  return out
}

export function probeMetrics(play, params, ids) {
  const input = Array.from({ length: 361 }, (_, i) => play(i / 60))
  const readings = []
  for (const id of ids) {
    const p = params.find((q) => q.id === id)
    const y = input.map((frame) => Math.abs(frame[id.slice(5)] - p.default))
    const peak = Math.max(...y),
      threshold = Math.max(peak * 0.05, 1e-6)
    if (peak <= threshold) continue
    const onset = y.findIndex((v) => v > threshold)
    const last = y.findLastIndex((v) => v > threshold)
    const i = y.indexOf(Math.max(...y.slice(48, 108)), 48)
    readings.push({
      id,
      peak,
      onset: onset / 60,
      firstHoldPeakAt: i / 60,
      releaseTail: last === 360 ? null : Math.max(0, (last + 1 - 222) / 60),
    })
  }
  return readings
}

export function audition(model, config, poses, apply, outputs) {
  const driven = new Set(outputs.map((k) => 'Param' + k))
  const expressions = model.expressions ?? []
  const names = expressions.slice(0, 16).map((e) => e.id)
  const flags = []
  if (expressions.length > 16)
    flags.push(
      'Face sheet limited to the first 16 expressions. Check remaining expressions in the player.'
    )
  for (const [i, name] of names.entries()) {
    poses['faceTest' + i] = apply(holdFace(model, name, {}, driven))
    const e = expressions[i]
    if (e.parameters.some((p) => driven.has(p.parameter)))
      flags.push('Expression targets a spring output in ' + name)
    if (e.fadeIn > 1)
      flags.push('Expression ' + name + ' is sampled before its full fade. Check it in the player.')
  }
  const [yaw, pitch] = config.travel ?? [20, 14]
  const turns = [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]
  const compound: [string, string][] = []
  for (const [i, [x, y]] of turns.entries()) {
    for (const open of [1, 0.5, 0]) {
      const key = 'compound' + compound.length
      const base = {
        AngleX: x * yaw * 0.8,
        AngleY: y * pitch * 0.85,
        EyeLOpen: open,
        EyeROpen: open,
        MouthForm: i % 2 ? 0.7 : -0.5,
        MouthOpenY: open === 1 ? 0 : open === 0.5 ? 0.28 : 0.62,
      }
      poses[key] = apply(base)
      compound.push([
        key,
        (x < 0 ? '−X' : '+X') +
          (y < 0 ? ' −Y' : ' +Y') +
          '   lids ' +
          open +
          '   lips ' +
          base.MouthOpenY,
      ])
    }
  }
  const extra = extraScenes(model).map((key, i) => {
    const take = model.motions[key][0],
      sample = rehearse(model, null, 10, key)
    if (take.curves.some((c) => driven.has(c.parameter)))
      flags.push(key + ' keys a solver output. Check the saved motion.')
    const moments = [1.3, 2.3, 3.5, 5.5, 7.5, 9]
    moments.forEach((t, j) => {
      poses['beat' + i + '_' + j] = sample(t)
    })
    return { key, sample, intent: take.description, moments }
  })
  const isolated: Record<
    string,
    { controls: string[]; response: ReturnType<typeof probeMetrics>; evidence?: unknown }
  > = {}
  for (const [key, fn] of Object.entries(probes)) {
    const play = exercise(model, fn, (x) => x, 6)
    isolated[key] = {
      controls: Object.keys(fn(0.8)).filter((k) => model.parameters.some((p) => p.id === 'Param' + k)),
      response: probeMetrics(play, model.parameters, driven),
    }
    for (const [i, t] of [1, 2.32, 3.84].entries()) {
      poses['probe' + key + i + 'On'] = play(t)
      poses['probe' + key + i + 'Off'] = play(t, false)
    }
  }
  return ({ report, headBox, full, sheet, sampleSpring }) => {
    report.flags.push(...flags)
    const faces = shuffle([
      { pose: 'rest', name: 'Rest' },
      ...names.map((name, i) => ({ name, pose: 'faceTest' + i })),
    ])
    const vertical = shuffle(['travel1', 'travel4', 'travel7'])
    const head = (key, label) => full(key, label, headBox)
    report.audition = {
      pitch: vertical.map((k) => poses[k].AngleY),
      faces: faces.map((f) => f.name),
      isolated,
      scenes: [],
    }
    if (names.length)
      sheet(
        '17-faces',
        'Blind read · identify the expression and find rest',
        faces.map(({ pose }, i) => head(pose, 'Portrait ' + (i + 1))),
        Math.min(4, faces.length),
        294,
        284
      )
    sheet(
      '18-pitch',
      'Order these from looking down to looking up',
      vertical.map((k, i) => head(k, String.fromCharCode(65 + i))),
      3,
      186,
      176
    )
    sheet(
      '19-compound',
      'Four turns · watch the far lash, glints and mouth corners',
      compound.map((args) => head(...args)),
      3,
      315,
      287
    )
    const acting = []
    for (const [i, { key, intent, sample, moments }] of extra.entries()) {
      const notes = [],
        frames = Array.from({ length: 601 }, (_, f) => sample(f / 60))
      const checks = performanceReport(
        model,
        { intent },
        frames,
        { ...report.physics, clip: 'Rehearsal' },
        notes
      )
      const primaries = frames.map((v) =>
        Object.fromEntries(Object.entries(v).filter(([k]) => !driven.has('Param' + k)))
      )
      if (primaries.every((v) => Object.keys(v).every((k) => Math.abs(v[k] - primaries[0][k]) < 1e-5)))
        notes.push('No primary movement.')
      report.audition.scenes.push({ key, moments, checks, notes })
      report.flags.push(...notes.map((s) => key + ' · ' + s))
      moments.forEach((t, j) =>
        acting.push(
          head(
            'beat' + i + '_' + j,
            'Scene ' + (i + (report.performance.client ? 2 : 1)) + '   ' + t + ' s'
          )
        )
      )
    }
    if (acting.length)
      sheet(
        '20-beats',
        'Silent acting · describe the change before reading the brief',
        acting,
        6,
        242,
        261
      )
    const responsive = new Set(Object.values(isolated).flatMap((test) => test.response.map((c) => c.id)))
    for (const ch of report.physics.channels) {
      if (!ch.peak && !responsive.has(ch.id))
        report.flags.push(
          'No response on ' + ch.id + ' to the turn, nod or shift. Check its intended driver.'
        )
    }
    for (const [key, box] of [
      ['Nod', config.followThrough ?? headBox],
      ['Shift', config.cloth],
    ]) {
      if (box && isolated[key].controls.length)
        isolated[key].evidence = sampleSpring(
          box,
          key === 'Nod' ? '21-nod' : '22-shift',
          key === 'Nod' ? 'Head pitch only · inspect the lock' : 'Weight only · inspect the free hem',
          'probe' + key,
          [1, 2.32, 3.84]
        )
    }
  }
}
