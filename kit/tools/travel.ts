import { landParts } from '@ikijs/engine'

// Compare geometry under identical primary input. Overlapped or transparent
// vertices may be invisible. Verify the shot against the paired renders too.
export function travel(
  model,
  play: ReturnType<typeof import('../src/dynamics.js').rehearse>,
  duration: number,
  height = 480
) {
  const ids = model.parts.filter((p) => p.mesh?.indices?.length).map((p) => p.id)
  const peaks = new Map(),
    hz = 20,
    scale = height / model.canvas.height
  const pose = (t, on) =>
    Object.fromEntries(Object.entries(play(t, on)).map(([id, v]) => ['Param' + id, v]))
  const samples = []
  for (let i = 0; i <= duration * hz; i++) {
    const time = i / hz
    const a = landParts(model, pose(time, true), ids),
      b = landParts(model, pose(time, false), ids)
    let max = 0
    for (const id of ids) {
      const x = a.get(id),
        y = b.get(id)
      let sq = 0
      for (let j = 0; j < x.length; j += 2)
        sq = Math.max(sq, (x[j] - y[j]) ** 2 + (x[j + 1] - y[j + 1]) ** 2)
      if (!Number.isFinite(sq)) throw Error('Nonfinite secondary movement on ' + id)
      const px = Math.sqrt(sq) * scale
      if (px > (peaks.get(id)?.px ?? 0)) peaks.set(id, { id, px, time })
      max = Math.max(max, px)
    }
    samples.push({ time, px: max })
  }
  const moments = []
  for (const { time } of samples.sort((a, b) => b.px - a.px)) {
    if (moments.every((t) => Math.abs(t - time) >= 0.75)) moments.push(time)
    if (moments.length === 4) break
  }
  return {
    height,
    hz,
    client: play.client,
    peakPx: samples[0].px,
    moments: moments.sort((a, b) => a - b),
    parts: [...peaks.values()].sort((a, b) => b.px - a.px),
  }
}
