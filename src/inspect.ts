import type { Asset } from './project-types.js'
import type { Commission, RetouchProof } from '../kit/src/types.js'
// The layer proof and the Iki model are independent deliverables.
import { $, tag, action, modal, download } from './ui.js'
import { assessment } from '../kit/src/commission.js'
const cache = new WeakMap()
function inventory(take: Asset) {
  if (cache.has(take)) return cache.get(take)
  const rig = take.kind === 'rig'
  let rows,
    parameters = 0
  if (rig) {
    const model = JSON.parse(take.data)
    parameters = model.parameters.length
    rows = model.parts.map((part) => ({
      name: part.id,
      png: model.textures[part.texture?.index]?.source,
      uv: part.texture?.uv,
    }))
  } else rows = take.layers || []
  const info = { rig, parameters, rows }
  cache.set(take, info)
  return info
}
export function showInventory(take: Asset, order: Commission) {
  const bar = $('inventoryInfo')
  bar.replaceChildren()
  $('inventory').hidden = take.kind === 'original'
  if ($('inventory').hidden) return
  const { rig, parameters, rows } = inventory(take)
  if (!rows.length) {
    bar.append(
      tag('span', 'Flat PNG · no layers to inspect'),
      action(
        'How to get layers',
        () =>
          modal(
            'Request a layered painting',
            'Ask the artist to return the .layers.json file from the kit. Import it as a new painting before your decision. It includes the neutral image and each separate painted layer.',
            tag('code', 'kanadeus layers painting.png layers take-01.layers.json')
          ),
        'link'
      )
    )
    return
  }
  const title = rig
    ? rows.length +
      (rows.length === 1 ? ' rig part' : ' rig parts') +
      ' · ' +
      parameters +
      (parameters === 1 ? ' control' : ' controls')
    : rows.length + (rows.length === 1 ? ' painted layer' : ' painted layers')
  const count = tag('strong', title)
  let extra = rig ? 'From the rig file' : 'From the painting file'
  const counts = rig && order ? assessment({ parts: order.parts }, rows.length) : null
  if (counts) {
    const { target, min, max } = counts
    extra = 'Target ' + target + ' · Guide ' + min + '–' + max
  }
  const stats = tag('span', '')
  stats.append(count, tag('small', extra))
  bar.append(stats, action(rig ? 'Inspect parts' : 'Inspect layers', inspect, 'link'))
  return counts
  function inspect() {
    const container = tag('div', '', 'inspection')
    const choices = tag('div', '', 'chooser'),
      preview = tag('div', '', 'isolated')
    const search = tag('input', ''),
      list = tag('select', '')
    search.type = 'search'
    search.placeholder = rig ? 'Find a part' : 'Find a layer'
    search.setAttribute('aria-label', search.placeholder)
    list.size = 10
    list.setAttribute('aria-label', rig ? 'Rig parts' : 'Painted layers')
    const found = tag('small', '')
    found.setAttribute('role', 'status')
    const canvas = tag('canvas', ''),
      caption = tag('strong', ''),
      info = tag('p', '')
    canvas.width = canvas.height = 480
    const ctx = canvas.getContext('2d')
    let request = 0,
      loaded
    const save = action(
      'Save layer PNG',
      () => {
        const row = rows[list.value]
        const flat = document.createElement('canvas')
        flat.width = take.width
        flat.height = take.height
        flat.getContext('2d').drawImage(loaded, row.x, row.y)
        flat.toBlob((blob) => {
          if (blob) download(row.name, blob)
        })
      },
      'link'
    )
    async function choose() {
      const seq = ++request,
        row = rows[list.value]
      ctx.clearRect(0, 0, 480, 480)
      save.disabled = true
      caption.textContent = row?.name || 'No matches'
      info.textContent = row ? '' : 'Try a shorter name.'
      if (!row) return
      if (!row.png) {
        info.textContent = 'No texture assigned.'
        return
      }
      if (loaded?.src !== row.png) {
        const image = new Image()
        image.src = row.png
        try {
          await image.decode()
        } catch {
          if (seq === request) info.textContent = 'Unable to open this texture.'
          return
        }
        if (seq !== request) return
        loaded = image
      }
      const W = loaded.naturalWidth,
        H = loaded.naturalHeight
      const { x, y, width, height } = row.uv || { x: 0, y: 0, width: 1, height: 1 }
      const w = width * W,
        h = height * H
      const scale = Math.min(420 / w, 420 / h)
      ctx.drawImage(
        loaded,
        x * W,
        y * H,
        w,
        h,
        (480 - w * scale) / 2,
        (480 - h * scale) / 2,
        w * scale,
        h * scale
      )
      info.textContent = rig
        ? 'Texture detail · ' + Math.round(w) + ' × ' + Math.round(h) + ' px'
        : 'At ' + row.x + ', ' + row.y + ' on the ' + take.width + ' × ' + take.height + ' canvas'
      save.disabled = false
    }
    function filter() {
      const query = search.value.trim().toLowerCase()
      list.replaceChildren()
      for (const [i, row] of rows.entries())
        if (row.name.toLowerCase().includes(query)) {
          list.add(
            new Option(
              row.name.replace(/^(detail|swing|piece|under)_.*?__/, '').replace(/\.png$/i, ''),
              i
            )
          )
        }
      found.textContent = list.length + ' of ' + rows.length
      list.selectedIndex = list.length ? 0 : -1
      choose()
    }
    search.oninput = filter
    list.onchange = choose
    save.hidden = rig
    choices.append(search, list, found)
    preview.append(canvas, caption, info, save)
    container.append(choices, preview)
    modal(
      title,
      tag(
        'p',
        rig
          ? 'These are parts in ' + take.name + '. More than one part can use the same painted layer.'
          : 'Each PNG opens in isolation. Save a layer to keep its position on the full canvas.'
      ),
      container
    )
    filter()
    search.focus()
  }
}

