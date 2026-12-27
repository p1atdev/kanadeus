import fs from 'node:fs'
import { nextStage } from '../src/studio.js'
import { savedCommission as commission } from '../src/commission.js'

// A ZIP update lives beside previous assignments. Use the requested folder only.
// The PC library already maintains the root checkpoint for its current ticket.
export function assignmentArgs(role?: string) {
  const args = process.argv.slice(2)
  const order = settings()
  let dir = ''
  let current = order
  if (args[0] === '--update') {
    const folder = args[1] || ''
    if (
      !/^updates\/[a-f0-9]{12}$/.test(folder) ||
      !fs.lstatSync('updates').isDirectory() ||
      !fs.lstatSync(folder).isDirectory()
    )
      throw Error('Use the updates folder named in the current request.')
    dir = folder + '/'
    current = settings(dir + 'commission.json')
    if (
      !fs.lstatSync('reference.png').isFile() ||
      !fs.lstatSync(dir + 'reference.png').isFile() ||
      current.workflow !== order.workflow ||
      current.job !== order.job ||
      current.artwork !== order.artwork ||
      current.frame !== order.frame ||
      !fs.readFileSync('reference.png').equals(fs.readFileSync(dir + 'reference.png'))
    )
      throw Error('This update belongs to a different commission.')
    args.splice(0, 2)
  }
  if (role && current.workflow === 'studio' && (role === 'facial' ? current.facial : current.retouch)) {
    const step = nextStage(current)
    if (step.held || step.done || step.role !== role)
      throw Error(
        'Expected the ' +
          role +
          ' step. For a ZIP brief, pass --update updates/<id> before the other arguments.'
      )
  }
  return { args, order: current, dir }
}

export function settings(file = 'commission.json') {
  if (file === 'commission.json' && !fs.existsSync(file)) return commission()
  const info = fs.lstatSync(file)
  if (!info.isFile() || info.size > 131072) throw Error('Expected a local checkpoint under 128 KB.')
  return commission(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
}
