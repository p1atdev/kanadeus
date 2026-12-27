import type { Pose } from '../src/types.js'
import { createCanvas } from '@napi-rs/canvas'
import { poseLinks } from '../src/links.js'
import { rehearse, exercise, physicsCheck } from '../src/dynamics.js'
import { performanceReport, blinkWindow, actingWindows } from './performance.js'
import { audition } from './audition.js'
import { travel as measureTravel } from './travel.js'
import { poseAt, duration } from '../src/acting.js'

// All rectangles use the registered canvas. Reports never infer a joint from a costume edge.
export function inspect(model, config, poses: Record<string, Pose>) {
  const { width: W, height: H } = model.canvas
  const requested = config.viewHeight === undefined ? 480 : config.viewHeight
  if (!Number.isSafeInteger(requested) || requested <= 0)
    throw Error('Set viewHeight to a positive whole number of CSS pixels.')
  // Bound the sheet without stretching wide illustrations. Report any downscale.
  const height = Math.max(1, Math.min(requested, 1080, Math.floor((1200 * H) / W)))
  const width = Math.max(1, Math.round((W * height) / H))
  const crops = config.crops ?? []
  const times = config.times ?? [0, 2, 5, 7.5, 10]
  const rect = (box) => {
    const [x, y, w, h] = box
    return (
      box.length === 4 &&
      [x, y, w, h].every(Number.isFinite) &&
      x >= 0 &&
      y >= 0 &&
      w > 0 &&
      h > 0 &&
      x + w <= W &&
      y + h <= H
    )
  }
  const focus = config.followThrough
  if (focus !== undefined && (!Array.isArray(focus) || !rect(focus)))
    throw Error('Check the followThrough rectangle in finish.json.')
  for (const name of ['cloth', 'soles', 'contact']) {
    const box = config[name]
    if (box !== undefined && (!Array.isArray(box) || !rect(box)))
      throw Error('Check the ' + name + ' rectangle in finish.json.')
  }
  if (
    !Array.isArray(crops) ||
    crops.length > 10 ||
    !crops.every((c) => c && typeof c.label === 'string' && Array.isArray(c.box) && rect(c.box))
  )
    throw Error('Check the registered crops in finish.json.')
  if (config.head && (!Array.isArray(config.head) || !rect(config.head)))
    throw Error('Check the head rectangle in finish.json.')
  if (
    !Array.isArray(times) ||
    !times.length ||
    times.length > 9 ||
    !times.every((t) => Number.isFinite(t) && t >= 0 && t <= duration)
  )
    throw Error('Use 1 to 9 sample times from 0 to 10 seconds.')
  const axis = (name, value) => {
    const p = model.parameters.find((p) => p.id === 'Param' + name)
    return p ? Math.min(p.max, Math.max(p.min, value)) : value
  }
  const grid = [],
    usable = [],
    blink = []
  const travel = config.travel ?? [20, 14]
  if (!Array.isArray(travel) || travel.length !== 2 || !travel.every((v) => Number.isFinite(v) && v > 0))
    throw Error('Use positive [yaw,pitch] amplitudes for travel in finish.json.')
  for (const [list, name, [yaw, pitch]] of [
    [grid, 'view', [30, 16]],
    [usable, 'travel', travel],
  ] as const) {
    for (const y of [pitch, 0, -pitch])
      for (const x of [-yaw, 0, yaw]) {
        const v = { AngleX: axis('AngleX', x), AngleY: axis('AngleY', y) },
          id = name + list.length
        poses[id] = v
        list.push([id, 'X ' + v.AngleX + '   Y ' + v.AngleY])
      }
  }
  for (const open of [0.5, 0])
    for (const x of [-30, 0, 30]) {
      const id = 'lid' + blink.length
      poses[id] = { AngleX: axis('AngleX', x), EyeLOpen: open, EyeROpen: open }
      blink.push([id, 'X ' + poses[id].AngleX + '   ' + (open ? 'Half' : 'Closed')])
    }
  // Some rigs bake auxiliary controls alongside primary motion. Restore these
  // explicit, author-provided mappings for the otherwise isolated pose tests.
  const links = config.links ?? [],
    apply = poseLinks(model, links)
  for (const [id, v] of Object.entries(poses)) poses[id] = apply(v)
  const play = rehearse(model, poseAt, duration)
  const sequenceFrames = Array.from({ length: 601 }, (_, i) => play(i / 60))
  const blinkProof = blinkWindow(model, sequenceFrames)
  const acting: ReturnType<typeof actingWindows> = play.client
    ? actingWindows(model, sequenceFrames)
    : {}
  for (const row of Object.values(acting))
    for (const { frame } of row) poses['beatAct' + frame] = sequenceFrames[frame]
  for (const { frame } of blinkProof.samples ?? []) poses['beatBlink' + frame] = sequenceFrames[frame]
  times.forEach((t, i) => {
    poses['reach' + i] = play(t)
  })
  // Use identical primary drivers across all briefs, even custom rehearsals.
  // Drop the example's keyed hair motion so an unbound tip cannot pass as physics.
  const everyday = exercise(model, poseAt, apply, duration)
  const outputs = physicsCheck(model).channels.map((ch) => ch.id.slice(5))
  const projected = outputs.length ? measureTravel(model, play, duration, height) : null
  projected?.moments.forEach((t, i) => {
    poses['stream' + i + 'On'] = play(t)
    poses['stream' + i + 'Off'] = play(t, false)
  })
  const finishAudition = audition(model, config, poses, apply, outputs)
  const moments = [1.1, 1.45, 1.65, 2.1, 2.8, 3.4]
  moments.forEach((t, i) => {
    const on = everyday(t),
      off = { ...on }
    for (const key of outputs) delete off[key]
    poses['everydayOff' + i] = off
    poses['everydayOn' + i] = on
  })
  return ({ report, sheet, full, head, painting, reference, crop }) => {
    const headBox = config.head ?? head
    report.poseLinks = links
    report.viewing = {
      requested,
      height,
      width,
      source: config.viewHeight === undefined ? 'default' : 'finish.json',
    }
    if (height !== requested)
      report.flags.push(
        'Viewing proof scaled to ' +
          height +
          ' px. Verify the requested ' +
          requested +
          ' px view separately.'
      )
    report.performance = performanceReport(
      model,
      config.scene,
      sequenceFrames,
      report.physics,
      report.flags
    )
    report.travel = { requested: travel, declared: !!config.travel, poses: usable.map(([id]) => id) }
    if (!config.travel)
      report.flags.push(
        'No everyday range declared. Sheet 15 uses default amplitudes of 20 and 14 degrees.'
      )
    if (travel.some((v, i) => [v, -v].some((n) => axis(i ? 'AngleY' : 'AngleX', n) !== n)))
      report.flags.push(
        'Everyday travel exceeds the model range. Inspect the clamped angles on sheet 15.'
      )
    if (report.floor?.changed.length)
      report.flags.push(
        'Pixels changed in the soles crop. Inspect the reported times for foot slip or occlusion.'
      )
    if (report.floor?.empty)
      report.flags.push('The soles crop is empty at rest. Check the registration.')
    for (const ch of report.physics.channels) {
      const key = ch.id.slice(5),
        samples = sequenceFrames.map((v) => v[key])
      ch.sceneTravel = Math.max(...samples) - Math.min(...samples)
      if (ch.sceneTravel < 1e-5) report.flags.push('Still throughout rehearsal: ' + ch.id)
    }
    const strip = (rows) => rows.map(([id, tag]) => full(id, tag, headBox))
    sheet('10-depth', 'Stress test · head turn and pitch', strip(grid), 3, 386, 344)
    sheet(
      '15-travel',
      'Everyday turn and pitch' + (config.travel ? '' : ' · default range'),
      strip(usable),
      3,
      386,
      344
    )
    // Reuse the same saved turns. A frontal accessory can look well fitted
    // at rest yet expose daylight between the two surfaces as the head turns.
    const joins = crops.filter((item) => item.attachment === true)
    if (joins.length) {
      const turns = [0, 3, 6].flatMap((i) => [grid[i], ...usable.slice(i, i + 3), grid[i + 2]])
      sheet(
        '27-joins',
        'Connections · everyday 3 × 3 with stress poses at both edges',
        joins.flatMap(({ label, box }) =>
          turns.map(([id, angle]) => full(id, label + ' · ' + angle, box))
        ),
        5,
        288,
        248
      )
      report.attachments = joins.map(({ label, box }) => ({
        label,
        box,
        poses: turns.map(([id]) => id),
      }))
    } else {
      report.flags.push(
        'No attachment crop. Mark a visible joint in finish.json to check it on sheet 27.'
      )
    }
    sheet('11-lids', 'Outer lash, fringe and eye closure', strip(blink), 3, 386, 320)
    function sampleSpring(box, name, title, probe = null, stamps = moments, stream = false) {
      const response = []
      const pairs = stamps.map((time, i) => {
        const pair = ['Off', 'On'].map((mode) =>
          full(
            probe ? probe + i + mode : 'everyday' + mode + i,
            mode + ' · ' + time.toFixed(2) + ' s',
            box
          )
        )
        const [x, y, w, h] = pair[0].box ?? [0, 0, report.width, report.height]
        const scale = stream ? height / h : Math.min(1, 600 / Math.max(w, h)),
          rw = Math.max(1, Math.round(w * scale)),
          rh = Math.max(1, Math.round(h * scale))
        const [a, b] = pair.map((item) => {
          const g = createCanvas(rw, rh).getContext('2d')
          g.fillStyle = '#faf8f3'
          g.fillRect(0, 0, rw, rh)
          g.drawImage(item.image, x, y, w, h, 0, 0, rw, rh)
          return g.getImageData(0, 0, rw, rh).data
        })
        let changed = 0
        for (let k = 0; k < a.length; k += 4)
          if (
            Math.max(
              Math.abs(a[k] - b[k]),
              Math.abs(a[k + 1] - b[k + 1]),
              Math.abs(a[k + 2] - b[k + 2])
            ) >= 12
          )
            changed++
        response.push({ time, pixels: rw * rh, changed })
        return pair
      })
      sheet(
        name,
        title,
        pairs.map((p) => p[0]).concat(pairs.map((p) => p[1])),
        stamps.length,
        stream ? width + 4 : 272,
        stream ? height + 4 : 338
      )
      if (!response.some((s) => s.changed))
        report.flags.push(
          'No visible spring response in ' + name + '. Check the crop, drivers and bindings.'
        )
      return { focus: box ?? null, outputs, response, channelThreshold: 12 }
    }
    finishAudition({ report, headBox, full, sheet, sampleSpring })
    if (projected) {
      const label = projected.client ? 'Client performance' : 'Standard exercise'
      const visible = sampleSpring(
        null,
        '23-stream',
        label + ' · ' + height + ' px · physics off above and on below',
        'stream',
        projected.moments,
        true
      )
      report.stream = { ...projected, visible }
    }
    report.everyday = sampleSpring(
      focus,
      '14-follow',
      'Everyday turn · compare the same moment across rows'
    )
    if (config.cloth)
      report.cloth = sampleSpring(
        config.cloth,
        '16-cloth',
        'Fabric · watch the anchor and the free edge'
      )
    if (report.commission?.frame === 'full') {
      if (!config.cloth) report.flags.push('No cloth crop. Inspect a free hem or explain its absence.')
      if (!config.soles) report.flags.push('No soles crop for continuous contact checks.')
    }
    if (!headBox) report.flags.push('No head crop. Add head to finish.json for a closer inspection.')
    if (report.physics.keyedOutputs.length)
      report.flags.push(
        'Remove duplicate keys from Rehearsal. The solver owns ' + report.physics.keyedOutputs.join(', ')
      )
    if (report.physics.durationMismatch)
      report.flags.push('Rehearsal duration differs from the 10 second review. Using standard acting.')
    const paper = (item, fill) => {
      const { image } = item,
        [x, y, w, h] = item.box ?? [0, 0, image.width, image.height]
      const f = Math.min(1, 1200 / Math.max(w, h)),
        c = createCanvas(Math.ceil(w * f), Math.ceil(h * f)),
        g = c.getContext('2d')
      g.fillStyle = fill
      g.fillRect(0, 0, c.width, c.height)
      g.drawImage(image, x, y, w, h, 0, 0, c.width, c.height)
      return { image: c, label: item.label }
    }
    report.blink = { ...blinkProof, client: play.client }
    report.actingWindows = acting
    for (const [key, row] of Object.entries(acting)) {
      const speech = key === 'speech'
      const cells = row.map(({ frame, time, open, jaw, form }) =>
        full(
          'beatAct' + frame,
          time.toFixed(3) +
            ' s   ' +
            (speech
              ? 'Jaw ' +
                Math.round(100 * jaw) +
                '%' +
                (form === null ? '' : '   Form ' + form.toFixed(2))
              : 'L/R ' + open.map((x) => Math.round(100 * x) + '%').join(' / ')),
          headBox
        )
      )
      sheet(
        speech ? '25-speech' : '26-smile',
        speech
          ? 'Client scene · compare jaw and lip shape across peaks'
          : 'Client scene · smiling closure and release',
        ['#faf8f3', '#192133'].flatMap((bg) => cells.map((item) => paper(item, bg))),
        cells.length,
        322,
        318
      )
    }
    if (blinkProof.samples) {
      const strip = blinkProof.samples.map(({ frame, time, open }) =>
        full(
          'beatBlink' + frame,
          time.toFixed(3) + ' s   L/R ' + open.map((x) => Math.round(x * 100) + '%').join(' / '),
          headBox
        )
      )
      const title = play.client ? 'Client scene' : 'Standard exercise'
      sheet(
        '24-blink',
        title + ' · blink at 60 Hz · check fringe, lashes and reopening',
        ['#faf8f3', '#192133'].flatMap((bg) => strip.map((item) => paper(item, bg))),
        strip.length,
        322,
        318
      )
    } else if (config.scene?.pairedBlink && play.client) {
      report.flags.push(blinkProof.reason + '. Check closure and reopening in playback.html.')
    }
    const contact = config.contact
    const sequence = times.map((t, i) => full('reach' + i, t.toFixed(2) + ' s', contact))
    sheet(
      '12-contact',
      'Rehearsal on light and dark',
      ['#faf8f3', '#192133'].flatMap((bg) => sequence.map((item) => paper(item, bg))),
      times.length,
      310,
      360
    )
    if (!crops.length) {
      report.flags.push('Add named crops to finish.json to inspect retouch.')
      return
    }
    const [cx, cy, cw, ch] = crop ?? [0, 0, W, H]
    const rows = []
    for (const { label, box } of crops) {
      const [x, y, w, h] = box
      if (reference) {
        const sx = reference.width / cw,
          sy = reference.height / ch
        rows.push({
          label: label + ' · Reference',
          image: reference,
          box: [(x - cx) * sx, (y - cy) * sy, w * sx, h * sy],
        })
      }
      if (painting) rows.push({ label: label + ' · Paint', image: painting, box })
      rows.push(
        full('rest', label + ' · Rest', box),
        paper(full('rest', label + ' · Dark', box), '#192133')
      )
    }
    if (!reference || !painting)
      report.flags.push('Include the registered reference and painting for the ink check.')
    sheet('13-retouch', 'Matched detail crops', rows, rows.length / crops.length, 334, 235)
  }
}
