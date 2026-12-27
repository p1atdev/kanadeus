import { createHash } from 'node:crypto'
import { createCanvas } from '@napi-rs/canvas'

// Ignore only texture storage and sampling. Include draw order, vertices,
// keys, expressions, springs and timing in the identity of a performance.
export function rigDigest(model) {
  const { textures: _textures, parts, ...rest } = model
  const geometry = parts.map(({ texture: _texture, mesh, ...part }) => {
    const { uvs: _uvs, ...shape } = mesh
    return { ...part, mesh: shape }
  })
  return createHash('sha256')
    .update(JSON.stringify({ ...rest, parts: geometry }))
    .digest('hex')
}

export function checkInk(model, painting, rest, boxes, sheet) {
  const { width: w, height: h } = rest
  const native = model.canvas.width === w && model.canvas.height === h
  // Keep the full check for refinement. A display name alone cannot change a performance.
  const performance = rigDigest({ ...model, name: undefined })
  const info: {
    rig: string
    performance: string
    native: boolean
    size: number[]
    lids: Record<string, string>
    meanAbsRGB?: Record<string, number>
    sameRig?: boolean | null
  } = { rig: rigDigest(model), performance, native, size: [w, h], lids: {} }
  const tiles = new Map(model.parts.map((p) => [p.id, JSON.stringify(p.texture)]))
  for (const side of ['L', 'R'])
    for (const mode of ['closed', 'smile']) {
      const id = 'lash_' + mode + '_' + side
      if (tiles.has(id))
        info.lids[id] = tiles.get(id) === tiles.get('lash_' + side) ? 'shares open ink' : 'separate ink'
    }
  if (!painting) return info
  const items = []
  info.meanAbsRGB = {}
  for (const ground of ['#ebeeef', '#232332']) {
    function flatten(image) {
      const canvas = createCanvas(w, h),
        g = canvas.getContext('2d')
      g.fillStyle = ground
      g.fillRect(0, 0, w, h)
      g.drawImage(image, 0, 0, w, h)
      return canvas
    }
    const a = flatten(painting),
      b = flatten(rest)
    const pixels = (c) => c.getContext('2d').getImageData(0, 0, w, h).data
    const x = pixels(a),
      y = pixels(b)
    let sum = 0
    for (let i = 0; i < x.length; i += 4) for (let j = i; j < i + 3; j++) sum += Math.abs(x[j] - y[j])
    info.meanAbsRGB[ground] = +(sum / (w * h * 3)).toFixed(4)
    for (const [label, box] of boxes) {
      items.push(
        { label: label + ' / painting', image: a, box },
        { label: label + ' / rest', image: b, box }
      )
    }
  }
  sheet(
    '00-ink',
    'Painting and export on light and dark · ' + w + ' × ' + h + (native ? ' · native' : ' · scaled'),
    items,
    boxes.length * 2,
    354,
    270
  )
  return info
}
