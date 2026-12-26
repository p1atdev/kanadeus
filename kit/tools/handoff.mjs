// The client or their own orchestrator can advance a studio job without a browser.
import fs from 'node:fs'
import path from 'node:path'
import { settings } from './settings.mjs'
import { handoff, nextStage, roles } from '../src/studio.js'

const [reply, output, checkpoint] = process.argv.slice(2)
if (!reply || !output || !output.endsWith('.json'))
  throw Error('Use bun run handoff reply.json next.json [checkpoint.json]')
const job = settings(checkpoint)
if (job.workflow !== 'studio') throw Error('Start a Studio job first.')
const stat = fs.lstatSync(reply)
if (!stat.isFile() || stat.size > 131072) throw Error('Expected a JSON reply under 128 KB.')
const next = handoff(job, JSON.parse(fs.readFileSync(reply, 'utf8').replace(/^\uFEFF/, '')))
for (const file of next.history.at(-1).evidence) {
  let location = process.cwd()
  for (const segment of file.split('/')) {
    location = path.join(location, segment)
    if (fs.lstatSync(location).isSymbolicLink())
      throw Error('Use ordinary files in the kit for evidence.')
  }
  const stat = fs.statSync(location)
  if (!stat.isFile() || !stat.size) throw Error('Missing or empty evidence file ' + file)
}
import { checkRetouch } from './stack-proof.mjs'
import { checkPass } from './pass-check.mjs'
checkRetouch(job, next.history.at(-1))
checkPass(job, next.history.at(-1))
fs.writeFileSync(output, JSON.stringify(next, null, 2) + '\n', { flag: 'wx' })
const { done, held, role } = nextStage(next)
console.log(
  held ? 'On hold for client review.' : done ? 'Delivery recorded.' : 'Next role · ' + roles[role].title
)
console.log('Checkpoint saved in', output)
