import type { IkiModel } from '@ikijs/format'
import {
  parseLayerRoles,
  createLayerSetMeasurer,
  generateIkiFromLayerSet,
  packAtlas,
  partIdsOfRole,
  EditorDocument,
} from '@ikijs/editor'
import { loadIkiModel } from '@ikijs/format'

// The creation limit does not apply to opening an existing .iki.
import { maxParts } from './commission.js'
export const partBudget = maxParts
const side = 4096
export function checkSize(width: number, height: number, count = 1) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    Math.max(width, height) > side ||
    width * height * count > 1280000000
  )
    throw Error(
      'Use registered layers up to 4096 px per side and 1,280 million source pixels in total. Resize all layers together.'
    )
}
export function pngSize(bytes: DataView, count: number) {
  if (
    bytes.byteLength < 24 ||
    bytes.getUint32(0) !== 0x89504e47 ||
    bytes.getUint32(4) !== 0x0d0a1a0a ||
    bytes.getUint32(8) !== 13 ||
    bytes.getUint32(12) !== 0x49484452
  )
    throw Error('Expected PNG layers.')
  const w = bytes.getUint32(16),
    h = bytes.getUint32(20)
  checkSize(w, h, count)
  return [w, h]
}
export function checkBudget(count, kind = 'rig parts') {
  if (count > partBudget)
    throw Error(
      'Kanadeus allows ' +
        partBudget +
        ' ' +
        kind +
        '. This take has ' +
        count +
        '. Keep your sources and simplify a copy. Nothing was removed.'
    )
}

// Some supports, especially the face, use irregular triangles. Cache the
// barycentric weights in the neutral pose and reuse them for every keyform.
// Beyond the silhouette, follow the closest edge (e.g. an earring or ear).
function triangleSamples(base, uvs, left, top, spanX, spanY) {
  const { vertices: v, indices } = base.mesh
  const points = []
  const x = (i) => (v[i] + 0.5) * base.width,
    y = (i) => (0.5 - v[i + 1]) * base.height
  for (let k = 0; k < uvs.length; k += 2) {
    const px = (left + uvs[k] * spanX) * base.width,
      py = (top + uvs[k + 1] * spanY) * base.height
    let sample,
      best = Infinity
    const edge = (a, b) => {
      const dx = x(b) - x(a),
        dy = y(b) - y(a),
        ex = px - x(a),
        ey = py - y(a)
      const t = Math.max(0, Math.min(1, (dx * ex + dy * ey) / (dx * dx + dy * dy || 1)))
      const d = (ex - t * dx) ** 2 + (ey - t * dy) ** 2
      if (d < best) {
        best = d
        sample = [a, b, a, 1 - t, t, 0]
      }
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = 2 * indices[i],
        b = 2 * indices[i + 1],
        c = 2 * indices[i + 2]
      const bx = x(b) - x(a),
        by = y(b) - y(a),
        cx = x(c) - x(a),
        cy = y(c) - y(a)
      const det = bx * cy - by * cx
      if (Math.abs(det) < 1e-9) continue
      const dx = px - x(a),
        dy = py - y(a)
      const s = (dx * cy - dy * cx) / det,
        t = (dy * bx - dx * by) / det
      if (s >= -1e-8 && t >= -1e-8 && s + t <= 1 + 1e-8) {
        sample = [a, b, c, 1 - s - t, s, t]
        break
      }
      edge(a, b)
      edge(b, c)
      edge(c, a)
    }
    if (!sample) throw Error('No usable support triangles on ' + base.id)
    points.push(sample)
  }
  return points
}

