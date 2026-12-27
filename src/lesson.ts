// A private practice space. This never writes a project, a ticket or a client note.
export function welcome(
  media: typeof import('./resources.js').lesson,
  library: boolean,
  setup: () => void
) {
  const home = document.getElementById('welcome')
  if (!media) {
    home.innerHTML =
      '<div><h2>Bring a drawing to life</h2><p>Choose a PNG to start, or open a saved project.</p></div>'
    return
  }
  home.innerHTML = `<img alt="Kanade, the studio guide, in her green beret">
  <div class="signature"><span>Studio guide</span><strong>Kanade</strong></div>
  <button id="meet" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4L20 12L7 20Z"/></svg>Learn with Kanade</button>`
  home.querySelector('img').src = media.poster
  const dialog = document.createElement('dialog')
  dialog.id = 'lesson'
  dialog.setAttribute('aria-labelledby', 'lessonTitle')
  dialog.innerHTML = `
  <div class="lessonHead"><span>Kanade’s studio lesson</span><button aria-label="Close lesson" class="leave">×</button></div>
  <div class="lessonBody">
   <div class="screen">
    <div class="paper">
     <div class="film">
      <video playsinline preload="auto" disablepictureinpicture aria-label="Kanade hears two knocks and turns. In the revision her felt ears twitch first."></video>
      <canvas class="earDetail" width="640" height="352" role="img" hidden></canvas>
      <button class="ear leftEar" aria-label="Pin the ear on the left" hidden></button>
      <button class="ear rightEar" aria-label="Pin the ear on the right" hidden></button>
      <span class="marker" hidden>1</span>
     </div>
     <div class="takes" hidden><span>First take</span><span>Revised</span></div>
     <span class="sound" hidden>Knock</span>
    </div>
    <div class="lessonControls">
     <button class="listen">Play</button>
     <div class="timeline"><input type="range" min="0" max="4" step=".01" value="0" aria-label="Lesson time in seconds. Knocks at 0.9 and 1.5 seconds">
      <div class="beats"><button>Knock 1</button><button>Knock 2</button></div>
     </div>
     <button class="quiet" aria-pressed="false">Mute</button>
    </div>
   </div>
   <div class="coaching">
    <div class="lines" aria-live="polite"><span class="progressText"></span>
    <h2 id="lessonTitle"></h2><p class="spoken"></p></div>
    <blockquote hidden>Can her ears hear it first?</blockquote>
    <button class="primary advance"></button>
    <button class="link setupAgent" aria-haspopup="dialog" hidden>How do I set up my agent?</button>
    <button class="link restart" hidden>Start lesson over</button>
    <p class="practice">Practice with two prepared takes. No account or upload needed.</p>
   </div>
  </div>`
  document.body.append(dialog)
  const get = (s) => dialog.querySelector(s),
    video = get('video'),
    advance = get('.advance'),
    slider = get('input')
  get('.film').style.background = 'center / cover url("' + media.poster + '")'
  const ears = [...dialog.querySelectorAll<HTMLButtonElement>('.ear')]
  const steps = [
    [
      'Two knocks',
      'I’m Kanade. Someone’s at the door! Watch my beret when the two knocks appear on screen.',
      'Play first take',
    ],
    [
      'Pin a detail',
      'My eyes moved, but my ears missed their cue. Tap either circled ear to show me where you’d like a change.',
      '',
    ],
    [
      'Keep a note',
      'Choose Keep note to try this example. In your own commission, pin a moment and write your request here.',
      'Keep note',
    ],
    [
      'Ask for a revision',
      'Your pin and note go together. In a commission, you’ll share the next request with your agent. Here, my second take is ready.',
      'Return with notes',
    ],
    [
      'Spot the change',
      'Choose Knock 1 or Knock 2 for a close-up. Which ear lifts first? Press Replay to see the whole turn.',
      'Accept & finish',
    ],
    [
      'Your turn',
      library
        ? 'Keep the launcher open. For your first commission, try Artist self-review. Prepare a brief, choose Copy request and paste it in your agent chat. Review the drawing and moving rig in your PC library.'
        : 'You’ll need the Kanadeus executable and a coding agent. For your first commission, try Artist self-review. Extract the ZIP and open its folder in your agent. Choose Copy agent request, paste it in chat, then import the drawing and moving rig.',
      'Choose illustration',
    ],
  ]
  let step = 0
  const beats = [0.9, 1.5],
    detail = get('.earDetail')
  const practice = get('.practice').textContent
  // Both halves of the film share one clock. Pause at maximum ear lift
  // (frames 56 and 95), shortly after each sound, using identical crops.
  const lifts = [56, 95]
  let closeUp = -1
  const jumps = [...dialog.querySelectorAll<HTMLButtonElement>('.beats button')]
  const selectKnock = (i = -1) => {
    closeUp = i
    jumps.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
    detail.hidden = true
  }
  const seek = (t, i = -1) => {
    video.pause()
    selectKnock(i)
    video.currentTime = t
    updatePlayLabel()
  }
  jumps.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (step === 4) seek((lifts[i] + 0.5) / 60, i)
        else seek(beats[i])
      })
  )
  function drawDetail() {
    if (closeUp < 0 || video.seeking || step !== 4) return
    const g = detail.getContext('2d'),
      x = closeUp ? 42 : 355
    for (const side of [0, 1]) g.drawImage(video, x + side * 640, 0, 240, 264, side * 320, 0, 320, 352)
    detail.setAttribute(
      'aria-label',
      'Knock ' +
        (closeUp + 1) +
        '. The ' +
        (closeUp ? 'left ear' : 'ear beside the pen') +
        ' lifts in the revised take on the right.'
    )
    detail.hidden = false
  }
  const clock = () => {
    slider.value = video.currentTime
    const t = video.currentTime,
      knock = beats.findIndex((at) => t >= at && t < at + 0.36) + 1
    get('.sound').hidden = !knock || closeUp >= 0
    if (knock) get('.sound').textContent = 'Knock ' + knock
  }
  const play = async () => {
    if (video.ended || closeUp >= 0) video.currentTime = 0
    selectKnock()
    try {
      await video.play()
    } catch (e) {
      if (dialog.open && e.name !== 'AbortError')
        get('.practice').textContent =
          'Playback unavailable. Open the studio in a recent desktop Chrome or Edge browser.'
    }
  }
  function show(n, side = 0) {
    step = n
    video.pause()
    selectKnock()
    const [title, words, button] = steps[n]
    dialog.classList.toggle('comparing', n === 4)
    dialog.classList.toggle('approved', n === 5)
    get('.takes').hidden = n !== 4
    get('.progressText').textContent = 'Step ' + (n + 1) + ' of ' + steps.length
    get('#lessonTitle').textContent = title
    get('.spoken').textContent = words
    get('.setupAgent').hidden = n !== 5
    get('.practice').textContent =
      n !== 5
        ? practice
        : library
          ? 'Your agent needs access to the project folder on this PC.'
          : 'For live previews and the PC library, open Start Kanadeus.cmd before choosing your PNG.'
    advance.textContent = n === 5 && home.hidden ? 'Return to my project' : button
    // Never put Replay under the pointer when the movie ends on its own.
    advance.hidden = n === 1
    get('.restart').hidden = n === 0
    get('.restart').textContent = n === 1 ? 'Replay first take' : 'Start lesson over'
    get('blockquote').hidden = n !== 2 && n !== 3
    get('.marker').hidden = n !== 2 && n !== 3
    if (n === 2) get('.marker').style.left = side ? '72%' : '28%'
    ears.forEach((b) => (b.hidden = n !== 1))
    if (n === 0 || n === 4) video.currentTime = 0
    if (n >= 1 && n <= 3) video.currentTime = 0.9
    get('.lessonControls').hidden = n !== 0 && n !== 4
    if (n === 5) video.currentTime = 0
    get('.listen').hidden = n === 0
    if (n === 4) play()
    dialog.scrollTop = 0
    if (dialog.open) {
      const target = n === 1 ? ears[0] : advance
      target.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'nearest' })
    }
  }
  home.querySelector('button').onclick = () => {
    if (!video.src) video.src = media.film
    show(0)
    dialog.showModal()
    advance.focus()
  }
  get('.leave').onclick = () => dialog.close()
  get('.setupAgent').onclick = () => {
    dialog.close()
    setup()
  }
  dialog.onclose = () => video.pause()
  get('.restart').onclick = () => {
    const replay = step === 1
    show(0)
    if (replay) play()
  }
  video.ontimeupdate = clock
  video.onseeked = () => {
    clock()
    drawDetail()
  }
  video.onplay = () => {
    get('.listen').hidden = false
    get('.listen').textContent = 'Pause'
    if (!step) advance.textContent = 'Pin a detail'
  }
  function updatePlayLabel() {
    get('.listen').textContent = video.ended || closeUp >= 0 ? 'Replay' : 'Play'
  }
  video.onpause = updatePlayLabel
  video.onended = () => {
    updatePlayLabel()
    if (step === 0 && dialog.open) show(1)
  }
  get('.listen').onclick = () => {
    if (!video.paused) video.pause()
    else play()
  }
  get('.quiet').onclick = (e) => {
    video.muted = !video.muted
    e.currentTarget.textContent = video.muted ? 'Unmute' : 'Mute'
    e.currentTarget.setAttribute('aria-pressed', video.muted)
  }
  slider.oninput = () => seek(Number(slider.value))
  ears.forEach((b, i) => (b.onclick = () => show(2, i)))
  advance.onclick = () => {
    if (step === 0 && get('.listen').hidden) return play()
    if (step === 1) return
    if (step === 5) {
      dialog.close()
      if (!home.hidden) document.getElementById('pick').click()
      return
    }
    show(step + 1)
  }
}
