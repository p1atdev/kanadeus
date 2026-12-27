import type { Project } from './project-types.js'
import type { nextStage } from '../kit/src/studio.js'
import type { assessment } from '../kit/src/commission.js'
import type { FaceProof } from '../kit/src/types.js'
type Step = ReturnType<typeof nextStage> | null
import { roles, stagesFor, maxRevisions } from '../kit/src/studio.js'
import { faceSummary } from '../kit/src/blind.js'
import { $, tag } from './ui.js'
import { earlierNote } from './project.js'

const briefs = {
  artist: 'Prepare artist brief',
  retoucher: 'Retouch brief',
  rigger: 'Prepare rigger brief',
  physics: 'Physics brief',
  animator: 'Animator brief',
  facial: 'Facial performance brief',
}

// Compute one instruction per state. Only the handoff changes by workspace.
// Client review and finished projects use the same guidance in both modes.
function guidance(job: Project, s: Step, connected: boolean, revision: boolean, hasScene: boolean) {
  if (s?.done)
    return 'The producer has recorded delivery. Export your project to keep the takes and history.'
  if (s?.held)
    return 'No revisions left. Reopen the last review to approve the take, or export your work.'
  if (s && roles[s.role].review && s.used >= maxRevisions)
    return 'No revisions left. Approve this take to continue, or export your work and notes.'
  if (!s && job.takes.length) {
    if (job.notes.some((n) => !earlierNote(job, n)))
      return 'Choose Return with notes for a revision. You can export a copy anytime.'
    if (!connected && !job.takes.some((a) => a.kind === 'rig'))
      return 'Drawing loaded. Choose Import take again and open the .iki rig to watch it move.'
    if (!connected && !job.takes.some((a) => a.kind === 'drawing'))
      return 'Rig loaded. Choose Import take again and open the .layers.json drawing to inspect its layers.'
    return 'Compare the motion with your original. To request changes, pin a detail and choose Keep note.'
  }
  if (revision) {
    const title = roles[s.role].title.toLowerCase()
    if (connected)
      return 'Your notes and marked frames are ready. Copy a new request for the ' + title + '.'
    return (
      'Review the corrections and download the new brief for the ' +
      title +
      '. ' +
      s.used +
      ' of ' +
      maxRevisions +
      ' revisions used.'
    )
  }
  if (connected && (!s || !roles[s.role].review)) {
    const prompt = s
      ? {
          director: 'Ask the director to plan the layers and movement.',
          artist: 'The artist will use your plan to paint the layers.',
          retoucher:
            'Use a fresh chat to compare the drawing with the original and refine line pressure and details.',
          rigger: 'Send the approved painting to your rigger.',
          physics:
            'Ask the physics specialist to tune how the hair and fabric follow a turn and settle.',
          animator: 'Ask the animator to stage the client scene on the rig with physics.',
          facial: 'Ask the facial artist to polish the acting and collect a blind expression read.',
          delivery: 'Ask the producer to check the chosen files and record delivery.',
        }[s.role]
      : 'One artist will paint, rig and review the whole commission.'
    return s ? prompt : prompt + ' Copy the request into your agent chat. The result will appear here.'
  }
  if (!s)
    return 'Choose Import take. Select the .layers.json drawing and .iki rig together or separately.'
  const instructions = {
    director: 'Start with the brief. Bring back the director’s JSON reply to move on to the painting.',
    artist: job.order.retouch
      ? 'Choose Prepare artist brief, then Copy agent request. Paste it in your agent chat. Import the .layers.json drawing, then load the reply.'
      : 'Choose Prepare artist brief, then Copy agent request. Paste it in your agent chat. Import the .layers.json painting or a flat PNG, then load the reply.',
    retoucher:
      'Give a fresh artist the retouch brief. Import the new .layers.json painting and its comparison reply.',
    artReview: job.order.retouch
      ? 'Check the retouch against the original and the earlier drawing before approving it for rigging.'
      : 'Check the silhouette, expression and overlaps against the original. You can decide here or ask a reviewer.',
    rigger:
      'Pass the approved painting to your rigger. Import the Iki file and the rigger’s reply when ready.',
    physics:
      'Give the rigger’s take to the physics artist to tune how the hair and fabric settle. Import the new .iki file and reply.',
    animator:
      'Give the animator the rig with physics. Import the new .iki file and the animator’s reply to review the scene.',
    facial:
      'Polish gaze, blinks and speech on the animated take. Import the new .iki and the reply scored by a fresh reader.',
    motionReview: hasScene
      ? 'Watch two loops at normal speed. Check the acting, the cloth after a turn and the return to rest.'
      : 'Select the rig and check for a client scene. The standard exercise alone cannot show how the character follows your brief.',
    delivery:
      'Give the final brief to the producer to verify the files. Load the delivery reply for the record.',
  }
  return instructions[s.role] + ' ' + s.used + ' of ' + maxRevisions + ' revisions used.'
}