// An accessory has its own atlas rectangle. Sample the supporting grid at
// its original canvas coordinates so breathing and hair motion stay attached.
function detailPart(raw, { role, anchor, label, bbox, kind }, { width, height }) {
  const base = raw.parts.find((p) => p.id === anchor)
  if (!base) throw Error(role + ' needs ' + anchor + '.png')
  const { x, y, w, h } = bbox
  const transform = { x: x + w / 2 - width / 2, y: height / 2 - y - h / 2 }
  const { width: W, height: H } = base
  const left = (transform.x - base.transform.x - w / 2) / W + 0.5
  const top = (base.transform.y - transform.y - h / 2) / H + 0.5
  const mesh = { vertices: [], uvs: [], indices: [] }
  const warps = []
  const parameter = 'ParamDetail_' + label
  if (kind === 'detail' || kind === 'swing') {
    if (raw.parameters.some((p) => p.id.toLowerCase() === parameter.toLowerCase()))
      throw Error('Duplicate detail name ' + label)
    raw.parameters.push({ id: parameter, name: label.replaceAll('_', ' '), min: -1, max: 1, default: 0 })
    if (kind === 'swing') {
      const input = anchor === 'body' ? 'ParamBodyAngleX' : 'ParamAngleX'
      if (!raw.parameters.some((p) => p.id === input)) throw Error('Missing motion input ' + input)
      const long = h / height > 0.14
      raw.physics ??= []
      raw.physics.push({
        id: 'swing_' + label,
        input: { parameter: input, weight: 1, mode: 'lag' },
        output: { parameter, scale: 0.7 },
        mass: 1,
        stiffness: long ? 38 : 72,
        damping: long ? 6 : 9,
      })
    }
  }
  const cols = 6,
    rows = kind === 'leg' ? 20 : 10
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        v = j / rows
      mesh.vertices.push(u - 0.5, 0.5 - v)
      mesh.uvs.push(u, v)
      if (i && j) {
        const d = j * (cols + 1) + i,
          b = d - cols - 1
        mesh.indices.push(d - 1, d, b - 1, b - 1, d, b)
      }
    }
  if (base.warps?.length) {
    const grid = base.mesh.uvs
    let n = 1
    while (2 * n < grid.length && grid[2 * n + 1] === 0) n++
    const m = grid.length / (2 * n)
    const regular =
      n >= 2 &&
      m >= 2 &&
      Number.isInteger(m) &&
      grid.every(
        (v, i) =>
          Math.abs(v - (i % 2 ? Math.floor(i / 2 / n) / (m - 1) : ((i / 2) % n) / (n - 1))) < 0.0001
      )
    const samples = regular ? null : triangleSamples(base, mesh.uvs, left, top, w / W, h / H)
    const clamp = (t) => Math.max(0, Math.min(1, t))
    function project(offsets) {
      return mesh.uvs.map((_, i, uv) => {
        if (samples) {
          const [a, b, c, r, s, t] = samples[i >> 1],
            d = i & 1
          return (r * offsets[a + d] + s * offsets[b + d] + t * offsets[c + d]) * (d ? H / h : W / w)
        }
        const u = clamp(left + (uv[i & ~1] * w) / W) * (n - 1),
          v = clamp(top + (uv[i | 1] * h) / H) * (m - 1)
        const a = Math.min(n - 2, Math.floor(u)),
          b = Math.min(m - 2, Math.floor(v)),
          s = u - a,
          t = v - b
        const k = 2 * (b * n + a) + (i & 1),
          p = offsets[k],
          q = offsets[k + 2 * n + 2]
        const z =
          s > t
            ? p * (1 - s) + q * t + offsets[k + 2] * (s - t)
            : p * (1 - t) + q * s + offsets[k + 2 * n] * (t - s)
        return z * (i % 2 ? H / h : W / w)
      })
    }
    for (const warp of base.warps)
      warps.push({
        ...warp,
        keyforms: warp.keyforms.map((k) => ({ ...k, offsets: project(k.offsets) })),
      })
  }
  // Pin the top edge. A manual bend is independent of the parent's motion.
  const amount = Math.min((0.18 * h) / w, 0.35)
  if (kind === 'detail' || kind === 'swing')
    warps.push({
      parameter,
      keyforms: [-1, 0, 1].map((value) => ({
        value,
        offsets: mesh.uvs.map((_, i, uv) => (i % 2 ? 0 : value * amount * uv[i + 1] ** 2)),
      })),
    })
  return {
    id: role,
    order: base.order + ({ leg: -0.4, shoe: -0.3, under: -0.1 }[kind] || 0),
    color: [1, 1, 1, 1],
    width: w,
    height: h,
    transform,
    deformer: kind === 'leg' || kind === 'shoe' ? undefined : base.deformer,
    mesh,
    warps,
  }
}

