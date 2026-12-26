// Exercise only the copied executable, with no runtime or tools on PATH.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { initial, orderFrom, digest } from '../src/project.js'

const name = process.platform === 'win32' ? 'kanadeus.exe' : 'kanadeus'
const temp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'Kanadeus test ')))
const bin = path.join(temp, name)
const cwd = path.join(temp, 'working directory')
let child
try {
  await fs.copyFile(path.resolve('dist', name), bin)
  await fs.mkdir(cwd)
  const env = { ...process.env, PATH: cwd, KANADEUS_PORT: '0', KANADEUS_NO_OPEN: '1' }
  delete env.KANADEUS_HOME
  child = Bun.spawn([bin], { cwd, env, stdout: 'pipe', stderr: 'inherit' })
  const timeout = setTimeout(() => child.kill(), 15000)
  let address
  try {
    let log = ''
    for await (const chunk of child.stdout) {
      log += new TextDecoder().decode(chunk)
      address = log.match(/ready at (http:\/\/127\.0\.0\.1:\d+\/)/)?.[1]
      if (address) break
    }
    assert.ok(address, 'The standalone server did not start')
  } finally {
    clearTimeout(timeout)
  }
  const page = await (await fetch(address)).text()
  const meta = page.match(/<meta name="kanadeus-local" content="([a-f0-9]{64})">/)
  assert.ok(meta)
  const offline = await fs.readFile('dist/windows/Studio.html', 'utf8')
  assert.ok(page === offline.replace('<head>', '<head>' + meta[0])
    .replace('connect-src data:', "connect-src 'self' data:"), 'Unexpected embedded studio')
  async function api(operation, body) {
    const result = await fetch(address + 'api/' + operation, {
      method: 'POST',
      headers: { origin: new URL(address).origin, 'content-type': 'application/json', 'x-kanadeus': meta[1] },
      body: JSON.stringify(body),
    })
    const value = await result.json()
    assert.ok(result.ok, value.error)
    return value
  }
  const job = initial()
  const id = crypto.randomUUID()
  const data = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  job.source = { name: 'pixel.png', kind: 'original', id: await digest(data) }
  job.order = orderFrom(job.fields)
  const uploads = { [job.source.id]: { data } }
  const { version } = await api('save', { id, title: 'Pixel', job, uploads, version: 0 })
  const { folder, request, differences } = await api('request', { id, version, text: 'Test' })
  assert.equal(folder, path.join(temp, 'library', id, 'work'))
  assert.match(request, /run bun studio\.mjs begin/)
  assert.deepEqual(differences, [])
  const tools = JSON.parse(await fs.readFile('dist/agent-tools.json', 'utf8'))
  for (const [file, content] of Object.entries(tools))
    assert.equal(await fs.readFile(path.join(folder, file), 'utf8'), content, file)
  assert.deepEqual(await fs.readdir(cwd), [])
  console.log('PASS · standalone studio, embedded resources and writable library beside the executable')
} finally {
  if (child) {
    child.kill()
    await child.exited
  }
  await fs.rm(temp, { recursive: true, force: true })
}
