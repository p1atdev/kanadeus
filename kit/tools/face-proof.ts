import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { blindProof, faceLabels } from '../src/blind.js'

export const digest = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
export const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
export const write = (file, data) =>
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })

// Run immediately after rendering. Only reader/ leaves the artist's desk.
export function prepareReader(out, model, report) {
  if (!model.expressions?.length) return
  const dir = path.join(out, 'reader'),
    image = path.join(dir, 'portraits.png')
  const labels = faceLabels(model)
  fs.mkdirSync(dir)
  fs.copyFileSync(path.join(out, '17-faces.png'), image, fs.constants.COPYFILE_EXCL)
  const sheet = (report.audition.sheet = digest(image))
  write(path.join(dir, 'vote.json'), {
    instructions:
      'Look only at portraits.png. Read left to right, top to bottom. Fill reader with a short alias. For each portrait type the closest label in guesses. Rest means neutral. Repeat labels freely or use ? for unclear. Describe a confusing pair or the strongest cue in observation (120 characters). Return the completed JSON without opening other files.',
    labels,
    sheet,
    reader: '',
    guesses: labels.map(() => ''),
    observation: '',
  })
}

// Re-read the files at acceptance. The key and model hash belong to the
// rendered report, never to the reader. Ignore any claimed totals.
export function verifyRead(
  model,
  [file, reportFile, sheetFile, lockFile]: string[],
  expected?: unknown
) {
  const report = read(reportFile)
  const sheet = digest(sheetFile)
  if (sheet !== report.audition?.sheet) throw Error('The blind sheet changed since rendering.')
  const proof = blindProof(
    { rig: report.sha256, sheet, key: report.audition.faces, votes: read(lockFile) },
    model,
    digest(file)
  )
  if (expected && !isDeepStrictEqual(proof, expected))
    throw Error('The blind proof differs from the report or locked votes.')
  return proof
}
