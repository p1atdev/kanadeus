import { poseLinks } from '../src/links.js'
import { browserScript } from './browser.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const repo = fileURLToPath(new URL('../', import.meta.url))
export async function pack(dir, modelText, title) {
  const script = await browserScript(path.join(repo, 'src/web.js'))
  const html = fs.readFileSync(path.join(repo, 'src/page.html'), 'utf8')
  const file = path.join(dir, 'finish.json')
  const links = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')).links ?? []) : []
  poseLinks(JSON.parse(modelText), links)
  const js =
    'const initial=' + JSON.stringify({ title, data: modelText, links }) + ';\n' + script
  const copyright = fs.readFileSync(path.join(repo, 'node_modules/@ikijs/engine/LICENSE'), 'utf8')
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
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2] || 'out'
  const file = fs.readdirSync(folder).find((s) => s.endsWith('.iki'))
  if (!file) throw Error('Run the rig command first.')
  await pack(folder, fs.readFileSync(path.join(folder, file), 'utf8'), file.slice(0, -4))
}
