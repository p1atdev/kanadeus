import type { IkiModel } from '@ikijs/format'
import type { Pose } from './types.js'

export type Link = [input: string, output: string, pairs: [number, number][]]

// Declarative links for isolated slider checks. Only the embedded rig owns them.
export function poseLinks(model: IkiModel, links: Link[] = []) {
  const params = new Set(model.parameters.map((p) => p.id))
  if (!Array.isArray(links) || links.length > 64) throw Error('Check finish.json links.')
  for (const [input, output, pairs] of links) {
    if (
      ![input, output].every(
        (k) => typeof k === 'string' && /^[a-zA-Z][a-zA-Z0-9_]*$/.test(k) && params.has('Param' + k)
      ) ||
      !Array.isArray(pairs) ||
      pairs.length < 2 ||
      !pairs.every(
        (p, i) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every(Number.isFinite) &&
          (!i || p[0] > pairs[i - 1][0])
      )
    )
      throw Error('Invalid control link in finish.json.')
  }
  return (values: Pose) => {
    const v = { ...values }
    for (const [input, output, pairs] of links) {
      if (!Object.hasOwn(v, input) || Object.hasOwn(v, output)) continue
      const value = v[input],
        i = pairs.findIndex(([k]) => k >= value)
      if (i <= 0) v[output] = pairs.at(i)[1]
      else {
        const [a, b] = pairs[i - 1],
          [x, y] = pairs[i]
        v[output] = b + ((y - b) * (value - a)) / (x - a)
      }
    }
    return v
  }
}
