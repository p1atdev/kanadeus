import type { Library } from './library.js'
import type { Preview } from './library-types.js'
import type { Asset } from './project-types.js'
import { $, action, tag, safe, writingNote } from './ui.js'
import { asset } from './project.js'
import { thumbnail } from './library.js'
import * as stage from './stage.js'

// Work samples share the stage and transport, never the take list or note anchors.
export function previews({
  library,
  original,
  restore,
}: {
  library(): Library
  original(): Asset
  restore(): Promise<void>
}) {
  let open: string | null = null
  let following = true
  let seen = ''
  let ticket: string | null
  const pictures = new Map<string, Promise<string | null>>()
  let queue: Promise<string | null> = Promise.resolve(null)
  const id = (p: Preview) => p.ticket + '/' + p.key
  const strip = $('milestones')
  const names = { rough: 'Rough', detail: 'Detail', painting: 'Painting', retouch: 'Retouch' }
  const typeOf = (p: Preview) => (p.key.endsWith('.iki') ? 'Motion' : names[p.kind] || 'Art')
  const earlier = $('earlierSamples'),
    later = $('laterSamples')
  function arrows() {
    earlier.disabled = strip.scrollLeft < 1
    later.disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1
  }
  earlier.onclick = () => strip.scrollBy(-strip.clientWidth, 0)
  later.onclick = () => strip.scrollBy(strip.clientWidth, 0)
  strip.addEventListener('scroll', arrows)
  new ResizeObserver(arrows).observe(strip)

  function reset() {
    open = null
    following = true
    seen = ''
    ticket = null
    pictures.clear()
    $('labNotice').hidden = true
    strip.replaceChildren()
    delete strip.dataset.keys
    $('review').classList.remove('previewing')
    $('workbench').hidden = true
  }
  // Keep only small thumbnails. Decode one at a time on reopening a saved library.
  function picture(p: Preview, button: HTMLButtonElement) {
    if (p.key.endsWith('.iki')) {
      button.append(tag('span', '▶', 'motionIcon'))
      return
    }
    const img = tag('img', '')
    img.alt = ''
    button.append(img)
    const key = id(p)
    if (!pictures.has(key)) {
      queue = queue
        .then(async () => {
          if (!pictures.has(key)) return
          const data = await library().preview(p)
          return thumbnail({ data })
        })
        .catch(() => null)
      pictures.set(key, queue)
    }
    pictures.get(key).then((data) => {
      if (data) img.src = data
      else img.replaceWith(tag('span', 'Art', 'motionIcon'))
    })
  }
  function render(history: Preview[]) {
    $('workbench').hidden = !history.length
    $('review').classList.toggle('previewing', !!open)
    $('previewTitle').textContent = 'Artist previews'
    const active = history.find((p) => id(p) === open)
    $('caption').hidden = !active || (ticket && active.caption === $('detail').textContent)
    $('caption').textContent = active?.caption || ''
    const current = ticket && history.at(-1)?.ticket === ticket
    $('previewTools').hidden = !open && !current
    $('leavePreview').hidden = !open
    $('comparePreview').hidden = !open || active?.kind === 'detail'
    $('leavePreview').textContent = ticket
      ? 'Back to desk'
      : $('review').classList.contains('complete')
        ? 'Back to accepted rig'
        : 'Return to review'
    $('followPreview').hidden = !current
    $('followPreview').setAttribute('aria-pressed', String(!!open && following))
    $('followPreview').textContent = open && following ? 'Following latest' : 'Follow latest'
    const focus =
      document.activeElement instanceof HTMLElement &&
      strip.contains(document.activeElement) &&
      document.activeElement.dataset.sample
    const keys = [ticket, open, ...history.map(id)].join(' ')
    if (strip.dataset.keys === keys) return
    strip.dataset.keys = keys
    earlier.hidden = later.hidden = history.length <= 4
    strip.replaceChildren(
      ...history.map((p) => {
        const type = typeOf(p)
        const group = history.filter((other) => typeOf(other) === type)
        const label = group.length > 1 ? type + ' ' + (group.indexOf(p) + 1) : type
        const button = action('', () => display(p, !!current && p === history.at(-1)), 'sample')
        const time = new Date(p.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        button.dataset.sample = id(p)
        picture(p, button)
        button.append(tag('small', label))
        button.setAttribute('aria-pressed', String(open === id(p)))
        button.title = time + ' · ' + p.caption
        button.setAttribute('aria-label', label + ' · ' + p.caption)
        return button
      })
    )
    const buttons = Array.from(strip.querySelectorAll('button'))
    const pick = strip.querySelector<HTMLButtonElement>('[aria-pressed="true"]') || buttons.at(-1)
    if (pick) strip.scrollLeft = pick.offsetLeft - (strip.clientWidth - pick.offsetWidth) / 2
    arrows()
    if (focus) buttons.find((el) => el.dataset.sample === focus)?.focus()
  }
  async function leave() {
    following = false
    if (!open) return
    open = null
    render(library().updates().history)
    await restore()
  }
  async function display(sample: Preview, follow: boolean) {
    const desk = library()
    if (
      $('review').hidden ||
      !desk.updates().history.some((p) => p.ticket === sample.ticket && p.key === sample.key)
    )
      return
    const rig = sample.key.endsWith('.iki')
    const data = await desk.preview(sample)
    const draft = await asset(sample.key, rig ? 'rig' : 'drawing', data)
    stage.pair(null)
    stage.setPin(null)
    try {
      await stage.load({ ...draft, preview: true })
    } catch (error) {
      open = null
      render(desk.updates().history)
      await restore()
      throw error
    }
    following = follow
    if ($('toast').textContent.startsWith('Request copied.')) $('toast').hidden = true
    open = id(sample)
    stage.split(null)
    $('comparePreview').setAttribute('aria-pressed', 'false')
    $('compare').hidden = true
    $('type').textContent = rig
      ? 'Motion preview'
      : sample.kind === 'detail'
        ? 'Detail study'
        : 'Drawing preview'
    $('sceneTitle').textContent = sample.caption
    $('sceneTitle').title = sample.caption
    render(desk.updates().history)
  }
  function update(auto: boolean) {
    const now = library().updates()
    if (now.ticket !== ticket) {
      ticket = now.ticket
      following = true
      seen = ''
    }
    const recent = now.history.at(-1)
    render(now.history)
    const fresh = ticket && recent?.ticket === ticket && recent.key !== seen
    const notice = $('labNotice')
    const note =
      now.state === 'ready'
        ? 'Delivery ready. Go back to the desk to review it.'
        : now.state === 'paused' || now.state === 'error'
          ? 'Your agent needs attention. Check the desk.'
          : fresh && following && auto
            ? 'A new preview is waiting at the desk.'
            : ''
    notice.hidden = !note || $('rigLab').hidden
    if (notice.textContent !== note) notice.textContent = note
    if (
      !fresh ||
      !following ||
      !auto ||
      now.state !== 'working' ||
      $('modal').open ||
      !$('rigLab').hidden
    )
      return
    safe(async () => {
      if (
        ticket !== recent.ticket ||
        !following ||
        $('modal').open ||
        !$('rigLab').hidden ||
        seen === recent.key ||
        library().updates().history.at(-1)?.key !== recent.key
      )
        return
      seen = recent.key
      await display(recent, true)
    }, writingNote)()
  }
  $('comparePreview').onclick = () => {
    const on = $('divider').hidden
    stage.split(on ? original() : null)
    $('comparePreview').setAttribute('aria-pressed', String(on))
  }
  $('leavePreview').onclick = safe(leave)
  $('followPreview').onclick = safe(async () => {
    const { history } = library().updates()
    if (!following || !open) await display(history.at(-1), true)
    else {
      following = false
      render(history)
    }
  })
  return { update, reset, leave, active: () => !!open }
}
