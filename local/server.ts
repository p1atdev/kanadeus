import http from 'node:http'
import { spawn } from 'node:child_process'
import fsSync from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { library, check } from './store.js'

import type { AddressInfo } from 'node:net'

interface Studio {
  base: string
  executable: string
  template: string
  agentTools: Record<string, string>
}
export interface ServerOptions {
  root?: string
  port?: number
}

const host = '127.0.0.1'
// Only reuse a listener for this installation and this library. Do not send
// local paths, project information or the studio's API key in the probe.
const canonical = (dir: string) => {
  try {
    return fsSync.realpathSync(dir)
  } catch {
    return path.resolve(dir)
  }
}
const instance = (base: string, root: string) =>
  createHash('sha256')
    .update(JSON.stringify([canonical(base), canonical(root)]))
    .digest('hex')
const limit = 220 * 1024 * 1024
async function body(req: http.IncomingMessage) {
  check(req.headers['content-type'] === 'application/json', 'JSON required.', 415)
  check(
    Number(req.headers['content-length'] || 0) <= limit,
    'Project too large for a single transfer.',
    413
  )
  let count = 0
  const parts = []
  for await (const chunk of req) {
    count += chunk.length
    check(count <= limit, 'Project too large for a single transfer.', 413)
    parts.push(chunk)
  }
  const data = JSON.parse(Buffer.concat(parts).toString('utf8'))
  check(data && typeof data === 'object', 'Invalid request.')
  return data
}
export async function serve(
  { base, template, agentTools, executable }: Studio,
  { root = path.join(base, 'library'), port = 4317 }: ServerOptions = {}
) {
  await fs.mkdir(root, { recursive: true })
  const dispatch = library(root, agentTools, executable)
  const key = randomBytes(32).toString('hex')
  if (!template.includes('<head>') || !template.includes('connect-src data:'))
    throw Error('The studio template is incomplete.')
  const html = template
    .replace('<head>', '<head><meta name="kanadeus-local" content="' + key + '">')
    .replace('connect-src data:', "connect-src 'self' data:")
  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    try {
      const addr = host + ':' + (server.address() as AddressInfo).port
      check(
        req.headers.host === addr && (!req.headers.origin || req.headers.origin === 'http://' + addr),
        'Local requests only.',
        403
      )
      if (req.method === 'HEAD' && req.url === '/studio') {
        res.writeHead(204, { 'X-Kanadeus-Instance': instance(base, root) }).end()
        return
      }
      if (req.method === 'GET' && req.url === '/') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8')
        res.end(html)
        return
      }
      if (req.url === '/favicon.ico') {
        res.writeHead(204).end()
        return
      }
      check(req.method === 'POST' && /^\/api\/[a-z]+$/.test(req.url), 'Not found.', 404)
      check(
        req.headers.origin === 'http://' + addr && req.headers['x-kanadeus'] === key,
        'Refresh the studio after restarting the server.',
        403
      )
      const result = await dispatch(req.url.slice(5), await body(req))
      res.end(JSON.stringify(result))
    } catch (e) {
      res.statusCode = e.status || 400
      const error = e.status
        ? e.message
        : e.code === 'ENOENT'
          ? 'Missing project file. Check the evidence paths.'
          : e instanceof SyntaxError
            ? 'Unreadable JSON. Check the submitted files.'
            : 'Could not access this project. Check the local studio window.'
      if (!e.status) console.warn(e.message)
      res.end(JSON.stringify({ error }))
    }
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, resolve)
  })
  return { server, url: 'http://' + host + ':' + (server.address() as AddressInfo).port + '/' }
}
export async function start(studio: Studio) {
  const { base } = studio
  const port = Number(process.env.KANADEUS_PORT || 4317)
  const root = path.resolve(process.env.KANADEUS_HOME || path.join(base, 'library'))
  let url
  try {
    const desk = await serve(studio, { port, root })
    url = desk.url
    console.log(
      'Kanadeus is ready at ' + url + '\nKeep this window open while you work. Press Ctrl+C to stop.'
    )
  } catch (error) {
    if (error.code === 'EACCES' && error.syscall === 'listen') {
      console.error(
        'Cannot listen on port ' + port + '. Set KANADEUS_PORT to an available port and try again.'
      )
      process.exitCode = 1
      return
    }
    if (error.code !== 'EADDRINUSE') throw error
    url = 'http://' + host + ':' + port + '/'
    const probe = await fetch(url + 'studio', {
      method: 'HEAD',
      redirect: 'error',
      signal: AbortSignal.timeout(1500),
    }).catch(() => null)
    if (probe?.status !== 204 || probe.headers.get('x-kanadeus-instance') !== instance(base, root)) {
      console.error(
        'Port ' + port + ' is in use. Check the first studio window or set KANADEUS_PORT to a free port.'
      )
      process.exitCode = 1
      return
    }
    console.log('Kanadeus is already running at ' + url + '\nKeep the original launcher window open.')
  }
  if (process.argv.includes('--open') && process.env.KANADEUS_NO_OPEN !== '1') {
    const opener =
      process.platform === 'win32'
        ? 'explorer.exe'
        : process.platform === 'darwin'
          ? 'open'
          : process.platform === 'linux'
            ? 'xdg-open'
            : null
    if (opener) {
      spawn(opener, [url], { stdio: 'ignore', windowsHide: true }).on('error', () =>
        console.log('Open the address above in your browser.')
      )
    }
  }
}
