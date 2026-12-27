import type { IkiModel } from '@ikijs/format'
// The desk and exported workers compare parsed .iki files. Ignore object key
// order, but preserve every ordered list, including the mesh and texture order.
function same(a, b) {
  if (a === b) return true
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]))
  )
}
// The facial artist inherits the animator's staging. Preserve even the order
// of body curves and non-facial expression targets. Only primary face controls
// can be polished, including a missing facial track in a client scene.
const facial = (id) =>
  /^Param(?:Eye[LR](?:Open|Smile)|EyeBall[XY]|Brow[LR](?:Y|Angle)|Mouth(?:Form|OpenY)|Cheek)$/.test(id)
function checkFacial(before: IkiModel, after: IkiModel) {
  const controls = new Map(before.parameters.map((p) => [p.id, p]))
  const body = (values) => values.filter((v) => !facial(v.parameter))
  function validate(values, original, clip?) {
    if (!same(body(values), body(original)))
      throw Error('Keep non-facial controls and body timing intact.')
    const seen = new Set()
    for (const item of values) {
      const { parameter: id } = item
      if (!facial(id)) continue
      const p = controls.get(id)
      if (!p || seen.has(id)) throw Error('Missing or duplicate face control ' + id)
      seen.add(id)
      const valid = (v) => Number.isFinite(v) && v >= p.min - 1e-6 && v <= p.max + 1e-6
      if (!clip) {
        const { blend, value } = item
        const target =
          blend === 'add'
            ? p.default + value
            : blend === 'multiply'
              ? p.default * value
              : blend === 'overwrite'
                ? value
                : NaN
        if (!Number.isFinite(value) || !valid(target)) throw Error('Invalid expression target for ' + id)
        continue
      }
      const prev = original.find((c) => c.parameter === id)
      if (same(item, prev)) continue
      const { keys, ...meta } = item
      if (!same(meta, prev ? without(prev, 'keys') : { parameter: id, interpolation: 'linear' }))
        throw Error('Edit only the facial keys of ' + id)
      if (
        !Array.isArray(keys) ||
        !same(keys[0], [0, p.default]) ||
        !same(keys.at(-1), [clip.duration, p.default]) ||
        keys.some(
          (k, i) =>
            !Array.isArray(k) ||
            k.length !== 2 ||
            !Number.isFinite(k[0]) ||
            (i > 0 && k[0] <= keys[i - 1][0]) ||
            !valid(k[1])
        )
      )
        throw Error('Check facial key order, range and neutral endpoints for ' + id)
    }
    if (clip && original.some((c) => facial(c.parameter) && !seen.has(c.parameter)))
      throw Error('Preserve the existing facial tracks.')
  }
  function without(item, key) {
    const copy = { ...item }
    delete copy[key]
    return copy
  }
  const metadata = (model: IkiModel) => ({
    expressions: model.expressions?.map((e) => without(e, 'parameters')),
    motions: Object.fromEntries(
      Object.entries(model.motions).map(([name, clips]) => [
        name,
        name === 'Rehearsal' || name.startsWith('Scene_')
          ? clips.map((c) => without(c, 'curves'))
          : clips,
      ])
    ),
  })
  if (!after.expressions?.length || !same(metadata(before), metadata(after)))
    throw Error('Keep expression identities, gesture clips and scene metadata intact.')
  after.expressions.forEach((e, i) => validate(e.parameters, before.expressions[i].parameters))
  for (const [name, clips] of Object.entries(after.motions)) {
    if (name === 'Rehearsal' || name.startsWith('Scene_'))
      clips.forEach((c, i) => validate(c.curves, before.motions[name][i].curves, c))
  }
}
export function checkRigChange(role: string, before: IkiModel, after: IkiModel) {
  if (!['physics', 'animator', 'facial'].includes(role)) return
  const allowed = role === 'physics' ? ['physics', 'physicsChains'] : ['motions', 'expressions']
  if (!before?.parts?.length || !after?.parts?.length)
    throw Error('Open the selected earlier rig and the new take.')
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!allowed.includes(k) && !same(before[k], after[k]))
      throw Error(
        'The ' +
          role +
          ' pass changed ' +
          k +
          '. Keep the selected bind and edit only ' +
          allowed.join(' and ') +
          '.'
      )
  }
  const ids = new Set(after.parameters.map((p) => p.id))
  const outputs = [
    ...(after.physics ?? []),
    ...(after.physicsChains ?? []).flatMap((c) => c.segments),
  ].map((s) => s.output?.parameter)
  if (outputs.some((id) => !id || !ids.has(id)) || new Set(outputs).size !== outputs.length)
    throw Error('Check missing or duplicate physics outputs.')
  if (role === 'physics') return
  const main = after.motions?.Rehearsal
  if (main?.length !== 1 || main[0].duration !== 10 || !main[0].curves?.length)
    throw Error('Save the ten-second Rehearsal in the animated take.')
  if (role === 'facial') checkFacial(before, after)
  for (const [name, clips] of Object.entries(after.motions)) {
    if (name !== 'Rehearsal' && !name.startsWith('Scene_') && same(before.motions?.[name], clips))
      continue
    for (const clip of clips)
      for (const c of clip.curves ?? []) {
        if (outputs.includes(c.parameter))
          throw Error('The solver owns ' + c.parameter + ' in ' + name + '.')
      }
  }
  for (const face of after.expressions ?? []) {
    if (
      same(
        before.expressions?.find((f) => f.id === face.id),
        face
      )
    )
      continue
    if (face.parameters?.some((p) => outputs.includes(p.parameter)))
      throw Error('Keep solver outputs out of expressions.')
  }
}
