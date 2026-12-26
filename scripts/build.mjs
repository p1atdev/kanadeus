// Build the Windows distribution from this checkout. Only named inputs are shipped.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { browserScript } from '../kit/tools/browser.mjs'
import { zipFiles } from '../src/handoff.js'

process.chdir(path.resolve(import.meta.dirname, '..'))
const read = (file) => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
const json = (file) => JSON.parse(read(file))
const pretty = (value) => JSON.stringify(value, null, 2) + '\n'
const text = (body) => Buffer.from(body.replaceAll('\n', '\r\n'))
const sha = (data) => createHash('sha256').update(data).digest('hex')
const output = 'dist/windows'
fs.mkdirSync(output, { recursive: true })

// Share the locked dependencies between the studio and exported work folders.
const pkg = json('package.json')
const lock = Bun.JSONC.parse(read('bun.lock'))
const identity = { name: 'kanadeus-kit', version: pkg.version }
lock.workspaces[''].name = identity.name
const starter = {}
for (const file of json('kit/files.json')) {
  assert.ok(/^[a-zA-Z0-9_./-]+$/.test(file) && !file.startsWith('/') && !file.includes('..'), file)
  const key = file.replace(/\.in$/, '')
  assert.ok(!Object.hasOwn(starter, key), 'Duplicate kit file ' + key)
  starter[key] = read('kit/' + file)
}
starter['package.json'] = pretty({
  ...identity,
  license: pkg.license,
  private: true,
  type: 'module',
  packageManager: pkg.packageManager,
  engines: pkg.engines,
  scripts: json('kit/scripts.json'),
  dependencies: pkg.dependencies,
  devDependencies: pkg.devDependencies,
})
starter['bun.lock'] = pretty(lock)
const notices = ['LICENSE', 'NOTICE', 'IKI-LICENSE.txt']
for (const file of notices) starter[file] = read(file)

// These players can travel without the work folder. Their bundlers add Iki's MIT text.
const credits = '\n<!--\n' + starter.NOTICE + '\n' + starter.LICENSE + '\n-->\n'
for (const page of ['src/page.html', 'src/playback.html']) starter[page] += credits
const local = {
  ...starter,
  'studio.mjs': read('local/worker/studio.mjs'),
  'write.mjs': read('local/worker/write.mjs'),
  'START.md': read('kit/LOCAL.md'),
}
assert.ok(
  starter['README.md'].startsWith(starter['START.md']),
  'Keep the setup section of kit/README.md in sync with kit/START.md'
)
local['README.md'] = local['START.md'] + starter['README.md'].slice(starter['START.md'].length)

const data = (file, kind) => 'data:' + kind + ';base64,' + fs.readFileSync('media/' + file, 'base64')
const lesson = { poster: data('portrait.jpg', 'image/jpeg'), film: data('lesson.mp4', 'video/mp4') }
fs.writeFileSync('dist/agent-tools.json', JSON.stringify(local))
const { outputs } = await Bun.build({
  entrypoints: ['local/start.mjs'],
  target: 'bun',
  minify: true,
})
assert.equal(outputs.length, 1)
const server = await outputs[0].text()
const script = await browserScript('src/studio.js')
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

const entries = [
  ['Studio.html', Buffer.from(html)],
  ['start.mjs', Buffer.from(server)],
  ['Start Kanadeus.cmd', text(read('windows/Start Kanadeus.cmd'))],
  ['START HERE.txt', text(read('windows/START HERE.txt'))],
  ...notices.map((file) => [file, text(starter[file])]),
  ['ARTWORK.md', text(artwork)],
]
for (const [name, bytes] of entries) fs.writeFileSync(path.join(output, name), bytes)
// The zip writer records the local calendar date. A constant date gives stable bytes.
const zip = Buffer.from(await zipFiles(entries, new Date(2026, 11, 19)).arrayBuffer())
// The public tag omits patch zero and the beta build number.
const tag = pkg.version.replace(/^(\d+\.\d+)\.0-beta\.\d+$/, '$1-beta')
const filename = 'Kanadeus-v' + tag + '-Windows.zip'
fs.writeFileSync('dist/' + filename, zip)
fs.writeFileSync('dist/' + filename + '.sha256', sha(zip) + '  ' + filename + '\n')
console.log(filename, zip.length + ' bytes', sha(zip))
