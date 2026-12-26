// Two uninterrupted loops in the delivered offline review player. Evidence for
// the reviewer, never an automatic judgment of readability or smoothness.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import path from 'node:path'
import fs from 'node:fs'

const [dir, out, scene = '1'] = process.argv.slice(2)
if (!dir || !out || !/^\d+$/.test(scene) || Number(scene) < 1)
  throw Error('Usage: bun tools/watch.mjs review-dir fresh-folder [scene-number]')
const html = path.resolve(dir, 'playback.html')
const hash = createHash('sha256').update(fs.readFileSync(html)).digest('hex')
if (fs.existsSync(out)) throw Error('Choose a fresh evidence folder.')
let browser
for (const option of process.env.KANADEUS_BROWSER
  ? [{ executablePath: process.env.KANADEUS_BROWSER }]
  : [{ channel: 'chrome' }, { channel: 'msedge' }, {}]) {
  try {
    browser = await chromium.launch({
      ...option,
      headless: true,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    })
    break
  } catch (e) {
    if (option.executablePath || !option.channel) throw e
  }
}
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(html).href)
  await page.waitForSelector('#play:enabled', { timeout: 12000 })
  await page.selectOption('#clip', { label: 'Scene ' + Number(scene) }, { timeout: 3000 })
  const result = await page.evaluate(async () => {
    const get = (s) => document.querySelector(s)
    const view = get('figure:not([hidden]) canvas[data-physics="on"]')
    if (!view || !view.clientWidth || !view.clientHeight) throw Error('No visible physics panel.')
    const bounds = view.getBoundingClientRect()
    const fit = Math.min(bounds.width / view.width, bounds.height / view.height)
    const h = Math.max(1, Math.round(view.height * fit)),
      w = Math.max(1, Math.round(view.width * fit))
    const targetHeight = parseFloat(view.style.maxHeight) || null
    const viewing = {
      width: w,
      height: h,
      targetHeight,
      scaledDown: targetHeight !== null && h < targetHeight,
    }
    const c = document.createElement('canvas')
    c.width = 5 * w
    c.height = 4 * h
    const g = c.getContext('2d', { willReadFrequently: true })
    const samples = [],
      seen = new Set(),
      loops = [new Set(), new Set()]
    let frames = 0,
      ended = false
    const start = performance.now()
    get('#play').click()
    while (performance.now() - start < 30000) {
      await new Promise((r) => requestAnimationFrame(r))
      const progress = get('#progress').textContent
      if (progress.includes('Finished')) {
        ended = true
        break
      }
      const t = Number(get('#scrub').value),
        loop = progress.includes('Loop 2') ? 1 : 0
      const slot = 10 * loop + Math.min(9, Math.floor(t))
      frames++
      if (seen.has(slot)) continue
      seen.add(slot)
      const x = (slot % 5) * w,
        y = Math.floor(slot / 5) * h
      const scale = Math.min(w / view.width, h / view.height),
        dw = scale * view.width,
        dh = scale * view.height
      g.drawImage(view, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
      const pixels = g.getImageData(x, y, w, h).data
      let alpha = 0,
        signature = 0,
        first = pixels[0],
        varied = false
      for (let j = 0; j < pixels.length; j++) {
        if (j % 4 === 3 && pixels[j] > 8) alpha++
        if (j % 4 === 0 && pixels[j] !== first) varied = true
        signature = Math.imul(signature ^ pixels[j], 16777619)
      }
      if (!alpha || !varied) throw Error('Blank or uniform frame at ' + t + ' s.')
      loops[loop].add(signature)
      samples.push({ loop: loop + 1, time: t, slot, alpha, signature })
    }
    if (!ended || samples.length !== 20 || loops.some((l) => l.size < 2))
      throw Error('Frozen or incomplete playback. Captured ' + samples.length + ' slots.')
    return { frames, samples, viewing, seconds: (performance.now() - start) / 1000, png: c.toDataURL() }
  })
  if (errors.length) throw Error(errors.join('\n'))
  const { png, ...metrics } = result
  if (metrics.viewing.scaledDown)
    console.warn(
      'Player scaled down to ' + metrics.viewing.height + ' px. Confirm the requested size separately.'
    )
  fs.mkdirSync(out)
  fs.writeFileSync(path.join(out, 'loops.png'), Buffer.from(png.split(',')[1], 'base64'), { flag: 'wx' })
  fs.writeFileSync(
    path.join(out, 'loops.json'),
    JSON.stringify({ playerSha256: hash, scene: Number(scene), ...metrics }, null, 2) + '\n',
    { flag: 'wx' }
  )
  console.log('Two loops sampled at 1×. Inspect ' + out + '/loops.png and report any unobserved motion.')
} finally {
  await browser.close()
}
