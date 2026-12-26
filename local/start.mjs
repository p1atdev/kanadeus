// Entry point for the extracted Windows ZIP. The tests also import this module.
import { readFile } from 'node:fs/promises'
import { serve as listen, start } from './server.mjs'
import agentTools from '../dist/agent-tools.json'

const base = import.meta.dirname
const template = await readFile(new URL('./Studio.html', import.meta.url), 'utf8')
const studio = { base, template, agentTools }
export { agentTools }
export const serve = options => listen(studio, options)
if (import.meta.main) await start(studio)
