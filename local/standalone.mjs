import path from 'node:path'
import { start } from './server.mjs'
import agentTools from '../dist/agent-tools.json'
import template from '../dist/windows/Studio.html' with { type: 'text' }

// Compiled modules live in Bun's virtual filesystem. Keep projects beside the real executable.
await start({ base: path.dirname(process.execPath), template, agentTools })
