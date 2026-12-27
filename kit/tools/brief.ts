import fs from 'node:fs'
import { request } from '../src/commission.js'
import { assignmentArgs } from './settings.js'
const { args, order: c, dir } = assignmentArgs()
const mode = args[0] || '--preview'
if (!dir && !fs.existsSync('session.json') && fs.existsSync('updates'))
  throw Error('Choose the update in your request with kanadeus brief --update updates/<id>.')
const prompt = [
  dir ? fs.readFileSync(dir + 'brief.txt', 'utf8') : request(c),
  !dir &&
    fs.existsSync('brief.txt') &&
    'Read brief.txt and START.md in this folder for any attached guides, revision details and client notes. Use the current commission.json for the assignment.',
  c.workflow === 'one-shot' && fs.readFileSync('RUN.md', 'utf8'),
]
  .filter(Boolean)
  .join('\n\n')
if (mode === '--preview') {
  console.log(prompt)
  console.log('Preview only. Use the current request from Kanadeus in your coding agent.')
}
if (mode === '--emit') console.log(prompt)
if (mode === '--check') {
  const src = dir + 'reference.png'
  if (!fs.existsSync(src) || !fs.lstatSync(src).isFile())
    throw Error('Place your own reference.png in the kit folder first.')
  const f = fs.openSync(src, 'r'),
    sig = Buffer.alloc(8)
  try {
    fs.readSync(f, sig, 0, 8, 0)
  } finally {
    fs.closeSync(f)
  }
  if (sig.toString('hex') !== '89504e470d0a1a0a') throw Error('The reference must be a PNG.')
}
