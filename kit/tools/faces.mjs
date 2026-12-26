// The artist collects one to three independent reads before seeing the score.
import fs from 'node:fs'
import path from 'node:path'
import { faceLabels, checkVotes, faceSummary } from '../src/blind.js'
import { digest, read, write, verifyRead } from './face-proof.mjs'
import { readRig } from './pass-check.mjs'
import { assignmentArgs } from './settings.mjs'
import { nextStage, handoff } from '../src/studio.js'

const { args, order } = assignmentArgs('facial')
const [file, out, ...inputs] = args
if (!file?.endsWith('.iki') || !out || !inputs.length)
  throw Error(
    'bun tools/faces.mjs take/character.iki review-folder vote-1.json [vote-2.json] [vote-3.json]'
  )
const model = readRig(file)
const relative = (name) => path.relative(process.cwd(), name).split(path.sep).join('/')
if (
  relative(out)
    .split('/')
    .some((part) => !part || part === '..' || /[\\:]/.test(part))
)
  throw Error('Use a review folder inside the kit.')
const evidence = [
  file,
  ...['report.json', '17-faces.png', 'locked-votes.json'].map((name) => relative(path.join(out, name))),
]
const [, reportFile, image, locked] = evidence
const sheet = digest(image)
const votes = checkVotes(faceLabels(model), sheet, inputs.map(read))
// A wrong selection must not consume a valid ballot. Check only identity here.
const report = read(reportFile)
if (report.sha256 !== digest(file) || report.audition?.sheet !== sheet)
  throw Error('Choose the same model and sheet used to render this report.')
// Exclusive creation prevents replacing a read after learning the key.
if (fs.existsSync(locked))
  throw Error(
    'These votes were already locked. Keep this read and run a fresh review for a new assessment.'
  )
write(locked, votes)
const proof = verifyRead(model, evidence)
const summary = faceSummary(proof)
write(path.join(out, 'scores.json'), { summary, proof })
console.log(summary)
if (order.workflow === 'studio' && nextStage(order).role === 'facial') {
  const { turn, role } = nextStage(order)
  const reply = { job: order.job, turn, role, outcome: 'ready', notes: 'Draft', evidence, proof }
  handoff(order, reply)
  reply.notes = 'Replace with findings and what the next person should check.'
  write(path.join(out, 'reply.json'), reply)
  console.log(
    'Review the misses, complete reply.json and add the source and player. Retest any correction on a fresh sheet.'
  )
}
