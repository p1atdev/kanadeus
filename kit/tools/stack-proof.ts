// Same identity as the desk's proofHash, independent of indentation or filenames.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import path from 'node:path'
const digest = (value) => createHash('sha256').update(value).digest('hex')
export const referenceId = (png) => digest('data:image/png;base64,' + png.toString('base64'))
export function readStack(file) {
  const { format, painting, layers } = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (
    format !== 'kanadeus-layers-1' ||
    !painting?.startsWith('data:image/png;base64,') ||
    !Array.isArray(layers) ||
    !layers.length
  )
    throw Error('Use a painting exported by kanadeus layers.')
  return { painting, layers, id: digest(JSON.stringify([painting, layers])) }
}
export function checkRetouch(order, reply, selected?: string) {
  if (reply.role !== 'retoucher') return
  const [stack, reportPath] = reply.evidence
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'))
  const original = order.history.findLast((t) => t.role === 'artist' || t.role === 'retoucher')
  const before = readStack(selected ?? original.evidence[0]),
    after = readStack(stack)
  const proof = {
    reference: referenceId(fs.readFileSync('reference.png')),
    before: before.id,
    after: after.id,
    registration: report.registration,
    crops: report.crops.map(({ label, box, changed }) => ({ label, box, changed })),
  }
  if (!isDeepStrictEqual(proof, reply.proof) || !isDeepStrictEqual(proof, report.proof))
    throw Error(
      'The retouch evidence belongs to different files. Compare the current reference and both stacks again.'
    )
  for (const [i, crop] of report.crops.entries()) {
    const name = String(i + 1).padStart(2, '0') + '.png'
    const stat = fs.lstatSync(path.join(path.dirname(reportPath), name))
    if (crop.file !== name || !stat.isFile() || !stat.size) throw Error('Missing retouch sheet ' + name)
  }
}
