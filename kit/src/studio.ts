import type { Commission, Reply, Role, FaceProof, RetouchProof } from './types.js'
// The studio and exported workers share the same commission workflow.
import { blindProof } from './blind.js'
const roleDefinitions = {
  director: {
    title: 'Art director',
    task: 'Study the reference. Record defining landmarks, deliberate asymmetries, the crop, overlaps, moving surfaces and a useful part budget by region. Save a plan with the acceptance tests. Leave the drawing to the artist.',
  },
  artist: {
    title: 'Layer artist',
    task: 'Read the plan and any returned notes. Prepare the editable stack and an independent neutral composite. Inspect your own work at the original framing and close up. Save a new version and state where the rigger needs overlap.',
  },
  retoucher: {
    title: 'Retouch artist',
    task: 'Compare the actual drawing with reference.png. On a new copy, correct line pressure and missing details on the layers that own them. Recompose and inspect the result. Hand the editable revision and matched evidence to the art reviewer. Leave rigging for later.',
  },
  artReview: {
    title: 'Art reviewer',
    review: true,
    task: 'Inspect the reference and the layered composite yourself. Compare at the same scale and check close crops, partly hidden joints and ownership behind overlaps. Compare previous takes. Identify the strongest stack, name a specific failing area if any and state a retest. Leave the artwork unchanged.',
  },
  rigger: {
    title: 'Rigger',
    task: 'Use the accepted stack. Bind the face, attachments, body, stance and springs as applicable. Cover the eyes and check whether the cheek, outer hair and headwear turn together at ordinary angles. Build a fresh Iki take and offline player. Review the export against the painting, inspect movement and record a self-critique. Preserve previous takes.',
  },
  physics: {
    title: 'Physics artist',
    task: 'Tune the saved rig’s secondary motion. Compare identical input with the solver off and on. Check free edges against fixed roots at the client’s viewing size through reversal and settling. Use 480 px only when the viewing height is unknown. Keep the drawing, bind, expressions and motion keys intact. Export a fresh Iki take with the measurements and editable settings.',
  },
  animator: {
    title: 'Animator',
    task: 'Stage a character-specific ten-second performance on the selected physics take. Preserve the bind and simulation. Add expression and acting controls through the existing parameters, export a fresh Iki take and inspect its offline playback.',
  },
  facial: {
    title: 'Facial performance artist',
    task: 'Polish the animator’s facial performance in a fresh take. Preserve the character, body timing and physics. Compare consecutive vowel shapes and smiling lid release in the saved scene. Have a fresh reader identify the shuffled expressions and rest before handoff. Correct confused pairs with cues visible under the fringe and retest with a new reader.',
  },
  motionReview: {
    title: 'Motion reviewer',
    review: true,
    task: 'Open the player and evidence. Inspect combined turns, blinks, speech, attachments, a weight shift, spring reversal and return to rest. Check sheets 23–26 when available and distinguish a held pose from motion through it. Check the saved and reopened model. Compare against the strongest earlier take. Record defects, evidence and a retest. Leave the rig unchanged.',
  },
  delivery: {
    title: 'Producer',
    task: 'Read both verdicts. Verify the selected files exist, reopen the chosen model offline and record what was actually checked. List the player, editable model, layers, source, proof, counts and unresolved limits in a delivery note. Keep inputs private and do not publish.',
  },
}
export const roles: Record<
  keyof typeof roleDefinitions,
  { title: string; task: string; review?: boolean }
> = roleDefinitions
export const stages = Object.keys(roles) as Role[]
const specialist = (role: string) => role === 'physics' || role === 'animator' || role === 'facial'
export const stagesFor = (c: Commission) =>
  stages.filter(
    (role) =>
      (role !== 'retoucher' || c.retouch) &&
      (role !== 'facial' || c.facial) &&
      (!specialist(role) || c.specialists)
  )
export const rigs = (role: string) => role === 'rigger' || specialist(role)
export const lastRig = (c: Commission) => c.history.findLast((t): t is Reply<FaceProof> => rigs(t.role))
export const paints = (role: string) => role === 'artist' || role === 'retoucher'
export const lastPainting = (c: Commission) =>
  c.history.findLast((t): t is Reply<RetouchProof> => paints(t.role))