// Atlas UVs no longer represent the original part. Sample the neutral
// vertices in registered space, converting offsets to the follower's units.
function projection(p, d) {
  const sx = p.width / d.width,
    sy = p.height / d.height
  const left = (p.transform.x - d.transform.x) / d.width + 0.5 - 0.5 * sx
  const top = (d.transform.y - p.transform.y) / d.height + 0.5 - 0.5 * sy
  const uv = p.mesh.vertices.map((v, i) => 0.5 + (i % 2 ? -v : v))
  const samples = triangleSamples(d, uv, left, top, sx, sy)
  return (offsets) =>
    uv.map((_, i) => {
      const [a, b, c, r, s, t] = samples[i >> 1],
        axis = i & 1
      return (offsets[a + axis] * r + offsets[b + axis] * s + offsets[c + axis] * t) / (axis ? sy : sx)
    })
}

// Two separately painted layers can be one moving object. Project just the
// bend in registered coordinates, preserving the shared anchor's other warps.
export function linkBends(model: IkiModel, follow: Record<string, string>) {
  if (!follow || typeof follow !== 'object' || Array.isArray(follow))
    throw Error('Export follow as a map of layer IDs to drivers.')
  const byId = new Map(model.parts.map((p) => [p.id, p]))
  for (const [id, driver] of Object.entries(follow)) {
    const p = byId.get(id),
      d = byId.get(driver)
    const piece = /^(?:piece|under)_(.+?)__/.exec(id),
      swing = /^(?:detail|swing)_(.+?)__(.+)$/.exec(driver)
    if (!piece || !swing || !p || !d || piece[1] !== swing[1])
      throw Error(
        'Expected a piece or under layer following a detail or swing on the same support: ' +
          id +
          ' / ' +
          driver
      )
    const bend = d.warps.find((w) => w.parameter === 'ParamDetail_' + swing[2])
    if (!bend || p.warps.some((w) => w.parameter === bend.parameter))
      throw Error('Invalid bend link on ' + id)
    const project = projection(p, d)
    p.warps.push({
      ...bend,
      keyforms: bend.keyforms.map((k) => ({ ...k, offsets: project(k.offsets) })),
    })
  }
}

// A painted continuation can start on the scalp and end in a moving
// lock. Fade into the driver's displacement in registered canvas pixels.
export function joinLayers(
  model: IkiModel,
  joins: { layer: string; driver: string; fromY: number; toY: number }[]
) {
  const parts = new Map(model.parts.map((p) => [p.id, p]))
  for (const { layer, driver, fromY, toY } of joins) {
    const p = parts.get(layer),
      d = parts.get(driver)
    if (
      !p ||
      !d ||
      p === d ||
      p.deformer !== d.deformer ||
      !d.warps?.length ||
      ![fromY, toY].every(Number.isFinite) ||
      fromY === toY
    )
      throw Error('Check the common support and join interval for ' + layer + ' / ' + driver)
    const project = projection(p, d)
    const mix = p.mesh.vertices.map((_, i) => {
      const y = model.canvas.height / 2 - p.transform.y - p.height * p.mesh.vertices[i | 1]
      const t = Math.max(0, Math.min(1, (y - fromY) / (toY - fromY)))
      return t * t * (3 - 2 * t)
    })
    if (!mix.some((t) => t > 0)) throw Error('The join misses ' + layer)
    p.warps ??= []
    // Preserve independent detail controls. Only replace the channels the
    // driver can supply, copying a missing channel where necessary.
    for (const w of d.warps) {
      const own = p.warps.find((b) => b.parameter === w.parameter)
      if (own && own.keyforms.map((k) => k.value).join() !== w.keyforms.map((k) => k.value).join())
        throw Error('Match ' + w.parameter + ' keys before joining ' + layer)
      const keys = w.keyforms.map((k, j) => ({
        ...k,
        offsets: project(k.offsets).map(
          (value, i) => (1 - mix[i]) * (own?.keyforms[j].offsets[i] ?? 0) + mix[i] * value
        ),
      }))
      if (own) own.keyforms = keys
      else p.warps.push({ ...w, keyforms: keys })
    }
  }
}

