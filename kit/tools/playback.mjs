import { browserScript } from './browser.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const repo = fileURLToPath(new URL('../', import.meta.url))
export async function playback(out, source, settings) {
  const { scene, links, head, followThrough, cloth, contact, soles } = settings
  const config = {
    scene,
    links,
    head,
    followThrough,
    cloth,
    contact,
    soles,
    viewHeight: settings.viewHeight ?? 480,
  }
  const script = await browserScript(path.join(repo, 'src/playback.js'))
  const html = fs.readFileSync(path.join(repo, 'src/playback.html'), 'utf8')
  const data = JSON.stringify({ source, config }).replaceAll('<', '\\u003c')
  const code = script.replace(/<\/script/gi, '<\\/script')
  const tag = '<script>const reviewData=' + data + ';\n' + code + '</script>'
  const license = fs.readFileSync(path.join(repo, 'node_modules/@ikijs/engine/LICENSE'), 'utf8')
  fs.writeFileSync(
    path.join(out, 'playback.html'),
    html.replace('<!--player-->', () => tag) + '\n<!-- Iki engine and format\n' + license + '\n-->'
  )
}
