import type { Project } from '../src/project-types.js'
import type { LibraryItem, LibraryResponses } from '../src/library-types.js'
import { write } from './worker/write.js'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash, randomBytes } from 'node:crypto'
import { savedCommission, angleBrief, angleFile } from '../kit/src/commission.js'
import { handoff, nextStage, roles, lastPainting, lastRig, deliveryFiles } from '../kit/src/studio.js'

const hash = (x: string | Uint8Array) => createHash('sha256').update(x).digest('hex')
const uid = () => randomBytes(8).toString('hex')
export function check(condition: unknown, message: string, code = 400): asserts condition {
  if (!condition) throw Object.assign(Error(message), { status: code })
}
const optional = async (file: string) => {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'))
  } catch (e) {
    if (e.code === 'ENOENT') return null
    throw e
  }
}
const json = (file: string, value: unknown) => write(file, JSON.stringify(value))
const png = (data: string) => Buffer.from(data.slice('data:image/png;base64,'.length), 'base64')
const score = (a) => hash(a.layers ? JSON.stringify([a.data, a.layers]) : a.data)
const entries = (job) => [job.source, job.sheet, ...job.takes].filter(Boolean)
const roleOf = (
  order: Project['order']
): ReturnType<typeof nextStage> | { role: 'one-shot'; turn: 1; held?: false; done?: false } =>
  order?.workflow === 'studio' ? nextStage(order) : { role: 'one-shot', turn: 1 }
const pathId = (id) =>
  typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)
const validThumb = (s) =>
  typeof s === 'string' &&
  s.length < 100000 &&
  /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s)
const activeStep = (a, b) => a && b && JSON.stringify(a) === JSON.stringify(b)
const sameTakes = (a, b) =>
  a.takes.length === b.takes.length &&
  a.takes.every((t, i) => t.id === b.takes[i].id && t.hash === b.takes[i].hash)