function requestButton(job: Project, step: Step, connected: boolean, revision: boolean) {
  if (!step && job.takes.length && job.notes.some((n) => !earlierNote(job, n)))
    return ['Return with notes', 'secondary']
  if (connected) {
    if (roles[step?.role]?.review) return ['Ask a reviewer', 'secondary']
    return [revision ? 'Prepare revision request' : 'Get agent request', 'primary']
  }
  return revision
    ? ['View revision brief', 'primary']
    : [briefs[step?.role] || 'Agent brief', step?.role === 'artist' ? 'primary' : 'secondary']
}
export function renderReview(
  job: Project,
  s: Step,
  connected: boolean,
  hasScene: boolean,
  ticket: string | null,
  parts: ReturnType<typeof assessment> | null
) {
  const history = job.order.history || []
  const revision = history.at(-1)?.outcome === 'revise' && !s?.held
  const [label, kind] = requestButton(job, s, connected, revision)
  $('briefLabel').textContent = label
  $('brief').className = kind
  const completed = !!job.accepted
  const review = !s && !ticket && job.takes.some((a) => a.kind === 'rig')
  const ready = !completed && !ticket && (review || s?.done)
  const notes = review && job.notes.some((n) => !earlierNote(job, n))
  const title =
    job.source.name
      .replace(/\.png$/i, '')
      .replace(/^\d+[-_ ]+/, '')
      .slice(0, 60) || 'Your character'
  $('review').classList.toggle('complete', completed)
  $('review').classList.toggle('receiving', !!ticket)
  $('review').classList.toggle('clientReview', review && !completed)
  $('completeActions').hidden = !completed
  $('finishActions').hidden = !ready
  $('acceptRig').textContent = job.takes.some((a) => a.id === job.view && a.kind === 'rig')
    ? 'Accept & finish'
    : 'Review rig'
  $('requestChanges').hidden = !!s || !!notes
  $('brief').hidden = completed || (review && !notes && connected)
  $('download').hidden = completed
  $('reviewTools').hidden = completed || !!s?.done || !!s?.held
  if (ticket && !s) {
    $('briefLabel').textContent = 'Agent request'
    $('brief').className = 'link'
  }
  const actions = $(ready && notes ? 'finishActions' : 'reviewTools')
  if ($('brief').parentNode !== actions) actions.append($('brief'))
  $('acceptRig').className = notes ? 'secondary' : 'primary'
  if (ready && notes) $('brief').className = 'primary'
  $('heading').textContent = s?.done
    ? 'Delivered'
    : s?.held
      ? 'On hold'
      : s
        ? roles[s.role].title
        : 'Artist self-review'
  $('summary').textContent = guidance(job, s, connected, revision, hasScene)
  if (completed) {
    $('heading').textContent = title + ' is ready!'
    $('summary').textContent = connected
      ? 'Your accepted rig and earlier takes are saved in the library. Export a copy to take with you.'
      : 'Export your project before starting another commission so you can reopen this take.'
  } else if (review) {
    $('heading').textContent = 'Review ' + title
  } else if (!s && ticket) {
    $('heading').textContent = 'Creating ' + title
    $('summary').textContent = 'Your artist can share sketches, paintings and motion here as they work.'
  } else if (s?.done) {
    $('heading').textContent = 'Review ' + title
    $('summary').textContent = 'Your producer checked the files. Play the approved rig before finishing.'
  }
  $('records').replaceChildren(
    ...history.map((r) =>
      tag(
        'p',
        r.turn +
          ' · ' +
          roles[r.role].title +
          ' · ' +
          r.outcome +
          (r.returnTo ? ' → ' + roles[r.returnTo].title : '') +
          ' — ' +
          r.notes +
          (r.role === 'facial' ? ' · ' + faceSummary(r.proof as FaceProof) : '')
      )
    )
  )
  const check = s && !s.done && !s.held && roles[s.role].review
  const exhausted = check && s.used >= maxRevisions
  const brief = $('briefCheck')
  const direction = job.order.direction.trim()
  brief.hidden = !(ready || check) || !direction
  if (brief.querySelector('p').textContent !== direction) {
    brief.querySelector('p').textContent = direction
    brief.open = direction.length <= 100 && !direction.includes('\n')
  }
  const issues = []
  if (parts && (ready || (check && s.role === 'motionReview'))) {
    if (!hasScene)
      issues.push(
        'This rig only has a test motion.' +
          (exhausted || s?.done ? '' : ' Request changes if you need your own scene.')
      )
    if (parts.status === 'below')
      issues.push('The part count is below the guide. Fewer pieces may move independently.')
    if (parts.status === 'above')
      issues.push('The part count is above the guide. Check playback on your device.')
  }
  $('takeCheck').hidden = !issues.length
  $('takeCheck').textContent = issues.join(' ')
  if (issues.length && review) $('acceptRig').className = 'secondary'
  $('review').classList.toggle('checking', !!check)
  if (check) {
    const art = s.role === 'artReview'
    $('heading').textContent = art ? 'Review the drawing' : 'Review the motion'
    if (exhausted && !ticket) $('brief').hidden = true
    if (!exhausted)
      $('summary').textContent =
        (art
          ? 'Compare the face and silhouette with the original. Approval sends the drawing to rigging.'
          : 'Play the scene and check the eyes, turns and follow-through. Approval moves to delivery.') +
        ' ' +
        Math.max(0, maxRevisions - s.used) +
        ' of ' +
        maxRevisions +
        ' revisions left.'
  } else if (s && !s.done && !s.held && !ticket && !revision) {
    const path = stagesFor(job.order)
    const i = path.indexOf(s.role)
    const next = path[i + 1]
    if (connected) {
      $('briefLabel').textContent = 'Get agent request'
      $('summary').textContent =
        guidance(job, s, true, false, hasScene) +
        (roles[next]?.review ? ' You review the result next.' : '')
    }
  }
  if (ticket && s) {
    $('briefLabel').textContent = 'View current request'
    $('brief').className = 'link'
    if (!exhausted)
      $('summary').textContent = check
        ? 'You can take the reviewer’s advice or decide here yourself.'
        : 'Updates appear here. This step ends when the agent delivers its work.'
  }

  return revision
}
