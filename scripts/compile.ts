import './build.js'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { zipFiles } from '../src/handoff.js'
import { version } from '../package.json'

const flags = process.argv.slice(2)
const target = flags.find((arg) => arg.startsWith('--target='))?.slice('--target='.length)
for (const flag of flags) {
  if (!['--package', '--aot', '--target=' + target].includes(flag))
    throw Error('Unknown build flag ' + flag)
}
const host = 'bun-' + (process.platform === 'win32' ? 'windows' : process.platform) + '-' + process.arch
const windows = 'bun-windows-x64'
const dist = path.resolve('dist')
async function run(cwd: string, args: string[]) {
  const child = Bun.spawn([process.execPath, ...args], { cwd, stdout: 'inherit', stderr: 'inherit' })
  if (await child.exited) throw Error('Failed to run bun ' + args[0])
}

async function compile(platform: string) {
  const match = /^bun-(windows|darwin|linux)-(arm64|x64)(?:-(?:baseline|modern|musl))*$/.exec(platform)
  if (!match) throw Error('Unsupported Bun target ' + platform)
  const [, osName, cpu] = match
  const cross = platform !== host
  const cwd = cross ? fs.mkdtempSync(path.join(os.tmpdir(), 'kanadeus-build-')) : process.cwd()
  const out = path.join(dist, osName === 'windows' ? 'kanadeus.exe' : 'kanadeus')
  try {
    if (cross) {
      // Install the target's native canvas addon without changing the host node_modules.
      fs.mkdirSync(path.join(cwd, 'dist'))
      for (const name of [
        'package.json',
        'bun.lock',
        'tsconfig.json',
        'local',
        'kit',
        'src',
        'dist/players.json',
        'dist/Studio.html',
        'dist/agent-tools.json',
        'dist/THIRD-PARTY.txt',
      ])
        fs.cpSync(name, path.join(cwd, name), { recursive: true })
      await run(cwd, [
        'install',
        '--frozen-lockfile',
        '--ignore-scripts',
        '--os=' + (osName === 'windows' ? 'win32' : osName),
        '--cpu=' + cpu,
      ])
    }
    await run(cwd, [
      'build',
      '--compile',
      // Chromium launches over CDP. Playwright's optional BiDi transport is not shipped.
      '--external=chromium-bidi/*',
      '--no-compile-autoload-dotenv',
      '--no-compile-autoload-bunfig',
      ...(flags.includes('--aot') ? ['--aot', '--aot-allow-code-from-disk'] : []),
      ...(cross ? ['--target=' + platform] : []),
      'local/standalone.ts',
      '--outfile',
      out,
    ])
  } finally {
    if (cross) fs.rmSync(cwd, { force: true, recursive: true })
  }
}
await compile(target ?? host)
if (flags.includes('--package')) {
  if ((target ?? host) !== windows) await compile(windows)
  const output = 'dist/windows'
  fs.mkdirSync(output, { recursive: true })
  const entries: [string, Buffer<ArrayBuffer>][] = []
  for (const source of [
    'dist/Studio.html',
    'dist/kanadeus.exe',
    'windows/Start Kanadeus.cmd',
    'windows/START HERE.txt',
    'LICENSE',
    'NOTICE',
    'IKI-LICENSE.txt',
    'ARTWORK.md',
    'dist/THIRD-PARTY.txt',
  ]) {
    const name = path.basename(source)
    const bytes = source.startsWith('windows/')
      ? Buffer.from(fs.readFileSync(source, 'utf8').replace(/\r?\n/g, '\r\n'))
      : fs.readFileSync(source)
    entries.push([name, bytes])
    fs.writeFileSync(path.join(output, name), bytes)
  }
  const zip = Buffer.from(await zipFiles(entries, new Date(2026, 11, 19)).arrayBuffer())
  const tag = version.replace(/^(\d+\.\d+)\.0-beta\.\d+$/, '$1-beta')
  const filename = 'Kanadeus-v' + tag + '-Windows.zip'
  const hash = createHash('sha256').update(zip).digest('hex')
  fs.writeFileSync(path.join(dist, filename), zip)
  fs.writeFileSync(path.join(dist, filename + '.sha256'), hash + '  ' + filename + '\n')
  console.log(filename, zip.length + ' bytes', hash)
}
