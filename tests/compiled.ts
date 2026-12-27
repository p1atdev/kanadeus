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
  const env: NodeJS.ProcessEnv = { ...process.env, PATH: cwd, KANADEUS_PORT: '0', KANADEUS_NO_OPEN: '1' }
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
  const offline = await fs.readFile('dist/Studio.html', 'utf8')
  assert.ok(
    page ===
      offline
        .replace('<head>', '<head>' + meta[0])
        .replace('connect-src data:', "connect-src 'self' data:"),
    'Unexpected embedded studio'
  )
  async function api(operation, body) {
    const result = await fetch(address + 'api/' + operation, {
      method: 'POST',
      headers: {
        origin: new URL(address).origin,
        'content-type': 'application/json',
        'x-kanadeus': meta[1],
      },
      body: JSON.stringify(body),
    })
    const value = await result.json()
    assert.ok(result.ok, value.error)
    return value
  }
  const draft = initial()
  const id = crypto.randomUUID()
  const data =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const job = {
    ...draft,
    source: { name: 'pixel.png', kind: 'original', id: await digest(data) },
    order: orderFrom(draft.fields),
  }
  const uploads = { [job.source.id]: { data } }
  const { version } = await api('save', { id, title: 'Pixel', job, uploads, version: 0 })
  const { folder, request, differences } = await api('request', { id, version, text: 'Test' })
  assert.equal(folder, path.join(temp, 'library', id, 'work'))
  assert.ok(request.includes(bin))
  assert.doesNotMatch(request, /bun install|studio\.mjs/)
  assert.deepEqual(differences, [])
  const tools = JSON.parse(await fs.readFile('dist/agent-tools.json', 'utf8'))
  for (const [file, content] of Object.entries(tools))
    assert.equal(await fs.readFile(path.join(folder, file), 'utf8'), content, file)
  const file = (name: string) => path.join(folder, name)
  const read = (name: string) => fs.readFile(file(name), 'utf8')
  const { ticket } = JSON.parse(await read('session.json'))
  function run(...args: string[]) {
    const task = Bun.spawnSync([bin, ...args], { cwd: folder, env, timeout: 90000 })
    assert.equal(task.exitCode, 0, args.join(' ') + '\n' + task.stderr.toString())
    return task.stdout.toString()
  }
  assert.match(run('--help'), /kanadeus rig/)
  assert.match(run('begin', ticket), /--preview/)
  assert.match(run('brief', '--emit'), /kanadeus layers/)
  await fs.writeFile(
    file('drawing.ts'),
    `
    import { outline } from './tools/ink.ts'
    import fs from 'node:fs'
    export function paint(createCanvas) {
      const images:Record<string,unknown> = {}
      const painting=createCanvas(512,512)
      for(const [name,x,y,w,h,color] of [
        ['face',80,50,352,420,'#dda761'],['mouth',210,340,100,26,'#7f4231'],
        ['eye_L',152,190,48,64,'#5c364e'],['eye_R',306,190,48,64,'#5c364e']
      ]){
        const layer=createCanvas(512,512)
        const g=layer.getContext('2d')
        g.fillStyle=color
        g.fillRect(x,y,w,h)
        painting.getContext('2d').drawImage(layer,0,0)
        images[name+'.png']=layer
      }
      if (!outline([[0,0,1],[1,1,1]]).length) throw Error('missing stroke')
      fs.writeFileSync('painting.png',painting.toBuffer('image/png'))
      return images
    }
  `
  )
  run('rig', '--draw', 'drawing.ts', 'take')
  const player = await read('take/index.html')
  assert.ok(player.includes(tools.NOTICE) && player.includes('const initial='))
  await fs.unlink(file('take/index.html'))
  run('build', 'take')
  assert.equal(await read('take/index.html'), player)
  run('layers', 'painting.png', 'take/layers', 'painting.layers.json')
  run(
    'status',
    ticket,
    'Painting',
    '--phase',
    'paint',
    '--preview',
    'painting.png',
    '--crop',
    '0,0,32,32'
  )
  assert.equal((await api('status', { id, ticket })).previews.length, 1)
  run('pause', ticket, 'Checking the rig')
  assert.equal((await api('status', { id, ticket })).state, 'paused')
  if (process.argv.includes('--review')) {
    run('review', 'take', 'check', '--painting', 'painting.png')
    assert.ok(JSON.parse(await read('check/report.json')).timeline.length)
    assert.ok((await read('check/playback.html')).includes(tools.NOTICE))
  }
  run('finish', ticket, 'painting.layers.json', 'take/character.iki')
  const result = await api('result', { id, ticket })
  assert.deepEqual(
    result.files.map((f) => f.name),
    ['painting.layers.json', 'character.iki']
  )
  const guided = orderFrom({ ...draft.fields, workflow: 'studio' })
  await fs.writeFile(file('guided.json'), JSON.stringify(guided))
  await fs.writeFile(
    file('reply.json'),
    JSON.stringify({
      job: guided.job,
      turn: 1,
      role: 'director',
      outcome: 'ready',
      notes: 'The four layers are registered.',
      evidence: ['drawing.ts'],
    })
  )
  run('handoff', 'reply.json', 'next.json', 'guided.json')
  assert.equal(JSON.parse(await read('next.json')).history[0].role, 'director')
  assert.deepEqual(await fs.readdir(cwd), [])
  console.log('PASS · standalone studio, drawing, rig, player, progress, delivery and guided handoff')
} finally {
  if (child) {
    child.kill()
    await child.exited
  }
  await fs.rm(temp, { recursive: true, force: true })
}
