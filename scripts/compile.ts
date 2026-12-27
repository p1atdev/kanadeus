import './build.js'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { zipFiles, type ZipEntry } from '../src/handoff.js'
import { version } from '../package.json'

const flags = process.argv.slice(2)
const target = flags.find((arg) => arg.startsWith('--target='))?.slice('--target='.length)
const packageFlag = flags.find((arg) => arg === '--package' || arg.startsWith('--package='))
const packageMode = packageFlag?.includes('=') ? packageFlag.slice('--package='.length) : undefined
for (const flag of flags) {
  if (
    flag !== '--aot' &&
    flag !== '--package' &&
    flag !== '--target=' + target &&
    flag !== '--package=' + packageMode
  )
    throw Error('Unknown build flag ' + flag)
}
if (packageMode && !['windows', 'macos', 'all'].includes(packageMode))
  throw Error('Unsupported package target ' + packageMode + ' (use windows, macos or all)')

const host = 'bun-' + (process.platform === 'win32' ? 'windows' : process.platform) + '-' + process.arch
const windows = 'bun-windows-x64'
const macosDefault = process.platform === 'darwin' ? host : 'bun-darwin-arm64'
const dist = path.resolve('dist')
const built = new Map<string, string>()

async function run(cwd: string, args: string[]) {
  const child = Bun.spawn([process.execPath, ...args], { cwd, stdout: 'inherit', stderr: 'inherit' })
  if (await child.exited) throw Error('Failed to run bun ' + args[0])
}

function parseTarget(platform: string) {
  const match = /^bun-(windows|darwin|linux)-(arm64|x64)(?:-(?:baseline|modern|musl))*$/.exec(platform)
  if (!match) throw Error('Unsupported Bun target ' + platform)
  return { osName: match[1] as 'windows' | 'darwin' | 'linux', cpu: match[2] as 'arm64' | 'x64' }
}

async function compile(platform: string, outFile?: string) {
  const { osName, cpu } = parseTarget(platform)
  const out = outFile ?? path.join(dist, osName === 'windows' ? 'kanadeus.exe' : 'kanadeus')
  const cached = built.get(platform)
  if (cached) {
    if (cached !== out) {
      fs.mkdirSync(path.dirname(out), { recursive: true })
      fs.copyFileSync(cached, out)
      if (osName !== 'windows') fs.chmodSync(out, 0o755)
    }
    return out
  }
  const cross = platform !== host
  const cwd = cross ? fs.mkdtempSync(path.join(os.tmpdir(), 'kanadeus-build-')) : process.cwd()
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
    fs.mkdirSync(path.dirname(out), { recursive: true })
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
    if (osName !== 'windows') fs.chmodSync(out, 0o755)
    built.set(platform, out)
    return out
  } finally {
    if (cross) fs.rmSync(cwd, { force: true, recursive: true })
  }
}

async function packageRelease(platform: string) {
  const { osName, cpu } = parseTarget(platform)
  const tag = version.replace(/^(\d+\.\d+)\.0-beta\.\d+$/, '$1-beta')
  const notices = ['LICENSE', 'NOTICE', 'IKI-LICENSE.txt', 'ARTWORK.md', 'dist/THIRD-PARTY.txt']

  if (osName === 'windows') {
    const binary = await compile(platform)
    const output = path.join(dist, 'windows')
    fs.mkdirSync(output, { recursive: true })
    const entries: ZipEntry[] = []
    for (const source of [
      'dist/Studio.html',
      binary,
      'windows/Start Kanadeus.cmd',
      'windows/START HERE.txt',
      ...notices,
    ]) {
      const name = path.basename(source)
      const bytes = source.startsWith('windows/')
        ? Buffer.from(fs.readFileSync(source, 'utf8').replace(/\r?\n/g, '\r\n'))
        : fs.readFileSync(source)
      entries.push([name, bytes])
      fs.writeFileSync(path.join(output, name), bytes)
    }
    const zip = Buffer.from(await zipFiles(entries, new Date(2026, 11, 19)).arrayBuffer())
    const filename = 'Kanadeus-v' + tag + '-Windows.zip'
    const hash = createHash('sha256').update(zip).digest('hex')
    fs.writeFileSync(path.join(dist, filename), zip)
    fs.writeFileSync(path.join(dist, filename + '.sha256'), hash + '  ' + filename + '\n')
    console.log(filename, zip.length + ' bytes', hash)
    return
  }

  if (osName === 'darwin') {
    const output = path.join(dist, 'macos-' + cpu)
    fs.mkdirSync(output, { recursive: true })
    const binary = await compile(platform, platform === host ? undefined : path.join(output, 'kanadeus'))
    const entries: ZipEntry[] = []
    const sources: [string, number][] = [
      ['dist/Studio.html', 0o644],
      [binary, 0o755],
      ['macos/Start Kanadeus.command', 0o755],
      ['macos/START HERE.txt', 0o644],
      ...notices.map((file): [string, number] => [file, 0o644]),
    ]
    for (const [source, mode] of sources) {
      const name = path.basename(source)
      const bytes = source.startsWith('macos/')
        ? Buffer.from(fs.readFileSync(source, 'utf8').replace(/\r\n/g, '\n'))
        : fs.readFileSync(source)
      entries.push([name, bytes, mode])
      const dest = path.join(output, name)
      if (path.resolve(source) !== path.resolve(dest)) fs.writeFileSync(dest, bytes)
      fs.chmodSync(dest, mode)
    }
    const zip = Buffer.from(await zipFiles(entries, new Date(2026, 11, 19)).arrayBuffer())
    const filename = 'Kanadeus-v' + tag + '-macOS-' + cpu + '.zip'
    const hash = createHash('sha256').update(zip).digest('hex')
    fs.writeFileSync(path.join(dist, filename), zip)
    fs.writeFileSync(path.join(dist, filename + '.sha256'), hash + '  ' + filename + '\n')
    console.log(filename, zip.length + ' bytes', hash)
    return
  }

  throw Error('Packaging is supported for Windows and macOS targets only (got ' + platform + ')')
}

if (!packageFlag) {
  await compile(target ?? host)
} else if (packageMode === 'all') {
  await compile(host)
  for (const platform of [windows, 'bun-darwin-arm64', 'bun-darwin-x64']) await packageRelease(platform)
} else if (packageMode === 'macos') {
  const macTarget = target ?? macosDefault
  if (parseTarget(macTarget).osName !== 'darwin')
    throw Error('Expected a bun-darwin-* target with --package=macos (got ' + macTarget + ')')
  await packageRelease(macTarget)
} else if (packageMode === 'windows') {
  await packageRelease(target ?? windows)
} else if (target) {
  await packageRelease(target)
} else {
  // Default `bun run build`: compile host binary (for local tests) and package the Windows ZIP.
  await compile(host)
  await packageRelease(windows)
}