async function ordinary(dir: string) {
  await fs.mkdir(dir, { recursive: true })
  check((await fs.lstat(dir)).isDirectory(), 'Expected a regular project folder.')
}
function readEvidence(root: string, file: string, max: number, read: 'bytes'): Promise<Buffer>
function readEvidence(root: string, file: string, max: number, read: false): Promise<void>
function readEvidence(root: string, file: string, max: number, read?: true): Promise<string>
async function readEvidence(
  root: string,
  file: string,
  max: number,
  read: boolean | 'bytes' = true
): Promise<Buffer | string | void> {
  check(typeof file === 'string' && file.length <= 240, 'Use a project-relative evidence file.')
  let p = root,
    stat
  for (const part of file.split('/')) {
    check(
      part && // oxlint-disable-next-line no-control-regex -- Reject control bytes in portable filenames.
        !/[\\:*?"<>|\x00-\x1f]|[. ]$/.test(part) &&
        part !== '.' &&
        part !== '..',
      'Use a regular file inside the work folder.'
    )
    p = path.join(p, part)
    stat = await fs.lstat(p)
    check(!stat.isSymbolicLink(), 'Linked evidence is unavailable. Save a copy in the work folder.')
  }
  check(
    stat.isFile() && stat.nlink === 1 && stat.size && stat.size <= max,
    'Evidence is missing, linked, empty or too large.'
  )
  if (read) return fs.readFile(p, read === 'bytes' ? undefined : 'utf8')
}
const roleText = (order) => {
  if (!order) return 'Draft'
  const step = roleOf(order)
  return step.held
    ? 'On hold'
    : step.done
      ? 'Delivered'
      : step.role === 'one-shot'
        ? 'Artist self-review'
        : roles[step.role].title
}
function titleOf(value) {
  check(
    typeof value === 'string' && value.trim() && value.trim().length <= 70,
    'Give the character a name of 1–70 characters.'
  )
  return value.trim()
}
const record = (id: string, s): LibraryItem => ({
  id,
  version: s.version,
  title: s.title,
  thumb: s.thumb,
  stage: s.job.accepted
    ? 'Completed'
    : s.job.order?.workflow === 'one-shot' && !s.ticket && s.job.takes.some((a) => a.kind === 'rig')
      ? 'Ready for review'
      : roleText(s.job.order),
  updated: s.updated,
  takes: s.job.takes.length,
  notes: s.job.notes.length,
  ticket: s.ticket,
  elapsed: s.elapsed || 0,
  previews: s.previews || [],
})
// The browser never supplies a path. Only an active ticket or a received delivery
// can name a preview. Old text-only agents simply have no snapshots.
function milestones(ticket, data) {
  if (!Array.isArray(data.previews)) return []
  return data.previews
    .slice(-8)
    .filter(
      (p) =>
        typeof p?.key === 'string' &&
        /^[a-f0-9]{64}\.(png|iki)$/.test(p.key) &&
        typeof p.caption === 'string' &&
        Number.isSafeInteger(p.at)
    )
    .map((p) => ({
      ticket,
      key: p.key,
      caption: p.caption.slice(0, 260),
      at: p.at,
      ...(p.key.endsWith('.png') && ['rough', 'detail', 'painting', 'retouch'].includes(p.kind)
        ? { kind: p.kind }
        : {}),
    }))
}
async function progress(dir, ticket) {
  if (!ticket) return null
  const raw = await readEvidence(dir, 'requests/' + ticket + '/progress.json', 131072).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (!raw) return { state: 'waiting', message: 'Waiting for your agent' }
  const data = JSON.parse(raw)
  check(
    data.ticket === ticket &&
      ['ready', 'working', 'paused'].includes(data.state) &&
      typeof data.message === 'string',
    'Unreadable agent update.'
  )
  return data
}
const elapsedOf = (data) => (Number.isSafeInteger(data.elapsed) && data.elapsed >= 0 ? data.elapsed : 0)
// A client can move on without accepting the agent's result. Keep the time
// already spent, even when a broken status file forces us to skip the last step.
async function timeBeforeWithdrawal(work, ticket) {
  const update = await progress(work, ticket).catch(() => null)
  if (!Number.isSafeInteger(update?.elapsed)) return 0
  const delta =
    update.state === 'working' && Number.isSafeInteger(update.at)
      ? Math.max(0, Date.now() - update.at)
      : 0
  return elapsedOf(update) + delta
}
const info = (data) => ({
  state: data.state,
  message: data.message.slice(0, 260),
  at: data.at,
  ...(Number.isSafeInteger(data.elapsed) ? { elapsed: elapsedOf(data) } : {}),
  ...(typeof data.phase === 'string' ? { phase: data.phase.slice(0, 20) } : {}),
})
async function inventory(root) {
  const rows = []
  for (const d of await fs.readdir(root, { withFileTypes: true })) {
    if (!pathId(d.name) || !d.isDirectory()) continue
    const dir = path.join(root, d.name)
    try {
      const s = await optional(path.join(dir, 'state.json'))
      if (!s) continue
      const row = record(d.name, s)
      if (s.ticket)
        try {
          check((await fs.lstat(path.join(dir, 'work'))).isDirectory(), 'Invalid work folder.')
          row.progress = info(await progress(path.join(dir, 'work'), s.ticket))
        } catch {
          row.progress = { state: 'paused', message: 'Check handoff' }
        }
      rows.push(row)
    } catch {
      rows.push({ id: d.name, broken: true, title: 'Unreadable project', updated: 0 })
    }
  }
  return rows.sort((a, b) => b.updated - a.updated)
}

// Compare with the current bundle when the client asks for a ticket, including
// a previously prepared one. Old kits and deliberate local edits are valid.
async function instructionDifferences(work, tools, s) {
  const differences = []
  const names = Object.keys(tools)
  for (const name of [...names, 'AGENTS.override.md']) {
    try {
      const text = await readEvidence(work, name, 1024 * 1024)
      if (text !== tools[name]) differences.push(name)
    } catch (e) {
      if (e.code !== 'ENOENT' || name in tools) differences.push(name)
    }
  }
  if (s.briefHash) {
    for (const name of ['brief.txt', 'requests/' + s.ticket + '/brief.txt']) {
      try {
        if (hash(await readEvidence(work, name, 4 * 1024 * 1024)) !== s.briefHash) differences.push(name)
      } catch {
        differences.push(name)
      }
    }
  }
  return differences
}

async function prepare(work: string, s, text: string, load, tools: Record<string, string>, cli: string) {
  const { role, turn, held, done } = roleOf(s.job.order)
  check(
    !held && !done && typeof text === 'string' && text.length < 500000,
    'This assignment is not available.'
  )
  const ticket = uid()
  await ordinary(work)
  // Install the allowlisted kit once, keeping local edits and previous takes.
  for (const [name, value] of Object.entries(tools)) {
    const parts = name.split('/')
    let dir = work
    for (const part of parts.slice(0, -1)) {
      dir = path.join(dir, part)
      await ordinary(dir)
    }
    const file = path.join(work, name)
    try {
      await fs.writeFile(file, value, { flag: 'wx' })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
  }
  for (const sub of ['requests', 'feedback', 'inputs']) await ordinary(path.join(work, sub))
  const folder = path.join(work, 'requests', ticket)
  await fs.mkdir(folder)
  const reference = await load(s.job.source)
  await write(path.join(work, 'reference.png'), png(reference.data))
  if (s.job.sheet) {
    const sheet = await load(s.job.sheet)
    await write(path.join(work, angleFile(sheet)), Buffer.from(sheet.data.split(',')[1], 'base64'))
  }
  const list = []
  const { order, takes, decision } = s.job
  const input = (order.retouch || order.specialists) && lastPainting(order)
  // A cutout can also be imported at likeness review. Use the reviewed take
  // after approval and the newest drawing when a new review is still pending.
  const approved =
    order.specialists &&
    !order.retouch &&
    input &&
    decision.findLast(
      (d) =>
        d.turn > input.turn && d.outcome === 'approve' && order.history[d.turn - 1]?.role === 'artReview'
    )
  const selected = approved
    ? takes.find((a) => a.id === approved.asset)
    : input &&
      takes.findLast(
        (a) =>
          a.kind === 'drawing' &&
          (a.turn === input.turn || (role === 'artReview' && !order.retouch && a.turn === turn))
      )
  const revision = order.history?.at(-1)?.outcome === 'revise'
  const prior =
    order.specialists &&
    (['physics', 'animator', 'facial', 'motionReview', 'delivery'].includes(role) ||
      (role === 'rigger' && revision)) &&
    lastRig(order)
  const model = prior && takes.findLast((a) => a.kind === 'rig' && a.turn === prior.turn)
  if (prior)
    check(
      model?.name === path.basename(prior.evidence[0]),
      'The selected rig is missing from this project.'
    )
  let painting, rig
  for (const [i, meta] of s.job.takes.entries()) {
    const a = await load(meta)
    const ext = a.kind === 'rig' ? '.iki' : a.layers ? '.layers.json' : '.png'
    const dest = 'inputs/take-' + (i + 1) + ext
    if (selected === meta) painting = dest
    if (model === meta) rig = dest
    const data =
      a.kind === 'rig'
        ? a.data
        : a.layers
          ? JSON.stringify({ format: 'kanadeus-layers-1', painting: a.data, layers: a.layers })
          : png(a.data)
    await write(path.join(work, dest), data)
    const note =
      selected === meta
        ? ' — selected ' +
          (role === 'rigger' ? 'approved ' : '') +
          (a.layers ? 'stack' : 'painting') +
          '. Use this version.'
        : model === meta
          ? ' — selected rig from turn ' + prior.turn + ' (' + prior.evidence[0] + '). Use this version.'
          : ''
    list.push('Take ' + (i + 1) + ' is available at ' + dest + note)
  }
  for (const n of s.job.notes)
    if (n.preview) {
      check(
        Number.isSafeInteger(n.number) && n.number > 0 && n.preview.startsWith('data:image/png;base64,'),
        'Check the note preview.'
      )
      const name = 'pin-' + n.number + '.png'
      await write(path.join(work, 'feedback', name), png(n.preview))
      await write(path.join(folder, name), png(n.preview))
    }
  const finish = role === 'one-shot' ? 'painting.layers.json character.iki' : 'your-reply.json'
  const minutes = s.job.order.minutes
  const protocol = [
    'Kanadeus local assignment. Only handle this step. Do not start another agent.',
    'Work in this folder. Use ' +
      cli +
      ' for every kanadeus command below and in the guides. The tools are built in. Preserve earlier work and run only trusted drawing or motion modules.',
    'At each meaningful milestone run ' +
      cli +
      ' status ' +
      ticket +
      ' "short update for the client". For a blocker use ' +
      cli +
      ' pause ' +
      ticket +
      ' "what is needed".',

    'The studio clock runs from begin until pause or finish. Resume with status. ' +
      (minutes ? 'This brief has a shared target of ' + minutes + ' minutes. ' : 'No time target. ') +
      Math.floor((s.elapsed || 0) / 1000) +
      ' seconds of earlier agent time recorded for this commission.',
    role === 'one-shot'
      ? 'Report each phase when it starts. Use --phase plan, paint, rig, animate or review on status. Example: ' +
        cli +
        ' status ' +
        ticket +
        ' "Painting the layers" --phase paint. Add --preview on the same command when ready. Update the phase again if you go back for fixes.'
      : 'The studio already knows your phase from the assigned role.',

    'Show your actual work on the client’s canvas. When available, share a rough drawing, finished painting, retouch and playable rehearsal for your assigned step. Run ' +
      cli +
      ' status ' +
      ticket +
      ' "short caption for this milestone" --preview relative/file.png (or relative/character.iki). Use only your own output in this folder. Up to 8 different previews, 16 MB each. For larger files share a smaller PNG. Keep working after each update. Previews do not deliver the assignment.',
    ...(['one-shot', 'artist', 'retoucher'].includes(role)
      ? [
          'Show the drawing as it develops. Between rough and full painting, attach a real PNG when clothing, eyes or hair first read. Aim for one or two intermediate views, about every 3–5 minutes of active drawing when there is visible change. Use a small crop if the rest is incomplete. Name what changed and what is still unfinished. Save slots for the painting and rehearsal. Never show the reference as progress.' +
            ' Label PNGs with --kind rough, detail, painting or retouch. Share a finished area of an unfinished study with --preview study.png --crop x,y,width,height using real pixel coordinates. This saves only the detail. Or share an existing crop with --preview eyes.png --kind detail.',
        ]
      : []),
    'To deliver, run ' +
      cli +
      ' finish ' +
      ticket +
      ' ' +
      finish +
      ' with your actual relative filenames. Use forward slashes. Keep all evidence in this folder. Do not edit the session, inputs or requests folders.',
    ...list,
    text,
  ].join('\n\n')
  for (const location of [folder, work]) {
    await json(path.join(location, 'commission.json'), s.job.order)
    await write(path.join(location, 'brief.txt'), protocol)
  }
  s.briefHash = hash(protocol)
  await json(path.join(work, 'session.json'), {
    ticket,
    turn,
    role,
    painting,
    rig,
    briefHash: s.briefHash,
  })
  return ticket
}

async function collect(work, s, data) {
  const { role } = roleOf(s.job.order)
  if (role !== 'one-shot') {
    try {
      handoff(s.job.order, data.reply)
    } catch (e) {
      check(false, e.message)
    }
    for (const name of data.reply.evidence) await readEvidence(work, name, Infinity, false)
  }
  const expected = deliveryFiles(role, data.reply, data.files)
  check(
    Array.isArray(data.files) &&
      data.files.length === expected.length &&
      expected.every((file, i) => file === data.files[i]),
    'The delivery does not match the requested stage.'
  )
  const files = []
  for (const name of expected) {
    files.push({ name: path.basename(name), data: await readEvidence(work, name, 50 * 1024 * 1024) })
  }
  return { reply: role === 'one-shot' ? null : data.reply, files }
}

// The versioned state is authoritative. If a separate process holds the
// worker file open, a late result is still rejected by the ticket check.
async function retireSession(work) {
  try {
    await json(path.join(work, 'session.json'), { ticket: null })
  } catch (error) {
    console.warn('Could not clear the inactive worker session:', error.message)
  }
}

export function library(root: string, tools: Record<string, string>, executable: string) {
  // The executable can live outside PATH, including in a folder with spaces.
  const cli =
    process.platform === 'win32'
      ? "& '" + executable.replaceAll("'", "''") + "'"
      : "'" + executable.replaceAll("'", "'\\''") + "'"
  // A single writer makes the version check and state replacement indivisible across tabs.
  let tail: Promise<unknown> = Promise.resolve()
  return send
  function send<K extends keyof LibraryResponses>(op: K, body: object): Promise<LibraryResponses[K]>
  function send(op: string, body: object): Promise<unknown>
  function send(op: string, body: object): Promise<unknown> {
    const p = tail.then(() => dispatch(op, body))
    tail = p.catch(() => {})
    return p
  }
  async function dispatch(op, b) {
    if (op === 'list') return inventory(root)
    const { id } = b
    check(pathId(id), 'Invalid character.')
    const dir = path.join(root, id),
      state = path.join(dir, 'state.json'),
      work = path.join(dir, 'work')
    await ordinary(dir)
    const s = await optional(state)
    const assetFile = (a) => {
      const key = a.hash || a.id
      check(/^[0-9a-f]{64}$/.test(key), 'Invalid artwork identity.')
      return path.join(dir, key + '.json')
    }
    const load = async (meta) => {
      const data = await optional(assetFile(meta))
      check(
        data && score(data) === (meta.hash || meta.id),
        'A stored painting or rig changed. Open your last project export.'
      )
      return { ...meta, ...data }
    }
    if (op === 'save') {
      check(
        (s?.version ?? 0) === b.version,
        'A newer copy exists. Export this tab before reopening from the library.',
        409
      )
      const j = b.job
      check(
        j?.format === 'kanadeus-1' && !j.edition && Array.isArray(j.takes) && Array.isArray(j.notes),
        'Invalid character data.'
      )
      if (j.order) j.order = savedCommission(j.order)
      angleBrief(j.angles, j.sheet)
      if (j.sheet)
        check(
          j.source && j.sheet.id !== j.source.id && !j.sheet.hash,
          'Attach a separate angle guide to an illustration.'
        )
      check(
        !s?.job.source || j.source?.id === s.job.source.id,
        'Start a new character for a different illustration.'
      )
      const old = new Set(s ? entries(s.job).map((a) => a.hash || a.id) : [])
      for (const a of entries(j)) {
        const file = assetFile(a)
        if (!old.has(a.hash || a.id)) {
          const blob = b.uploads?.[a.hash || a.id]
          check(
            typeof blob?.data === 'string' && score(blob) === (a.hash || a.id),
            'Check the uploaded artwork.'
          )
          await json(file, { data: blob.data, layers: blob.layers })
        }
      }
      let ticket = s?.ticket || null
      if (j.accepted != null) {
        check(
          j.order &&
            !ticket &&
            j.takes.some((a) => a.id === j.accepted && a.kind === 'rig') &&
            (j.order.workflow === 'one-shot' || nextStage(j.order).done),
          'Finish the current request and select a delivered rig before accepting.'
        )
      }
      if (b.receipt) check(ticket === b.receipt, 'A newer request has replaced this result.', 409)
      let previews = s?.previews || []
      let elapsed = s?.elapsed || 0
      if (b.receipt) {
        const update = await progress(work, ticket)
        check(update.state === 'ready', 'The request has no delivery yet.')
        previews = [...previews, ...milestones(ticket, update)].slice(-12)
        elapsed += elapsedOf(update)
      }
      if (ticket && (b.receipt || !activeStep(s.job.order, j.order) || !sameTakes(s.job, j))) {
        await ordinary(work)
        if (!b.receipt) elapsed += await timeBeforeWithdrawal(work, ticket)
        ticket = null
      }
      const value = {
        title:
          !s?.job.source && j.source && s?.title === 'Untitled commission'
            ? titleOf(b.title)
            : s?.title || titleOf(b.title),
        version: b.version + 1,
        job: j,
        updated: Date.now(),
        thumb: validThumb(b.thumb) ? b.thumb : s?.thumb,
        previews,
        elapsed,
        ticket,
        ...(ticket ? { signature: s.signature, briefHash: s.briefHash } : {}),
      }
      await json(state, value)
      if (s?.ticket && !ticket) await retireSession(work)
      return record(id, value)
    }
    check(s, 'Character unavailable.', 404)
    if (op === 'open') {
      const job = s.job
      if (job.source) job.source = await load(job.source)
      if (job.sheet) job.sheet = await load(job.sheet)
      job.takes = await Promise.all(job.takes.map(load))
      return { record: record(id, s), job }
    }
    if (op === 'rename') {
      check(s.version === b.version, 'Reopen the library before renaming.', 409)
      s.title = titleOf(b.title)
      s.version++
      s.updated = Date.now()
      await json(state, s)
      return record(id, s)
    }
    if (op === 'request') {
      check(
        s.version === b.version && s.job.order && s.job.source && !s.job.accepted,
        'Reopen this project to prepare its current brief.',
        409
      )
      const signature = hash(b.text)
      if (s.ticket && s.signature !== signature) return { record: record(id, s), outdated: true }
      if (!s.ticket) {
        s.signature = signature
        s.ticket = await prepare(work, s, b.text, load, tools, cli)
        s.version++
        await json(state, s)
      }
      return {
        record: record(id, s),
        folder: work,
        differences: await instructionDifferences(work, tools, s),
        request:
          'In the following Kanadeus work folder, run ' +
          cli +
          ' begin ' +
          s.ticket +
          ' and follow the printed assignment for this step only. Report progress and deliver with the same executable as instructed.\n\n' +
          work,
      }
    }
    if (op === 'preview') {
      check(
        /^[a-f0-9]{16}$/.test(b.ticket) &&
          typeof b.key === 'string' &&
          /^[a-f0-9]{64}\.(png|iki)$/.test(b.key),
        'Invalid preview.'
      )
      await ordinary(work)
      const list =
        s.ticket === b.ticket ? milestones(s.ticket, await progress(work, s.ticket)) : s.previews || []
      check(
        list.some((p) => p.ticket === b.ticket && p.key === b.key),
        'Preview unavailable.',
        404
      )
      const bytes = await readEvidence(
        work,
        'requests/' + b.ticket + '/' + b.key,
        16 * 1024 * 1024,
        'bytes'
      )
      check(hash(bytes) === b.key.slice(0, 64), 'This preview changed. Ask for a fresh update.')
      return {
        data: b.key.endsWith('.png')
          ? 'data:image/png;base64,' + bytes.toString('base64')
          : bytes.toString('utf8'),
      }
    }
    check(
      s.ticket && s.ticket === b.ticket,
      'This request is no longer active. Reopen the character.',
      409
    )
    await ordinary(work)
    if (op === 'cancel') {
      check(s.version === b.version, 'Reload the current version before canceling.', 409)
      s.elapsed = (s.elapsed || 0) + (await timeBeforeWithdrawal(work, s.ticket))
      s.ticket = null
      s.version++
      await json(state, s)
      await retireSession(work)
      return record(id, s)
    }
    check(op === 'status' || op === 'result', 'Unknown request.', 404)
    const data = await progress(work, s.ticket)
    if (op === 'status') {
      const recent = Array.isArray(data.recent)
        ? data.recent
            .slice(-3)
            .filter((t) => typeof t === 'string' && t !== data.message)
            .map((t) => t.slice(0, 260))
        : []
      return { ...info(data), previews: milestones(s.ticket, data), recent }
    }
    check(data.state === 'ready', 'The agent has not finished this step.')
    return collect(work, s, data)
  }
}