// Fit a readable everyday nod to this drawing's own extreme poses. Keep
// the original extremes and neutral, including every side-view sample.
export function shapePitch(model, { angle = 10, down, up }) {
  if (
    ![angle, down, up].every(Number.isFinite) ||
    angle <= 0 ||
    angle >= 30 ||
    Math.min(down, up) < 0 ||
    Math.max(down, up) > 1
  )
    throw Error('Use a pitch angle between 0 and 30 and up/down fractions from 0 to 1.')
  const values = [-30, -angle, 0, angle, 30]
  const between = (a, b, t) => ({ offsets: a.offsets.map((v, i) => v + (b.offsets[i] - v) * t) })
  const expand = (a, b, c) => [a, between(b, a, down), b, between(b, c, up), c]
  for (const p of [...model.parts, ...model.deformers]) {
    const w = p.warps?.find((b) => b.parameter === 'ParamAngleY')
    if (w?.keyforms.map((k) => k.value).join() === '-30,0,30')
      w.keyforms = expand(w.keyforms[0], w.keyforms[1], w.keyforms[2]).map((k, i) => ({
        ...k,
        value: values[i],
      }))
    const g = p.warp2d
    if (g?.parameterY === 'ParamAngleY' && g.valuesY.join() === '-30,0,30') {
      const n = g.valuesX.length,
        keys = g.keyforms2d
      const columns = g.valuesX.map((_, i) => expand(keys[i], keys[i + n], keys[i + 2 * n]))
      g.valuesY = values
      g.keyforms2d = values.flatMap((_, i) => columns.map((column) => column[i]))
    }
  }
}

// The body lattice normally ends at the jacket. Without a margin, the
// renderer clamps sleeves, hands and trailing pieces against its edges.
// Extend the outside cells with the same displacement as the nearest edge.
function coverBody(raw, width, height) {
  const base = raw.parts.find((p) => p.id === 'body')
  const warp = raw.deformers?.find((d) => d.id === base?.deformer && d.kind === 'warp')
  if (!warp) return
  const { cols, rows, points } = warp.grid
  const extend = (src, position = false) => {
    const out = []
    for (let y = -1; y <= rows + 1; y++)
      for (let x = -1; x <= cols + 1; x++) {
        const k = 2 * (Math.max(0, Math.min(y, rows)) * (cols + 1) + Math.max(0, Math.min(x, cols)))
        let u = src[k],
          v = src[k + 1]
        if (position) {
          if (x < 0) u = Math.min(u - 8, -width * 0.6)
          if (x > cols) u = Math.max(u + 8, width * 0.6)
          if (y < 0) v = Math.max(v + 8, height * 0.6)
          if (y > rows) v = Math.min(v - 8, -height * 0.6)
        }
        out.push(u, v)
      }
    return out
  }
  warp.grid = { cols: cols + 2, rows: rows + 2, points: extend(points, true) }
  for (const w of warp.warps) for (const k of w.keyforms) k.offsets = extend(k.offsets)
}

