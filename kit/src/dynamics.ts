import type { IkiModel } from '@ikijs/format'
import type { Pose, Scene } from './types.js'
// A separate rehearsal. Only primary controls are keyed. Both rows use
// identical timing, and the secondary channels are read from the saved rig.
import { PhysicsMotion, HairChainMotion, IkiMotion, ParameterStore } from '@ikijs/engine'

function rigDynamics(model: IkiModel) {
  const params = new Map(model.parameters.map((p) => [p.id, p])),
    values = new Map<string, number>()
  const read = (id) => values.get(id) ?? params.get(id)?.default ?? 0
  const write = (id, v) => {
    const p = params.get(id)
    if (!p || !Number.isFinite(v)) throw Error('Invalid physics output ' + id)
    values.set(id, Math.max(p.min, Math.min(p.max, v)))
  }
  const drivers = [
    new PhysicsMotion(model.physics ?? [], model.parameters, read, write),
    new HairChainMotion(model.physicsChains ?? [], model.parameters, model.deformers ?? [], read, write),
  ]
  const keys = [...new Set(drivers.flatMap((d) => d.drivenParameterIds))]
  if (keys.length !== drivers.flatMap((d) => d.drivenParameterIds).length)
    throw Error('A secondary control has two physics drivers.')
  function step(valuesAtTime: Pose, ms: number) {
    values.clear()
    const input: Pose = {}
    for (const [key, v] of Object.entries(valuesAtTime)) {
      const id = 'Param' + key
      if (params.has(id) && !keys.includes(id)) {
        write(id, v)
        input[key] = v
      }
    }
    for (const driver of drivers) driver.update(ms)
    return input
  }
  return { params, read, drivers, keys, step }
}

// Sample a rigger's own performance after calibration. Preserve the rest of the
// motion library. Rig-specific switches and auxiliaries can be authored too.
export function authorScene(model, scene: Scene, name = 'Rehearsal', description = 'Client scene') {
  if (typeof scene !== 'function') throw Error('Export scene(t) as a function of seconds.')
  const { params, keys } = rigDynamics(model)
  const curves = new Map()
  for (let i = 0; i <= 600; i++) {
    const t = i / 60,
      values = scene(t)
    if (
      !values ||
      typeof values !== 'object' ||
      Array.isArray(values) ||
      typeof values.then === 'function'
    )
      throw Error('Return primary controls from scene(t).')
    for (const [name, value] of Object.entries(values)) {
      const id = 'Param' + name,
        p = params.get(id)
      if (!p) throw Error('Unknown scene control ' + name)
      if (keys.includes(id)) throw Error('The solver owns ' + id)
      if (!Number.isFinite(value) || value < p.min - 1e-6 || value > p.max + 1e-6)
        throw Error('Scene value out of range at ' + t + ' s for ' + id)
      if (!curves.has(id)) curves.set(id, { parameter: id, interpolation: 'linear', keys: [] })
      curves.get(id).keys.push([t, Math.max(p.min, Math.min(p.max, value))])
    }
  }
  if (!curves.size) throw Error('The scene has no primary controls.')
  for (const c of curves.values()) {
    if (c.keys.length !== 601)
      throw Error('Supply ' + c.parameter + ' through the entire scene, including rest.')
    c.keys = c.keys.filter(
      ([, v], i, a) => i === 0 || i === 600 || v !== a[i - 1][1] || v !== a[i + 1][1]
    )
  }
  model.motions ??= {}
  if (Object.hasOwn(model.motions, name))
    throw Error(
      name === 'Rehearsal'
        ? 'Choose either scene(t) or a manual Rehearsal clip.'
        : 'Duplicate scene ' + name
    )
  if (name !== 'Rehearsal' && !/^Scene_[A-Za-z][A-Za-z0-9_]{0,31}$/.test(name))
    throw Error('Invalid scene name.')
  model.motions[name] = [
    { description, duration: 10, fadeIn: 0, fadeOut: 0, curves: [...curves.values()] },
  ]
}