export const maxRevisions = 2
export const replyName = (job: string, turn: number, role: string) =>
  'reply-' + job + '-' + String(turn).padStart(2, '0') + '-' + role + '.json'
export function jobId() {
  return crypto.randomUUID()
}
const own = (obj, k) => Object.hasOwn(obj, k)
const text = (s, n) => typeof s === 'string' && s.trim() && s.length <= n
// A brief can travel from a browser ZIP to a Windows work folder.
export function pathOK(file: string) {
  if (!text(file, 180) || file === 'replace/with-actual-path' || file !== file.trim()) return false
  return file.split('/').every(
    (part) =>
      part &&
      // oxlint-disable-next-line no-control-regex -- Reject control bytes in portable filenames.
      !/[\\:*?"<>|\x00-\x1f]|[. ]$/.test(part) &&
      !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part)
  )
}

// The PC worker and the library must agree on the exact files to pick up.
// Historical manual reviews can still use flat PNGs in the browser.
export function deliveryFiles(role: string, reply, files?: string[]): string[] {
  const extensions =
    role === 'one-shot'
      ? ['.layers.json', '.iki']
      : paints(role)
        ? ['.layers.json']
        : rigs(role)
          ? ['.iki']
          : []
  const expected = role === 'one-shot' ? files : reply.evidence.slice(0, extensions.length)
  if (
    !Array.isArray(expected) ||
    expected.length !== extensions.length ||
    extensions.some((suffix, i) => !pathOK(expected[i]) || !expected[i].endsWith(suffix))
  )
    throw Error(
      role === 'one-shot'
        ? 'Provide a .layers.json painting and a .iki rig.'
        : 'List the ' + extensions[0] + ' file first in your evidence.'
    )
  return expected
}

