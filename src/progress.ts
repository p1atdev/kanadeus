import type { LibraryUpdate } from './library.js'
import type { Project } from './project-types.js'
import type { nextStage } from '../kit/src/studio.js'
import { roles, stagesFor } from '../kit/src/studio.js'
import { $, tag } from './ui.js'

const phases = {
  plan: 'Planning',
  paint: 'Drawing',
  rig: 'Rigging',
  animate: 'Animating',
  review: 'Self-review',
}
const labels = {
  director: 'Plan',
  artist: 'Drawing',
  retoucher: 'Retouch',
  artReview: 'Likeness',
  rigger: 'First motion',
  physics: 'Follow-through',
  animator: 'Acting',
  facial: 'Expressions',
  motionReview: 'Performance',
  delivery: 'Final checks',
}
const time = (t: number) => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
let timer: ReturnType<typeof setInterval>

// Count only intervals reported as working. Time spent considering a take
// belongs to the client. Passing the target never advances the commission.
export function stopClock() {
  clearInterval(timer)
}
function clock(update: LibraryUpdate | null, minutes: number) {
  stopClock()
  const el = $('clock')
  const hint = $('overTarget')
  hint.hidden = true
  el.hidden = !update?.timed
  if (el.hidden) return
  const { total, since, state } = update
  const target = minutes * 60
  $('clockText').textContent = state === 'paused' ? 'Paused' : 'Agent time'
  el.title =
    'Time between begin and pause or finish, across requests. The target does not stop the agent.'
  function tick() {
    const now = Math.floor((total + (since ? Math.max(0, Date.now() - since) : 0)) / 1000)
    const over = target > 0 && now > target
    el.classList.toggle('over', over)
    hint.hidden = !over || state !== 'working'
    $('clockValue').textContent = time(now) + (!target ? ' elapsed' : ' / ' + time(target))
  }
  tick()
  if (since) timer = setInterval(tick, 1000)
}

export function progress(
  job: Project,
  step: ReturnType<typeof nextStage> | null,
  update: LibraryUpdate | null
) {
  const ticket = update?.ticket
  const active = !!ticket && update.state !== 'waiting'
  const complete = step ? step.done : !ticket && job.takes.some((t) => t.kind === 'rig')
  const path = step ? stagesFor(job.order) : Object.keys(phases)
  const role = step ? step.role : update?.phase
  const index = complete ? path.length : path.indexOf(role)
  const caption = (key) => (step ? labels[key] || roles[key].title : phases[key])
  $('journey').hidden = !step && !ticket && !complete
  $('review').classList.toggle('guided', !!step)
  $('steps').replaceChildren(
    ...path.map((key, i) => {
      const segment = tag('li', '', i < index ? 'done' : '')
      segment.title = caption(key)
      segment.append(tag('span', caption(key), 'visuallyHidden'))
      if (i === index) segment.setAttribute('aria-current', 'step')
      return segment
    })
  )
  const checkpoint = step && !complete && roles[role].review
  const actor =
    checkpoint && !ticket
      ? 'Your turn'
      : update?.state === 'paused'
        ? 'On pause'
        : update?.state === 'error'
          ? 'Check request'
          : update?.state === 'ready'
            ? 'Delivered'
            : active
              ? step
                ? 'In progress'
                : 'Artist'
              : 'Next'
  $('phaseName').textContent = job.accepted
    ? 'Commission complete'
    : complete
      ? 'Ready for your review'
      : step?.held
        ? 'Review needed'
        : index < 0
          ? active
            ? 'Artist working'
            : 'Waiting for your artist'
          : actor + ' · ' + caption(role)
  $('phaseIndex').textContent =
    (step ? 'Step ' : 'Phase ') + (complete ? path.length : index + 1) + ' of ' + path.length
  $('phaseIndex').hidden = index < 0 || step?.held === true
  clock(update, job.order.minutes)
}
