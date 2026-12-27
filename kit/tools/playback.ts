import players from '../../dist/players.json'
import fs from 'node:fs'
import path from 'node:path'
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
  const script = players.playback
  const html = players.playbackPage
  const data = JSON.stringify({ source, config }).replaceAll('<', '\\u003c')
  const code = script.replace(/<\/script/gi, '<\\/script')
  const tag = '<script>const reviewData=' + data + ';\n' + code + '</script>'
  const license = players.license
  fs.writeFileSync(
    path.join(out, 'playback.html'),
    html.replace('<!--player-->', () => tag) + '\n<!-- Iki engine and format\n' + license + '\n-->'
  )
}