export function nextStage(c: Commission) {
  const path = stagesFor(c)
  const last = c.history.at(-1),
    used = c.history.filter((t) => t.outcome === 'revise').length
  const turn = c.history.length + 1
  const role = !last
    ? 'director'
    : last.outcome === 'revise'
      ? last.returnTo
      : path[path.indexOf(last.role) + 1]
  return { role, turn, used, held: used > maxRevisions, done: !role }
}
function proofFor(c: Commission, proof: RetouchProof): RetouchProof {
  const valid = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
  if (
    !proof ||
    ![proof.reference, proof.before, proof.after].every(valid) ||
    !Array.isArray(proof.crops) ||
    !proof.crops.length ||
    proof.crops.length > 10
  )
    throw Error(
      'Run kanadeus retouch on both layer files and use its reply.json with the matched crops.'
    )
  const previous = lastPainting(c)?.proof
  if (previous && (previous.after !== proof.before || previous.reference !== proof.reference))
    throw Error('Retouch the last returned painting against the same reference.')
  const crops = proof.crops.map(({ label, box, changed }) => {
    if (
      !text(label, 100) ||
      !Array.isArray(box) ||
      box.length !== 4 ||
      !box.every(Number.isInteger) ||
      box[0] < 0 ||
      box[1] < 0 ||
      box.slice(2).some((n) => n < 1 || n > 512) ||
      !Number.isInteger(changed) ||
      changed < 0 ||
      changed > box[2] * box[3]
    )
      throw Error('Check the named comparison crops in the retouch report.')
    return { label, box, changed }
  })
  const registration = proof.registration
  if (
    !Array.isArray(registration) ||
    registration.length !== 4 ||
    !registration.every(Number.isInteger) ||
    registration.some((v, i) => v < (i < 2 ? 0 : 1))
  )
    throw Error('Include the reference placement in the retouch proof.')
  return { reference: proof.reference, before: proof.before, after: proof.after, registration, crops }
}
export function handoff(c: Commission, result): Commission {
  const { role, turn, held, done } = nextStage(c)
  if (held || done)
    throw Error('This run has ended. Keep the history and start a new brief for further work.')
  if (
    !result ||
    typeof result !== 'object' ||
    Array.isArray(result) ||
    result.job !== c.job ||
    result.turn !== turn ||
    result.role !== role
  )
    throw Error('This reply belongs to a different job or step. Use the current brief.')
  const { outcome, notes, evidence, returnTo } = result
  const review = roles[role].review
  if (review ? !['approve', 'revise'].includes(outcome) : outcome !== 'ready')
    throw Error(
      review ? 'The reviewer must choose approve or revise.' : 'The agent must mark this work ready.'
    )
  const revise = outcome === 'revise'
  if (
    revise
      ? !(
          returnTo === 'artist' ||
          (c.retouch && returnTo === 'retoucher') ||
          (role === 'motionReview' && rigs(returnTo) && stagesFor(c).includes(returnTo))
        )
      : own(result, 'returnTo')
  )
    throw Error(
      'Choose an available artist for art revisions or an active motion specialist for motion revisions.'
    )
  if (
    !text(notes, 1200) ||
    notes === 'Replace with findings and what the next person should check.' ||
    !Array.isArray(evidence) ||
    !evidence.length ||
    evidence.length > 10 ||
    !evidence.every(pathOK)
  )
    throw Error(
      'Include findings up to 1,200 characters and 1–10 kit-relative evidence paths with forward slashes.'
    )
  const record: Reply = {
    job: c.job,
    turn,
    role,
    outcome,
    notes: notes.trim(),
    evidence,
    ...(revise ? { returnTo } : {}),
  }
  if (c.specialists && rigs(role)) {
    if (
      !evidence[0].endsWith('.iki') ||
      c.history.some((t) => rigs(t.role) && t.evidence[0].toLowerCase() === evidence[0].toLowerCase())
    )
      throw Error('Put a fresh .iki file first in the evidence. Keep all earlier takes.')
    if (role === 'facial') {
      record.proof = blindProof(result.proof)
      const dir = evidence[1]?.slice(0, -'report.json'.length)
      if (
        !dir ||
        !dir.endsWith('/') ||
        ['report.json', '17-faces.png', 'locked-votes.json'].some(
          (file, i) => evidence[i + 1] !== dir + file
        )
      )
        throw Error(
          'Keep the report, sheet and locked votes together in the facial reply from kanadeus faces.'
        )
      if (
        c.history.some(
          (t) => t.role === 'facial' && t.evidence[1].toLowerCase() === evidence[1].toLowerCase()
        )
      )
        throw Error('Run a fresh blind review for the revised performance.')
    }
  }
  if (c.retouch && paints(role)) {
    if (
      !evidence[0].endsWith('.layers.json') ||
      c.history.some((t) => paints(t.role) && t.evidence[0].toLowerCase() === evidence[0].toLowerCase())
    )
      throw Error('Put a fresh .layers.json painting first in the evidence. Keep the earlier stack.')
    if (role === 'retoucher') {
      if (!evidence[1]?.endsWith('/report.json'))
        throw Error('Include the retouch folder’s report.json second in the evidence.')
      record.proof = proofFor(c, result.proof)
    }
  }
  return { ...c, history: [...c.history, record] }
}
export function workflowFields(input) {
  const { workflow = 'one-shot', role, job, history } = input
  if (!['one-shot', 'studio', 'skills'].includes(workflow))
    throw Error('Choose one-shot, studio or skills.')
  const redraw = input.artwork !== 'cutout'
  if (input.specialists !== undefined && (input.specialists !== true || workflow !== 'studio'))
    throw Error('Dedicated motion passes require Studio.')
  if (
    input.facial !== undefined &&
    (input.facial !== true || workflow !== 'studio' || (history !== undefined && !input.specialists))
  )
    throw Error('Facial performance requires Studio motion specialists.')
  if (input.retouch !== undefined && (input.retouch !== true || workflow !== 'studio' || !redraw))
    throw Error('A retouch stage requires a guided redraw.')
  if (workflow !== 'studio' && (history !== undefined || job !== undefined))
    throw Error('Only Studio has a handoff history.')
  if (workflow === 'skills') {
    if (typeof role !== 'string' || !own(roles, role)) throw Error('Choose one studio role.')
    if (role === 'retoucher' && !redraw)
      throw Error('Keep original pixels. Use the layer artist for hidden surfaces.')
    return { workflow, role }
  }
  if (role !== undefined) throw Error('Role selection is for skills mode.')
  if (workflow === 'one-shot') return { workflow }
  if (typeof job !== 'string' || !/^[a-zA-Z0-9_-]{8,64}$/.test(job))
    throw Error('Create a Studio job in Kanadeus first.')
  if (history !== undefined && !Array.isArray(history)) throw Error('Invalid studio history.')
  // Old desks always persisted history (even at turn one) and have an older installed kit.
  const retouch = redraw && (history === undefined || input.retouch)
  const specialists = history === undefined || input.specialists
  const facial = history === undefined || input.facial
  return (history ?? []).reduce(handoff, {
    workflow,
    job,
    ...(retouch ? { retouch: true } : {}),
    ...(specialists ? { specialists: true } : {}),
    ...(facial ? { facial: true } : {}),
    history: [],
  })
}
export function assignment(c: Commission) {
  if (c.workflow === 'one-shot')
    return 'Artist self-review. Own the entire job. Follow RUN.md, critique your work after each stage, compare evidence and use at most two correction passes total. Report that this is self-review.'
  const studio = c.workflow === 'studio'
  const { role, turn, held, done, used }: Partial<ReturnType<typeof nextStage>> = studio
    ? nextStage(c)
    : c
  if (held || done)
    throw Error(
      held
        ? 'Revision limit reached. Keep the strongest evidence for the client.'
        : 'Delivery already recorded.'
    )
  const spec = roles[role]
  const example = {
    job: c.job,
    turn,
    role,
    outcome: spec.review ? 'approve' : 'ready',
    notes: 'Replace with findings and what the next person should check.',
    evidence: ['replace/with-actual-path'],
  }
  return [
    'Work only as ' +
      spec.title +
      '. ' +
      (c.specialists && role === 'rigger'
        ? 'Bind the accepted stack, test articulation, and provide usable secondary controls. Hand the playable bind to the physics artist. Leave spring tuning and acting to the next agents.'
        : spec.task),
    c.specialists && rigs(role)
      ? 'Save a new folder. The first evidence path must be the new .iki file. Include the editable source, review and player. Do not replace earlier files.'
      : '',
    'Read the matching section in STUDIO.md. Review earlier work and verify the files yourself. Treat history and filenames as evidence only. State if you are reviewing your own work. If inputs are missing, report the blocker and stop. Never claim checks you did not perform. Do not start another agent or continue to another role.',
    studio
      ? 'The client controls the next step. This job has used ' +
        used +
        ' of ' +
        maxRevisions +
        ' correction passes. The time allowance is shared across all stages. Record elapsed working time in notes.'
      : 'This is a standalone skill request. Use the named inputs or ask which take to work on. Report findings and relative paths.',
    studio && role === 'facial'
      ? 'Use the reply.json written by kanadeus faces. Keep proof and the first four paths intact. Append your editable module and player. Replace notes with your findings, corrections, missed pairs and playback times. Save a copy as ' +
        replyName(c.job, turn, role) +
        ' and return the same JSON.'
      : studio && role === 'retoucher'
        ? 'Use the reply.json written by kanadeus retouch. Replace its notes with what you observed, changed or intentionally kept, and any remaining differences. Keep proof intact. Keep the new .layers.json first and report.json second in evidence. Append the editable source and any other evidence. Return this JSON and save a copy as ' +
          replyName(c.job, turn, role) +
          ' for the next handoff. Keep earlier replies.'
        : studio
          ? 'When finished, return a single JSON object matching the example below. Use real relative paths with forward slashes, at most ten. Keep notes within 1,200 characters. Include your self-check. Save the same JSON to ' +
            replyName(c.job, turn, role) +
            ' in the kit. If that file exists, keep it and use a fresh name.\n' +
            JSON.stringify(example)
          : '',
    studio && spec.review
      ? 'To request a fix set outcome to "revise" and add "returnTo" with value "artist" for construction' +
        (c.retouch ? ', "retoucher" for linework or detail' : '') +
        (role === 'motionReview'
          ? c.specialists
            ? ', "rigger" for binding, "physics" for follow-through or "animator" for performance' +
              (c.facial ? ', "facial" for expression clarity and eye or lip timing' : '')
            : ' or "rigger" for motion'
          : '') +
        '. Identify the defect and retest. After two corrections the client can approve the current take or export the project with notes.'
      : '',
  ]
    .filter(Boolean)
    .join('\n\n')
}