// Move the hips and everything above them together. Taper the shift down
// the leg to zero above the shoes. The foot itself never bends.
function standing(raw, details, { width, height }) {
  const legs = details.filter((l) => l.kind === 'leg'),
    shoes = details.filter((l) => l.kind === 'shoe')
  if (!legs.length && !shoes.length) return
  if (legs.length !== 2 || shoes.length === 1)
    throw Error('Supply leg_L and leg_R together, with both shoes or neither.')
  const hip = Math.max(...legs.map((l) => l.bbox.y + l.bbox.h * 0.13))
  // Stop one full mesh row early. Otherwise the last moving cell can
  // interpolate through the opening of a stationary boot.
  const margin = Math.max(...legs.map((l) => l.bbox.h)) / 20 + 2
  const ankle =
    Math.min(
      ...(shoes.length ? shoes : legs).map((l) => l.bbox.y + (shoes.length ? 0 : l.bbox.h * 0.83))
    ) - margin
  if (ankle <= hip) throw Error('Check leg and shoe registration. Both ankles must be below the hips.')
  const id = 'stance',
    parameter = 'ParamStance'
  const travel = Math.min(width * 0.045, (ankle - hip) * 0.1)
  for (const d of raw.deformers) if (!d.parent) d.parent = id
  raw.deformers.unshift({
    id,
    pivot: { x: 0, y: 0 },
    bindings: [{ parameter, channel: 'translateX', from: -travel, to: travel }],
  })
  for (const part of raw.parts) {
    if (part.id.startsWith('leg_')) {
      const shift = part.mesh.uvs.map((_v, i) => {
        if (i % 2) return 0
        const y = height / 2 - part.transform.y + (part.mesh.uvs[i + 1] - 0.5) * part.height
        const t = Math.max(0, Math.min(1, (ankle - y) / (ankle - hip)))
        return (travel * t * t * (3 - 2 * t)) / part.width
      })
      part.warps = [
        {
          parameter,
          keyforms: [-1, 0, 1].map((value) => ({ value, offsets: shift.map((x) => value * x) })),
        },
      ]
    } else if (!part.deformer && !part.id.startsWith('shoe_')) part.deformer = id
  }
  raw.parameters.push({ id: parameter, name: 'Weight shift', min: -1, max: 1, default: 0 })
}

