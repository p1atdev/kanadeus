// Prepare the studio, work folder templates and offline player scripts.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { browserScript } from './browser.js'

process.chdir(path.resolve(import.meta.dirname, '..'))
const read = (file: string) => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
fs.mkdirSync('dist', { recursive: true })
const licenses = [
  '@napi-rs/canvas/LICENSE',
  'playwright-core/LICENSE',
  'playwright-core/NOTICE',
  'playwright-core/ThirdPartyNotices.txt',
  'playwright-core/lib/utilsBundle.js.LICENSE',
  'playwright-core/lib/serverRegistry.js.LICENSE',
  'playwright-core/lib/webp_codec.LICENSE',
]
  .map((file) => file + '\n' + read('node_modules/' + file))
  .join('\n\n')
fs.writeFileSync('dist/THIRD-PARTY.txt', licenses)
const starter: Record<string, string> = {}
for (const file of JSON.parse(read('kit/files.json'))) {
  assert.ok(/^[a-zA-Z0-9_./-]+$/.test(file) && !file.startsWith('/') && !file.includes('..'), file)
  const key = file.replace(/\.in$/, '')
  assert.ok(!Object.hasOwn(starter, key), 'Duplicate kit file ' + key)
  starter[key] = read('kit/' + file)
}
const notices = ['LICENSE', 'NOTICE', 'IKI-LICENSE.txt']
for (const file of notices) starter[file] = read(file)

// These players can travel without the work folder. Their bundlers add Iki's MIT text.
const credits = '\n<!--\n' + starter.NOTICE + '\n' + starter.LICENSE + '\n-->\n'
const players = {
  web: await browserScript('kit/src/web.ts'),
  playback: await browserScript('kit/src/playback.ts'),
  review: await browserScript('kit/src/review-player.ts'),
  page: read('kit/src/page.html') + credits,
  playbackPage: read('kit/src/playback.html') + credits,
  license: read('node_modules/@ikijs/engine/LICENSE'),
}
fs.writeFileSync('dist/players.json', JSON.stringify(players))
const local = {
  ...starter,
  'START.md': read('kit/LOCAL.md'),
}
assert.ok(
  starter['README.md'].startsWith(starter['START.md']),
  'Keep the setup section of kit/README.md in sync with kit/START.md'
)
local['README.md'] = local['START.md'] + starter['README.md'].slice(starter['START.md'].length)

const data = (file: string, kind: string) =>
  'data:' + kind + ';base64,' + fs.readFileSync('media/' + file, 'base64')
const lesson = { poster: data('portrait.jpg', 'image/jpeg'), film: data('lesson.mp4', 'video/mp4') }
fs.writeFileSync('dist/agent-tools.json', JSON.stringify(local))
const script = await browserScript('src/studio.ts')
const embedded = JSON.stringify({ starter, lesson }).replaceAll('<', '\\u003c')
let html = read('src/index.html')
for (const [marker, body] of [
  ['<!--commission-->', read('src/intake.html')],
  ['<!--handoff-->', read('docs/commission.svg')],
  ['/*styles*/', read('src/desk.css') + read('src/lesson.css') + read('src/intake.css')],
  [
    '<!--app-->',
    '<script id="resources" type="application/json">' +
      embedded +
      '</script>\n<script>' +
      script.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  ],
]) {
  assert.equal(html.split(marker).length, 2, 'Expected exactly one ' + marker + ' in src/index.html')
  html = html.replace(marker, () => body)
}
const artwork = read('ARTWORK.md')
html += credits + '\n<!--\n' + starter['IKI-LICENSE.txt'] + '\n' + artwork + '\n-->\n'

fs.writeFileSync('dist/Studio.html', html)