export async function compareDetails(
  source: Asset,
  before: Asset,
  after: Asset,
  proof: RetouchProof,
  notes: string
) {
  const images = await Promise.all(
    [source, before, after].map(async (asset) => {
      const img = new Image()
      img.src = asset.data
      await img.decode()
      return img
    })
  )
  const box = tag('section', '', 'retouchProof'),
    tools = tag('div', '', 'row')
  const choice = tag('select'),
    info = tag('small'),
    strip = tag('div', '', 'samples'),
    findings = tag('p', notes)
  const magnify = tag('select')
  magnify.setAttribute('aria-label', 'Detail scale')
  for (const [value, label] of [
    ['fit', 'Fit'],
    ['1', '1×'],
    ['3', '3×'],
  ])
    magnify.add(new Option(label, value))
  let blind = true
  const orders = Array.from({ length: proof.crops.length + 1 }, () =>
    Math.random() < 0.5 ? [0, 1, 2] : [0, 2, 1]
  )
  const captions = ['Reference', 'Before', 'Retouch']
  const reveal = action(
    'Reveal labels',
    () => {
      blind = !blind
      reveal.textContent = blind ? 'Reveal labels' : 'Hide labels'
      draw()
    },
    'link'
  )
  choice.setAttribute('aria-label', 'Retouch detail')
  proof.crops.forEach(({ label }, i) => choice.append(new Option(label, String(i))))
  choice.append(new Option('Full painting', 'full'))
  const canvases = captions.map((label) => {
    const cell = tag('figure'),
      canvas = tag('canvas')
    cell.append(tag('figcaption', label), canvas)
    strip.append(cell)
    return canvas
  })
  const draw = () => {
    const crop = proof.crops[choice.selectedIndex]
    const order = orders[choice.selectedIndex]
    const [x, y, w, h] = crop?.box ?? [0, 0, after.width, after.height]
    findings.hidden = blind
    info.textContent = blind
      ? 'Which is closer to the reference, A or B? Each area is shuffled separately.'
      : crop?.changed === 0
        ? 'No visible change on white in this crop.'
        : 'Compare the contour and lighting first, then inspect the line pressure.'
    const fit = magnify.value === 'fit'
    strip.classList.toggle('actual', !fit)
    const scale = fit ? Math.min(1, 1024 / Math.max(w, h)) : 1
    canvases.forEach((canvas, i) => {
      const index = order[i]
      canvas.previousElementSibling.textContent = blind ? ['Reference', 'A', 'B'][i] : captions[index]
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      canvas.style.width = fit ? '' : w * Number(magnify.value) + 'px'
      canvas.style.height = fit ? '' : h * Number(magnify.value) + 'px'
      const ctx = canvas.getContext('2d')
      ctx.scale(scale, scale)
      ctx.translate(-x, -y)
      if (i === 0) ctx.drawImage(images[i], ...(proof.registration as [number, number, number, number]))
      else ctx.drawImage(images[index], 0, 0)
    })
  }
  choice.onchange = () => {
    magnify.value = 'fit'
    draw()
  }
  magnify.onchange = draw
  const matte = action(
    'Dark background',
    () => {
      const dark = strip.classList.toggle('onDark')
      matte.textContent = dark ? 'Light background' : 'Dark background'
    },
    'link'
  )
  tools.append(choice, magnify, matte, reveal)
  box.append(tools, strip, info)
  draw()
  modal('Compare details', box, findings)
}
