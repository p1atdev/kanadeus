import { poseLinks } from '../src/links.js'
import players from '../../dist/players.json'
import fs from 'node:fs'
import path from 'node:path'
export async function pack(dir: string, modelText: string, title: string) {
  const script = players.web
  const html = players.page
  const file = path.join(dir, 'finish.json')
  const links = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')).links ?? []) : []
  poseLinks(JSON.parse(modelText), links)
  const js = 'const initial=' + JSON.stringify({ title, data: modelText, links }) + ';\n' + script
  const copyright = players.license
  const final =
    html.replace(
      '<!--viewer-->',
      () => '<script>' + js.replace(/<\\?\/script/gi, '<\\/script') + '</script>'
    ) +
    '\n<!-- Iki engine, editor and format\n' +
    copyright +
    '\n-->'
  fs.writeFileSync(path.join(dir, 'index.html'), final)
}
export async function buildPlayer() {
  const folder = process.argv[2] || 'out'
  const file = fs.readdirSync(folder).find((s) => s.endsWith('.iki'))
  if (!file) throw Error('Run the rig command first.')
  await pack(folder, fs.readFileSync(path.join(folder, file), 'utf8'), file.slice(0, -4))
}
