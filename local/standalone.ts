import path from 'node:path'
import { start } from './server.js'
import agentTools from '../dist/agent-tools.json'
import licenses from '../dist/THIRD-PARTY.txt' with { type: 'text' }
import template from '../dist/Studio.html' with { type: 'text' }

const help = `Kanadeus · studio and commission tools

  kanadeus licenses                       Print third-party notices
  kanadeus [--open]                       Start the local studio
  kanadeus brief [--emit | --check]       Inspect the current commission
  kanadeus rig <layers> <take>            Create a rig from registered PNGs
  kanadeus rig --draw <module> <take>     Run a trusted drawing module
  kanadeus rig --cutout <parts> <take> [module]
  kanadeus cutout <parts> <proof>         Verify a cutout
  kanadeus layers <painting> <layers> <output.layers.json>
  kanadeus refine <rig.iki> <layers | --align> <take>
  kanadeus build <take>                   Rebuild the offline player
  kanadeus review <take> <check> [--reference <png>] [--painting <png>] [--crop x,y,w,h] [--previous <check>]
  kanadeus watch <check> <output> [scene]
  kanadeus pass <physics | animator | facial> <rig.iki> <module> <take> [finish.json]
  kanadeus faces <rig.iki> <check> <votes.json> ...
  kanadeus retouch <finish.json> <reference> <before> <after> <proof> [x,y,w,h]
  kanadeus handoff <reply.json> <next.json> [checkpoint.json]
  kanadeus begin <ticket>
  kanadeus status <ticket> <message> [--phase <phase>] [--preview <file>]
  kanadeus pause <ticket> <message>
  kanadeus finish <ticket> <reply.json | painting.layers.json rig.iki>

Run tools from the work folder. Drawing and pass modules execute local code.
Review and watch need Chrome or Edge. Set KANADEUS_BROWSER for a custom executable.`

async function main() {
  const command = process.argv[2]
  if (!command || command === '--open') {
    await start({
      base: path.dirname(process.execPath),
      executable: process.execPath,
      template,
      agentTools,
    })
    return
  }
  if (command === 'licenses')
    return console.log(agentTools.NOTICE, agentTools.LICENSE, agentTools['IKI-LICENSE.txt'], licenses)
  if (['help', '--help', '-h'].includes(command)) return console.log(help)
  if (['begin', 'status', 'pause', 'finish'].includes(command)) {
    await import('./worker/studio.js')
    return
  }
  // Tool modules parse argv as standalone scripts. Import only the selected tool.
  process.argv.splice(2, 1)
  switch (command) {
    case 'brief':
      return import('../kit/tools/brief.js')
    case 'rig':
      return import('../kit/tools/rig.js')
    case 'build':
      return (await import('../kit/tools/bundle.js')).buildPlayer()
    case 'cutout':
      return (await import('../kit/tools/cutout.js')).buildCutout()
    case 'layers':
      return import('../kit/tools/layers.js')
    case 'refine':
      return import('../kit/tools/refine.js')
    case 'review':
      return import('../kit/tools/review.js')
    case 'watch':
      return import('../kit/tools/watch.js')
    case 'pass':
      return import('../kit/tools/pass.js')
    case 'faces':
      return import('../kit/tools/faces.js')
    case 'retouch':
      return import('../kit/tools/retouch.js')
    case 'handoff':
      return import('../kit/tools/handoff.js')
    default:
      throw Error('Unknown command ' + command + '. Run kanadeus --help.')
  }
}
await main()
