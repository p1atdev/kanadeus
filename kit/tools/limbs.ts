type Point = [number, number]
// Authored landmarks in image space (+Y down). Angles in degrees clockwise.
// Use the elbow crease and middle knuckle. Sleeve seams are decoration.
const rad = Math.PI / 180,
  wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])
const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) / rad
const tip = (a, l, d) => [a[0] + l * Math.cos(d * rad), a[1] + l * Math.sin(d * rad)]
const clip = (x: number, [min, max]: Point) => Math.max(min, Math.min(max, x))
function point(a) {
  if (!Array.isArray(a) || a.length !== 2 || !a.every(Number.isFinite))
    throw Error('Use image landmarks [x,y].')
}
export function limb(
  [s, e, w, k]: [Point, Point, Point, Point],
  {
    branch,
    shoulderRange = [-180, 180],
    bendRange = [0, 170],
    palmRange = [-45, 45],
  }: { branch?: -1 | 1; shoulderRange?: Point; bendRange?: Point; palmRange?: Point } = {}
) {
  ;[s, e, w, k].forEach(point)
  const a = dist(s, e),
    b = dist(e, w),
    c = dist(w, k),
    angle = dir(s, e)
  if (Math.min(a, b, c) < 1e-6) throw Error('Check coincident joints.')
  const flex = wrap(dir(e, w) - angle),
    palm = wrap(dir(w, k) - dir(e, w))
  const side = branch ?? Math.sign(flex)
  if (![1, -1].includes(side)) throw Error('Give a straight arm an explicit bend branch (+1 or -1).')
  for (const range of [shoulderRange, bendRange, palmRange])
    if (range.length !== 2 || !range.every(Number.isFinite) || range[0] > range[1])
      throw Error('Check joint limits.')
  if (bendRange[0] < 0 || bendRange[1] > 180) throw Error('Use unsigned bend limits.')
  function solve(target, palmAngle = palm) {
    point(target)
    if (!Number.isFinite(palmAngle)) throw Error('Invalid palm angle.')
    const d = dist(s, target),
      cos = (d * d - a * a - b * b) / (2 * a * b)
    const bend = side * clip(Math.acos(clip(cos, [-1, 1])) / rad, bendRange)
    const offset = Math.atan2(b * Math.sin(bend * rad), a + b * Math.cos(bend * rad)) / rad
    const shoulder = clip(d < 1e-7 ? 0 : wrap(dir(s, target) - angle - offset), shoulderRange)
    const el = tip(s, a, angle + shoulder),
      wr = tip(el, b, angle + shoulder + bend)
    const hand = clip(palmAngle, palmRange),
      end = tip(wr, c, angle + shoulder + bend + hand)
    const error = dist(wr, target)
    return {
      shoulder,
      elbow: wrap(bend - flex),
      wrist: wrap(hand - palm),
      points: [s, el, wr, end],
      error,
      limited: error > 1e-5 || hand !== palmAngle,
      palmAngle: hand,
      bend,
    }
  }
  return { solve, lengths: [a, b, c], flex, palm }
}
