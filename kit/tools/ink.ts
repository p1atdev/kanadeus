type Station = [x: number, y: number, width: number]

// Author an open stroke as [x, y, full width in artboard pixels] stations.
// Follow the reference at the root, pressure change, crossing and release.
export function outline(points: Station[], steps = 8) {
  if (
    !Array.isArray(points) ||
    points.length < 2 ||
    !Number.isInteger(steps) ||
    steps < 1 ||
    steps > 128
  )
    throw Error('Choose two or more ink stations and a positive sample count up to 128.')
  for (const p of points)
    if (p.length !== 3 || !p.every(Number.isFinite) || p[2] < 0)
      throw Error('Each station needs x, y and a nonnegative width.')
  const line: Station[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const b = points[i],
      c = points[i + 1],
      a = points[i - 1] ?? b,
      d = points[i + 2] ?? c
    if (b[0] === c[0] && b[1] === c[1]) throw Error('Remove coincident stations.')
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        u = t * t * (3 - 2 * t)
      const xy = [0, 1].map(
        (k) =>
          b[k] + (c[k] - b[k]) * u + 0.5 * t * (1 - t) * ((1 - t) * (c[k] - a[k]) - t * (d[k] - b[k]))
      )
      line.push([xy[0], xy[1], (b[2] + (c[2] - b[2]) * u) / 2])
    }
  }
  const [x, y, w] = points.at(-1)
  line.push([x, y, w / 2])
  const edge = (sign: number) =>
    line.map<[number, number]>(([x, y, r], i) => {
      const a = line[i - 1] ?? line[i],
        b = line[i + 1] ?? line[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        k = (sign * r) / (Math.hypot(dx, dy) || 1)
      return [x - dy * k, y + dx * k]
    })
  return [...edge(1), ...edge(-1).reverse()]
}
export function ink(
  g: Pick<
    CanvasRenderingContext2D,
    'save' | 'restore' | 'beginPath' | 'moveTo' | 'lineTo' | 'closePath' | 'fill'
  > & { fillStyle: string },
  color: string,
  points: Station[],
  steps?: number
) {
  const [head, ...rest] = outline(points, steps)
  g.save()
  g.fillStyle = color
  g.beginPath()
  g.moveTo(...head)
  for (const p of rest) g.lineTo(...p)
  g.closePath()
  g.fill()
  g.restore()
}
