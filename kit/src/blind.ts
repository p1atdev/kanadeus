import type { FaceVote, FaceProof } from './types.js'
import type { IkiModel } from '@ikijs/format'
// Shared by saved projects, the desk and the worker. Recompute the result from
// the original reads. Repeated guesses and "?" are valid and never get a free hit.
const hash = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
const label = (s) => typeof s === 'string' && s.trim() && s.length <= 120 && !/[\r\n]/.test(s)
export function faceLabels(model: IkiModel) {
  const labels = ['Rest', ...(model.expressions ?? []).slice(0, 16).map((e) => e.id)]
  if (
    labels.length < 2 ||
    !labels.every(label) ||
    labels.includes('?') ||
    new Set(labels.map((s) => s.toLowerCase())).size !== labels.length
  )
    throw Error(
      'Give each expression a distinct name. Reserve Rest for neutral and ? for an unclear read.'
    )
  return labels.sort()
}
export function checkVotes(labels: string[], sheet: string, votes: FaceVote[]) {
  if (!Array.isArray(votes) || !votes.length || votes.length > 3)
    throw Error('Return one to three independent blind reads.')
  const readers = new Set()
  return votes.map((v) => {
    if (
      !v ||
      v.sheet !== sheet ||
      !label(v.reader) ||
      !label(v.observation) ||
      readers.has(v.reader.trim().toLowerCase()) ||
      !Array.isArray(v.guesses) ||
      v.guesses.length !== labels.length ||
      !v.guesses.every((g) => g === '?' || labels.includes(g))
    )
      throw Error(
        'Use a fresh reader for this blind sheet. Supply a reader name, a short observation and one guess per portrait.'
      )
    readers.add(v.reader.trim().toLowerCase())
    return { sheet, reader: v.reader, guesses: v.guesses, observation: v.observation }
  })
}
export function blindProof(proof, model?: IkiModel, digest?: string): FaceProof {
  const { key, sheet, rig, votes } = proof ?? {}
  if (
    !hash(rig) ||
    !hash(sheet) ||
    !Array.isArray(key) ||
    key.length < 2 ||
    key.length > 17 ||
    !key.includes('Rest') ||
    !key.every(label) ||
    key.includes('?') ||
    new Set(key.map((s) => s.toLowerCase())).size !== key.length
  )
    throw Error('Run kanadeus faces with the locked blind expression votes before handing off.')
  if (model && (digest !== rig || JSON.stringify([...key].sort()) !== JSON.stringify(faceLabels(model))))
    throw Error('The blind read belongs to a different rig or expression set. Review this exact file.')
  return { rig, sheet, key, votes: checkVotes(key, sheet, votes) }
}
export function faceScores({ key, votes }: FaceProof) {
  return votes.map(({ reader, guesses }) => {
    const rest =
      guesses[key.indexOf('Rest')] === 'Rest' && guesses.filter((g) => g === 'Rest').length === 1
    const total = key.length - 1
    const hits = key.filter((id, i) => id !== 'Rest' && guesses[i] === id).length
    const misses = key.flatMap((id, i) => (id === guesses[i] ? [] : [id + ' → ' + guesses[i]]))
    return { reader, hits, total, rest, misses, onTarget: rest && hits >= Math.ceil(total * 0.8) }
  })
}
export function faceSummary(proof: FaceProof) {
  return faceScores(proof)
    .map(
      ({ reader, hits, total, rest, misses, onTarget }) =>
        reader +
        ' · ' +
        hits +
        '/' +
        total +
        ' expressions · rest ' +
        (rest ? 'clear' : 'unclear') +
        (onTarget ? '' : ' · below target') +
        (misses.length ? ' · ' + misses.join(', ') : '')
    )
    .join('\n')
}