// Optional secondary performances. Keep existing expressions and gestures intact.
// Values specify the intended expression at rest. Lids multiply so a blink still
// closes them, and the mouth aperture is left to speech.
export function authorRepertoire(model, book) {
  if (
    !book ||
    typeof book !== 'object' ||
    Array.isArray(book) ||
    Object.keys(book).some((k) => !['faces', 'scenes'].includes(k))
  )
    throw Error('Use repertoire.faces and repertoire.scenes.')
  const entries = (items = {}, limit) => {
    if (!items || typeof items !== 'object' || Array.isArray(items) || Object.keys(items).length > limit)
      throw Error('Check repertoire size or format.')
    for (const id of Object.keys(items))
      if (!/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(id)) throw Error('Invalid repertoire name ' + id)
    return Object.entries(items)
  }
  const { params, keys } = rigDynamics(model)
  const next = { ...model, expressions: [...(model.expressions ?? [])], motions: { ...model.motions } }
  for (const [id, values] of entries(book.faces, 8)) {
    if (next.expressions.some((x) => x.id === id)) throw Error('Duplicate expression ' + id)
    const parameters = entries(values, 24).map(([key, target]) => {
      const parameter = 'Param' + key,
        p = params.get(parameter)
      if (!p || !Number.isFinite(target) || target < p.min || target > p.max)
        throw Error('Invalid expression target ' + key)
      if (keys.includes(parameter) || key === 'MouthOpenY' || key.startsWith('Swap_'))
        throw Error('Reserved expression control ' + key)
      if (/^Eye[LR]Open$/.test(key)) {
        if (!p.default) throw Error('Check the open eye default.')
        return { parameter, value: target / p.default, blend: 'multiply' }
      }
      return { parameter, value: target - p.default, blend: 'add' }
    })
    if (!parameters.some((p) => p.value !== (p.blend === 'multiply' ? 1 : 0)))
      throw Error('Empty expression ' + id)
    next.expressions.push({ id, description: id.replaceAll('_', ' '), parameters })
  }
  for (const [id, item] of entries(book.scenes, 3)) {
    if (!item || typeof item.intent !== 'string' || !item.intent.trim() || item.intent.length > 240)
      throw Error('Describe the acting intent of ' + id)
    authorScene(next, item.play, 'Scene_' + id, item.intent)
  }
  model.expressions = next.expressions
  model.motions = next.motions
}
export const extraScenes = (model) =>
  Object.keys(model.motions ?? {})
    .filter(
      (k) => /^Scene_[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(k) && model.motions[k]?.[0]?.duration === 10
    )
    .slice(0, 3)

// Pre-solve in order so scrubbing back to a frame gives the same result.
// Only an explicit ten-second Rehearsal can replace the common acting test.
export function rehearse(model: IkiModel, poseAt: Scene, duration: number, name = 'Rehearsal') {
  const { params, keys, step, read } = rigDynamics(model)
  const take = model.motions?.[name]?.[0]
  if (name !== 'Rehearsal' && take?.duration !== duration)
    throw Error('Missing or invalid performance ' + name)
  let primary = poseAt
  if (take?.duration === duration) {
    const store = new ParameterStore(model.parameters)
    // This pass reads primary curves only. Solve the saved springs once below.
    const motion = new IkiMotion(
      { ...model, physics: [], physicsChains: [] },
      store.get.bind(store),
      store.set.bind(store)
    )
    const ids = [...new Set(take.curves.map((c) => c.parameter))].filter(
      (id) => params.has(id) && !keys.includes(id)
    )
    if (!ids.length || !motion.playMotion(name, 0))
      throw Error('Supply primary curves for ' + name + '.')
    primary = (t) => {
      // At the exact end a one-shot can release its controls to procedural idle.
      motion.update(Math.min(t, duration - 1e-8) * 1000)
      return Object.fromEntries(ids.map((id) => [id.slice(5), store.get(id)]))
    }
  }
  // Swap_ is an explicit contract for binary artwork selectors. Keep ordinary
  // eyelids, opacity fades and all solver outputs continuously interpolated.
  const switches = new Set(
    (take?.duration === duration ? take.curves : [])
      .map((c) => c.parameter)
      .filter((id) => id.startsWith('ParamSwap_') && params.has(id) && !keys.includes(id))
      .map((id) => id.slice(5))
  )
  const hz = 60,
    samples = []
  for (let i = 0; i <= Math.ceil(duration * hz); i++) {
    const input = step(primary(i / hz), (i * 1000) / hz + (i ? 1e-6 : 0))
    for (const k of switches) input[k] = input[k] >= 0.5 ? 1 : 0
    // step excludes ALL solver outputs, including the three legacy hair tracks.
    for (const id of keys) input[id.slice(5)] = read(id)
    samples.push(input)
  }
  const pose = (t: number, simulate = true): Pose => {
    const pos = Math.max(0, Math.min(samples.length - 1, t * hz)),
      i = Math.floor(pos),
      j = Math.ceil(pos)
    const out = { ...samples[i] }
    if (i !== j)
      for (const k of Object.keys(out)) {
        if (switches.has(k)) {
          out[k] = pos - i < 0.5 ? out[k] : samples[j][k]
          continue
        }
        out[k] += ((samples[j][k] ?? out[k]) - out[k]) * (pos - i)
      }
    if (!simulate) for (const id of keys) delete out[id.slice(5)]
    return out
  }
  pose.outputs = keys.length
  pose.client = take?.duration === duration
  return pose
}

export function reversal(t: number) {
  const ramp = (a: number, b: number) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  const x = ramp(0.4, 0.8) - 2 * ramp(1.8, 2.2) + ramp(3.3, 3.7)
  return { AngleX: 20 * x, AngleZ: 8 * x, BodyAngleX: 6 * x, Stance: 0.6 * x }
}

// Independent stimuli distinguish a nod from a hip shift. No head sway on
// the body pass, no torso or stance on the nod. Leave time to settle.
export const probes = {
  Nod: (t) => ({ AngleY: 0.6 * reversal(t).AngleX }),
  Shift: (t) => {
    const x = reversal(t).Stance
    return { Stance: x, BodyAngleX: 9 * x, BodyAngleZ: -5 * x }
  },
}

// All comparison views use the same drivers regardless of the client scene.
export function exercise(model: IkiModel, poseAt: Scene, apply: (pose: Pose) => Pose, duration: number) {
  return rehearse(
    { ...model, motions: {} },
    (t) => {
      const {
        HairSwayX: _x,
        HairSwayZ: _z,
        HairBackSway: _back,
        AmbientSway: _ambient,
        ...primary
      } = poseAt(t)
      return apply(primary)
    },
    duration
  )
}

export function physicsCheck(model: IkiModel) {
  const { params, read, drivers, keys, step } = rigDynamics(model)
  const channels = keys.map((id) => ({ id, peak: 0, clipped: 0, end: 0 }))
  const frames = []
  for (let i = 0; i <= 360; i++) {
    const t = i / 60
    const input = step(reversal(t), (i * 1000) / 60)
    const output: Pose = {}
    for (const channel of channels) {
      const { id } = channel,
        p = params.get(id),
        v = read(id)
      output[id.slice(5)] = v
      channel.peak = Math.max(channel.peak, Math.abs(v - p.default))
      if (v >= p.max - 1e-6 || v <= p.min + 1e-6) channel.clipped++
      channel.end = Math.abs(v - p.default)
    }
    if ([48, 60, 132, 148, 222, 360].includes(i)) frames.push({ t, input, output })
  }
  const take = model.motions?.Rehearsal?.[0]
  const keyedOutputs = (take?.curves ?? []).map((c) => c.parameter).filter((id) => keys.includes(id))
  return {
    channels,
    resets: drivers.flatMap((d) => d.resets),
    frames,
    keyedOutputs,
    clip: take?.duration === 10 ? 'Rehearsal' : 'standard',
    durationMismatch: !!take && take.duration !== 10,
  }
}