// Keep only measured crops in memory while reading registered PNGs.
export function layerReader(names, makeCanvas, options = {}) {
  if (!names.length) throw Error('Select the registered PNGs together.')
  checkBudget(names.length, 'painted layers')
  if (new Set(names).size !== names.length) throw Error('Duplicate PNG filename.')
  const details = [],
    standard = [],
    alternates = []
  for (const fileName of names) {
    const match =
      /^(detail|swing|piece|under)_(face|body|hair_front|hair_back|hair_side_[LR])__([A-Za-z0-9][A-Za-z0-9_-]{0,31})\.png$/.exec(
        fileName
      )
    const lower = /^(leg|shoe)_[LR]\.png$/.exec(fileName)
    const role = fileName.slice(0, -4)
    const lash = /^lash_(closed|smile)_([LR])\.png$/.exec(fileName)
    if (lash) alternates.push({ fileName, role, anchor: 'lash_' + lash[2] })
    else if (match) details.push({ fileName, role, kind: match[1], anchor: match[2], label: match[3] })
    else if (lower) details.push({ fileName, role, kind: lower[1], anchor: 'body' })
    else standard.push(fileName)
  }
  details.sort((a, b) => {
    const left = a.label ?? a.role,
      right = b.label ?? b.role
    return left < right
      ? -1
      : left > right
        ? 1
        : a.fileName < b.fileName
          ? -1
          : a.fileName > b.fileName
            ? 1
            : 0
  })
  const roles = parseLayerRoles(standard)
  const pending = new Map([...roles, ...details, ...alternates].map((layer) => [layer.fileName, layer]))
  const crops = new Map()
  let measure,
    extras,
    width,
    height,
    area = 0
  function add(fileName, img) {
    const layer = pending.get(fileName)
    if (!layer) throw Error('Unexpected or repeated layer ' + fileName)
    if (!measure) {
      width = img.width
      height = img.height
      checkSize(width, height, names.length)
      measure = createLayerSetMeasurer({ width, height })
      if (details.length || alternates.length) extras = createLayerSetMeasurer({ width, height })
    }
    if (img.width !== width || img.height !== height)
      throw Error(
        fileName +
          ' is ' +
          img.width +
          ' × ' +
          img.height +
          '. Expected ' +
          width +
          ' × ' +
          height +
          ' with the original margins.'
      )
    const { role, anchor } = layer
    const rgba = img.getContext('2d').getImageData(0, 0, width, height)
    const pixels = rgba.data
    let alpha = 3
    while (alpha < pixels.length && pixels[alpha] >= 128) alpha += 4
    if (alpha >= pixels.length)
      throw Error(
        fileName + ' is opaque. Keep the layer on a transparent canvas with its original margins.'
      )
    const measured = anchor
      ? extras.add({ role: 'body', fileName, rgba: pixels })
      : measure.add({ role, fileName, rgba: pixels })
    if (!measured) throw Error(fileName + ' has no usable paint.')
    if (anchor) layer.bbox = measured.bbox
    const { x, y, w, h } = measured.bbox
    area += (w + 3) * (h + 3)
    if (area > side * side)
      throw Error('The painted areas exceed a 4096 px atlas. Resize all layers together.')
    const crop = makeCanvas(w, h)
    crop.getContext('2d').putImageData(rgba, -x, -y, x, y, w, h)
    crops.set(role, { img: crop, x, y, w, h })
    pending.delete(fileName)
  }
  function finish() {
    if (pending.size) throw Error('Missing layer ' + pending.keys().next().value)
    // The solver shapes the closed lids from the open lash. Alternate ink
    // follows that same mesh, even when the highlight had defined an edge.
    for (const { role, anchor } of alternates) {
      const open = crops.get(anchor),
        ink = crops.get(role)
      if (
        !open ||
        ink.x < open.x ||
        ink.y < open.y ||
        ink.x + ink.w > open.x + open.w ||
        ink.y + ink.h > open.y + open.h
      )
        throw Error('Paint ' + role + ' inside the registered ' + anchor + ' stroke.')
      const img = makeCanvas(open.w, open.h)
      img.getContext('2d').drawImage(ink.img, ink.x - open.x, ink.y - open.y)
      crops.set(role, { ...open, img })
    }
    return exportModel(measure, details, crops, width, height, makeCanvas, options)
  }
  return { add, finish }
}
export function assemble(images, makeCanvas, options = {}) {
  const reader = layerReader(Object.keys(images), makeCanvas, options)
  for (const [name, image] of Object.entries(images)) reader.add(name, image)
  return reader.finish()
}

function exportModel(measure, details, crops, width, height, makeCanvas, options) {
  const { layers, turnOptions } = measure.finish()
  const reports: { turn?: unknown; plan?: unknown } = {}
  // If the mouth is supplied as lips, use a gentle resting seam proportional
  // to the artwork's actual opening. A custom drawn seam overrides this.
  const mouth = crops.get('mouth_inner')
  const profile: { closedMouth?: { line: [number, number][] } } = {}
  if (mouth) {
    const { x, y, w, h } = mouth
    profile.closedMouth = {
      line: Array.from({ length: 17 }, (_, j) => {
        const t = j / 16
        return [x + w * t, y + h * (0.055 + 0.165 * 4 * t * (1 - t))]
      }),
    }
  }
  const raw = generateIkiFromLayerSet(
    layers,
    { width, height },
    {
      ...turnOptions,
      ...profile,
      ...options,
      onTurnSolved: (r) => (reports.turn = r),
      onRigPlanResolved: (r) => (reports.plan = r),
    }
  )
  checkBudget(raw.parts.length + details.length)
  if (details.length) {
    const added = details.map((detail) => detailPart(raw, detail, { width, height }))
    raw.parts.push(...added)
    if (details.some((d) => d.anchor === 'body')) coverBody(raw, width, height)
    standing(raw, details, { width, height })
    raw.parts.sort((a, b) => a.order - b.order).forEach((part, i) => (part.order = i))
  }
  const all = [...layers, ...details]
  const sources = all.map((l) => ({ id: l.role, width: l.bbox.w, height: l.bbox.h }))
  const ink = [...crops.keys()].filter((id) => /^lash_(closed|smile)_[LR]$/.test(id)).sort()
  const ids = new Set(raw.parts.map((p) => p.id))
  for (const id of ink) {
    if (!ids.has(id)) throw Error('This rig has no ' + id + ' part.')
    const { w, h } = crops.get(id)
    sources.push({ id, width: w, height: h })
  }
  const { atlas, rects } = paintAtlas(sources, crops, makeCanvas, reports)
  const assignments = []
  for (const { role } of all) {
    const targets = details.some((layer) => layer.role === role) ? [role] : partIdsOfRole(role)
    for (const partId of targets)
      if (ids.delete(partId)) {
        const closed = partId.replace(/^lash_smile_/, 'lash_closed_')
        const tile = rects.has(partId) ? partId : rects.has(closed) ? closed : role
        assignments.push({ partId, uv: rects.get(tile) })
      }
  }
  if (ids.size) throw Error('Unpainted rig parts: ' + [...ids].join(', '))
  raw.name = 'Kanadeus'
  const doc = new EditorDocument(raw)
  doc.applyAtlas({
    textures: [{ source: atlas.toDataURL('image/png') }],
    partTextureAssignments: assignments,
  })
  const data = JSON.stringify(doc.toIkiModel())
  const model = loadIkiModel(data)
  const inventory: {
    role: string
    bbox: { x: number; y: number; w: number; h: number }
    alternateFor?: string
  }[] = all.map(({ role, bbox }) => ({ role, bbox }))
  for (const role of ink) {
    const { x, y, w, h } = crops.get(role)
    inventory.push({
      role,
      bbox: { x, y, w, h },
      alternateFor: role.replace(/^lash_(closed|smile)_/, 'lash_'),
    })
  }
  return {
    model,
    data,
    atlas,
    report: {
      canvas: { width, height },
      layers: inventory,
      parts: model.parts.length,
      parameters: model.parameters.map((p) => p.id),
      atlas: [atlas.width, atlas.height],
      lidInk: ink,
      ...reports,
    },
  }
}

export function paintAtlas(sources, crops, makeCanvas, reports) {
  let layout = packAtlas(sources, 3, side)
  if (layout.pageHeight > side) {
    // The normal packer shelves in ID order. A tall braid between two
    // buttons can waste almost an entire shelf. Group by height on retry
    // using temporary sort keys, preserving both resolution and draw order.
    const tall = sources
      .slice()
      .sort((a, b) => b.height - a.height || b.width - a.width || (a.id < b.id ? -1 : 1))
    const keyed = tall.map((item, i) => ({ ...item, id: String(i).padStart(4, '0') }))
    layout = packAtlas(keyed, 3, side)
    for (const p of layout.placements) p.id = tall[Number(p.id)].id
    reports.atlasOrder = 'height'
  }
  if (Math.max(layout.pageWidth, layout.pageHeight) > 4096)
    throw Error('The parts exceed a single 4096 px atlas. Resize all layers together and try again.')
  const atlas = makeCanvas(layout.pageWidth, layout.pageHeight),
    ctx = atlas.getContext('2d'),
    rects = new Map()
  for (const { id, x, y, width, height } of layout.placements) {
    // packAtlas puts three blank pixels after each crop. Share that space
    // across both edges, including the outermost row and column. Matching
    // pixel boundaries keeps each pixel centre on its own texel at 1:1.
    const { img } = crops.get(id)
    if (x + width + 1 >= atlas.width || y + height + 1 >= atlas.height)
      throw Error('Missing atlas margin for ' + id)
    ctx.drawImage(img, x + 1, y + 1)
    rects.set(id, {
      x: (x + 1) / atlas.width,
      y: (y + 1) / atlas.height,
      width: width / atlas.width,
      height: height / atlas.height,
    })
  }
  reports.sampling = 'pixel-edges'
  return { atlas, rects }
}
