import type { Commission, Role } from './types.js'
// Studio, one-shot and single-role orders share the same standards.
export function finish(c: Commission, role: Role | undefined) {
  const paint =
    c.artwork === 'cutout'
      ? 'Preserve source ink, alpha and lighting on every visible pixel. Match line pressure and shading only on hidden continuations. Run the pixel check.'
      : 'Match pressure at roots, crossings and tapered releases to the reference. Compare the temple, eyelids, highlights, embroidery, folds and visible hands.'
  const priorities =
    'Rank the three largest visible differences at viewing size. Check the silhouette, negative space between locks, broken light and shadow planes in the cloth before tiny trim. Plan five registered areas including an unchanged landmark. Compare at 1× before inspecting line pressure at 3×.'
  const retouch =
    priorities +
    ' Correct visible drift on the owning editable layers with tools/ink.ts or equivalent. Keep layer names, order, hidden continuations, registration and unaffected features intact. Recompose on light and dark. Recheck the exact crops and full silhouette. Restore stronger earlier marks. Report unresolved defects.'
  const arms =
    c.frame === 'source'
      ? 'Rig visible joints only. Check sleeves, wrists and planted feet wherever shown. Keep the reference edges in view.'
      : c.frame === 'portrait'
        ? 'Test visible joints only.'
        : 'Mark shoulder, elbow, wrist and middle knuckle under the cloth. Test natural arm lag with the existing hand view during both shifts and returns. Keep wrist, cuff and thumb connected. Use tools/limbs.ts or equivalent. Test both soles if visible.'
  const scope =
    'The base avatar should look alive while listening. Prioritize likeness, dimensional turns and fluid follow-through. Reuse the visible pose and paint only needed hidden continuations. Treat new hand views, large reaches and contact gestures as a separate extension requiring a client-approved pose guide and separate brief. Leave these out of the base part count and rehearsal.'
  const depth =
    'Declare travel in finish.json. Inspect the nine everyday poses on sheet 15 first, then test extremes on 10 and blinks on 11. In pitch, the crown, fringe, eyelid depth, cheek, jaw and neck shadow must agree against the collar. Check ear reveal and nose travel. Avoid whole-head skew.'
  const performance =
    'Honor scene.intent in finish.json. Separate the client scene from the standard exercise. Match the requested mood and timing. Use a laugh or wink only when it fits the brief. For a quiet greeting let eyes lead, hold eye contact for 0.35–0.5 s before speaking, then settle.'
  const springs =
    'Use playback.html for two full loops at 1×. Compare the same input with physics off and on. Watch the full figure, a free tip and a loose garment when present. Name the anchor, lag at reversal, settling time and any floor slip or loop jump. Check the return to idle in index.html. Report any unplayed checks.'
  const policy = {
    director:
      'Inspect finger lengths, wrist alignment, boot angles, missing soles and crop first. Flag source problems separately. Map overlaps, hidden surfaces, actual joint centers and useful parts. Write a timed scene in finish.json with intent and relevant constraints, travel, followThrough, cloth and soles as applicable. ' +
      performance +
      ' ' +
      arms,
    artist:
      paint +
      ' Check the silhouette and lit edges on light and dark.' +
      (c.artwork === 'redraw' && c.workflow === 'studio' && !c.retouch ? ' ' + retouch : '') +
      (c.retouch
        ? ' Put the fresh .layers.json first in evidence. Include the editable source, neutral painting, registration and finish.json for the retouch artist. Stop before retouch and rigging.'
        : ''),
    retoucher:
      retouch +
      (c.retouch
        ? ' Export a new .layers.json with kanadeus layers. Run kanadeus retouch finish.json reference.png before.layers.json after.layers.json proof-01 using the actual paths and a fresh folder. Append x,y,w,h for a registered placement. Inspect the sheets and complete proof-01/reply.json. Stop before rigging.'
        : ' Save both stacks and the comparison sheets.'),
    artReview:
      (c.artwork === 'cutout'
        ? 'Verify exact pixel ownership. '
        : 'Inspect blind/full.png, then five blind crops at 1× and 3×. Record A, B or tie with reasons BEFORE reveal.json. Compare the selected stack against the original and first drawing. Reject visible losses in silhouette or light even if stitches improved. ') +
      (c.retouch
        ? 'Return construction faults to artist and remaining detail or pressure issues to retoucher. '
        : 'Return visible defects to the artist. ') +
      'Name a crop and retest. Review only.',
    rigger:
      'Preserve neutral. ' +
      depth +
      ' ' +
      arms +
      ' Run kanadeus review with the reference, painting and registration. On correction add --previous and prove the targeted render changed. ' +
      (c.specialists
        ? 'Deliver a playable bind, matching finish.json, expression controls and separate secondary bindings for roots, tips, clothing and jewellery where visible. List IDs, ranges and anchors. Leave client acting and tuning to the next agents. The standard exercise is expected at this stage.'
        : performance +
          ' Export scene(t) from the rig module or supply a ten-second Rehearsal. Keep spring outputs free of keys. ' +
          springs),
    physics:
      'Use kanadeus pass physics input.iki springs.ts new-take [finish.json]. Export tune(model). Edit only physics and physicsChains. Check 21-nod, 22-shift and reversal. Name at least two visible materials where possible. Measure lag and settling and check attachment drift against the input. Run kanadeus review. The standard exercise is expected before the animator. ' +
      springs,
    animator:
      'Use kanadeus pass animator input.iki acting.ts new-take [finish.json]. Export scene(t) and optional repertoire. Key primary controls only. Keep the existing bind, solver and presets. ' +
      performance +
      ' Run kanadeus review on this new take and inspect it at speed and stream size. Name the beats, what changed, and any hard limits.',
    facial:
      'Use kanadeus pass facial input.iki face.ts new-take [finish.json]. Export perform(model). Preserve the drawing, bind, solver, body, gestures and scene timing. Polish the named expressions and facial keys in Rehearsal and Scene_ clips. Run kanadeus review new-take review-face with the usual reference and painting. Give the coordinator only review-face/reader/ for a fresh blind read. Collect the completed votes before reveal. Run kanadeus faces new-take/character.iki review-face vote.json. Follow the facial section of FINISH.md. ' +
      performance,
    motionReview:
      performance +
      ' ' +
      depth +
      ' ' +
      arms +
      ' ' +
      springs +
      ' Check sheet 14, cloth on 16 and report.performance. Return a missing or out-of-character scene, weak depth, broken joints, lash collisions or keyed physics. Compare revisions at the rejected times. State where the usable range ends.',
    delivery:
      'Verify the client scene in the reopened export. List approved paint, retouch votes, joint checks, everyday range, stress limits and playback.html. Separate keyed drivers from simulated outputs. Report deferred extensions, untested checks and unresolved issues.',
  }
  const selected = role
    ? [policy[role]]
    : Object.entries(policy)
        .filter(
          ([key]) =>
            !['physics', 'animator', 'facial'].includes(key) &&
            (key !== 'retoucher' || c.artwork === 'redraw')
        )
        .map(([key, text]) =>
          key === 'retoucher'
            ? 'Separate retouch pass (self-review). ' + text
            : key === 'artReview'
              ? text.replace(
                  'Review only.',
                  'Correct visible drift before you rig. Label your votes self-review.'
                )
              : text
        )
  const framing = {
    source:
      'Compare the entire reference, painting and neutral rig at the same scale. Check the crown and the lowest visible detail, then left and right edges through a turn. Inspect any close-ups only after the full-frame check.',
    portrait:
      'Protect eye arcs, lid contact and lip corners in the streaming crop. Turn the crown and neck together.',
    upper:
      'Keep eye acting legible at stream size. Counterpose shoulders against the neck. Inspect collar compression, ribcage breath, locks crossing the chest, visible wrists and the cropped sleeve edges.',
    full: 'Preserve portrait quality in a close crop. Then read weight at thumbnail size from pelvis, support knee and opposing shoulders. Test the waist and hem on a body-only shift, with stable soles.',
  }
  selected.push(framing[c.frame] ?? framing.portrait)
  if (!role || ['director', 'artist', 'retoucher', 'artReview'].includes(role))
    selected.push(
      'Check every visible connection at rest against the reference. Plan a named attachment crop in finish.json around the most fragile join, including the support on both sides. Check the neck inside the collar, cuffs and wrists, hair roots, headwear and pins where present. Hide the foreground briefly to check the hidden overlap. Keep rear edges behind the anatomy and front edges above it. An opaque stripe can sever a joint too.'
    )
  if (!role || ['rigger', 'physics', 'animator', 'facial', 'motionReview', 'delivery'].includes(role))
    selected.push(
      'Inspect the most fragile visible join on 27-joins (mark its crop "attachment":true) and 13-retouch. Compare rest, nod, both turns and diagonals. Scrub the worst transition and return with physics on. Look for sliding roots, cut-off skin, double outlines and daylight. Name the join, pose or time and result. Fix within your role or flag the owner and retest before approval.'
    )
  const ink = {
    director:
      'Identify the defining contour and one fragile join to review at viewing size. Record which side is character left.',
    artist:
      'Trace each lock from root through the overlap. For a redraw, separate closed lash ink when an open glint would cross the lid.',
    retoucher:
      'Keep the broad hair arcs and painted bridges. Taper selected interior marks and retest silhouette and lid ink on both grounds.',
    artReview:
      'Check the joins with neighboring locks hidden, then compare line pressure and silhouette with the full stack visible.',
    rigger:
      'Compare 00-ink against the neutral painting before retouching. README.md covers joins, pitch and kanadeus refine for an ink-only revision of a fitted take.',
    physics:
      'Check root drift, split seams and clipped tips through the reversal against the same input without springs.',
    animator:
      'Watch the eyes lead into a nod and test both lid closures against the moving fringe. Record the timestamps for the reviewer.',
    facial:
      'Compare full and partial blinks, lid contact and the first syllable against the inherited take. Preserve the quiet face at rest. Check a readable held gaze before the reply and the recovery after it.',
    motionReview:
      'Inspect 02-lids and 03-nod. Match time, framing, tilt sign, left/right and physics between takes. Distinguish an ink change from a change of performance with report.ink.',
    delivery:
      'Verify the approved ink and movement together in the reopened player. Revisit a near-blink, a nod and a settling lock at the reviewed times.',
  }
  if (role && ink[role]) selected.push(ink[role])
  if (!role || ['director', 'animator'].includes(role) || (role === 'rigger' && !c.specialists))
    selected.push(
      'When it fits the character, stage a blink during a turn, then let the head stop before the free locks settle. Keep the resting likeness readable after the reaction.'
    )
  if (!role || ['facial', 'motionReview'].includes(role) || (role === 'rigger' && !c.specialists))
    selected.push(
      'Inspect 24-blink on pale and dark through reopening. Check report.blink for actual times, clip type and head travel. Verify the moving fringe, far lash and neck shadow in playback. If absent or stationary, record the gap.'
    )
  if (!role || ['motionReview', 'delivery'].includes(role))
    selected.push(
      'Give separate likeness and performance verdicts as described in FINISH.md. Cite the registered rest and a timed 1× beat. Mark unsampled claims unverified.'
    )
  const viewing = {
    director:
      'Keep scene.intent within 240 characters. Record five visual tests for the most distinctive features, including light direction, eye shape and the dominant material. Plan an unchanged control crop.',
    artist:
      'Before trim, match visible eye white, lid shadow, irregular lash spacing, iris softness, the rim light and the direction of sheen on cloth. Preserve asymmetry.',
    retoucher:
      'Spend the correction on the largest lost signature at normal size. Compare eye whites and lids, hair ends, reflected light and cloth sheen. Keep the stronger marks region by region.',
    artReview:
      'Score the five defining regions against the source before approving. Prioritize identity, lighting and material losses over tiny trim.',
    rigger:
      'At normal travel move the far cheek, ear reveal and overlapping fringe together. Check crease doubling at 25, 50 and 75% closure against both full closure and reopening. Preserve connected lash ink. Design at least two visible cues per expression pair even with obscured brows.',
    physics:
      'Read report.stream.parts and sheet 23-stream. Compare identical inputs with springs off and on. Follow a visible tip through the stop and reversal. Confirm the attachment holds, a short ornament responds early and loose fabric settles later where appropriate. Tune only the weak part. Check travel limits.',
    animator:
      'Stage a clear target. Let gaze lead and check the iris relative to the lids, chin against the collar and return to contact. Protect the approved blink and smile. Inspect 23-stream on the client scene.',
    facial:
      'Give each emotion two independent visible cues at viewing size. Test rest versus smile, curiosity versus doubt and relief versus shyness. Aim for 80% plus unambiguous rest. Correct misses within budget, then use a new shuffled sheet and fresh reader. Record unresolved pairs honestly.',
    motionReview:
      'Start kanadeus watch REVIEW-DIR FRESH-FOLDER 1 early for two loops on the visible panel. Inspect loops.png. A blank or frozen capture proves nothing. ' +
      (c.facial
        ? 'Check the locked blind reads and missed pairs against the moving face. Send unresolved expression faults back to facial.'
        : 'Guess rest and name the faces on 17 before the key. Record correct count and confused pairs. Aim for 8 of 10 plus rest.') +
      ' Inspect 23-stream with report.stream.parts for the actual scene. Distinguish full closure from reopening.',
    delivery:
      'Record the expression read, uncertain gestures, client-scene spring visibility and which live loops or sampled frames were actually inspected.',
  }
  if (
    !role ||
    ['director', 'rigger', 'physics', 'animator', 'facial', 'motionReview', 'delivery'].includes(role)
  )
    selected.push(
      'Set viewHeight in finish.json to the full portrait height in CSS pixels from the client note or intended display. Use 480 only as a fallback. Watch the exported scene twice at 1× in Viewing size before zooming. Record the displayed dimensions, gaze target and which detail moves first and settles last. Recheck the lead-in and recovery around each timed note. If a requested beat is visible only in a close-up, revise or flag it even if the mesh moves. Preserve the accepted drawing and compare at matching scale.'
    )
  for (const k of role ? [role] : Object.keys(viewing)) {
    if (!role && k === 'facial') continue
    if (c.artwork === 'cutout' && ['artist', 'retoucher', 'artReview'].includes(k)) continue
    selected.push(viewing[k])
  }
  if (c.chibi)
    selected.push(
      'For chibi proportions, use clear silhouette poses, small turns and broad timing contrasts. Keep the supplied proportions.'
    )
  if (c.artwork === 'redraw' && (!role || ['artist', 'retoucher', 'artReview'].includes(role))) {
    selected.push(
      'Read the painting sequence in PRACTICE.md. At rough size check the gesture, expression and light mass before inking. At final size isolate stroke width from ink contrast. Check blind/values.png before full color when available. Return a visible likeness loss even if the detail improved.'
    )
  }
  if (!role || ['director', 'animator'].includes(role) || (role === 'rigger' && !c.specialists)) {
    selected.push(
      'Plan a change of thought and a held moment before polishing. Where contact matters specify the gaze target in rig units. Match the character in a second contrasting ten-second study via repertoire.scenes and add distinct expressions via repertoire.faces as time and brief allow. Keep studies out of a restricted client delivery.'
    )
  }
  if (!role || role === 'motionReview' || (role === 'rigger' && !c.specialists)) {
    selected.push(
      'Read sheets 17–20 and the unlabelled playback first. Write the ' +
        (c.facial ? '' : 'expression guesses, ') +
        'pitch order and acting change before checking report.audition or revealing intent. State any prior knowledge. Check half blinks with pitch and speech. Compare Nod only with Weight shift only on sheets 21–22 when present. Route stiff pitch, identical expressions or misplaced follow-through to their owner.'
    )
  }
  if (c.facial && role === 'animator')
    selected.push(
      'Hand the complete timed scene and named expressions to the facial performance artist. Reserve time for their blind read and motion review.'
    )
  if (!role)
    selected.push(
      'Polish facial timing after staging. Run the shuffled expression check before delivery. Label your own guesses self-review and keep them separate from any independent votes.'
    )
  if (role === 'delivery')
    selected.push(
      'List verified expressions and scenes separately from comparison exercises. Distinguish Iki player evidence from live tracking, PSD and Cubism delivery.'
    )
  if (
    c.artwork !== 'cutout' &&
    (!role || ['director', 'artist', 'retoucher', 'artReview'].includes(role))
  ) {
    if (['director', 'artist'].includes(role)) selected.push(priorities)
    selected.push(
      'Include the crown and a repeated detail in the registered crops when present. Compare the parting, branching shadows and tapered strands. For a braid, check the root, crossings and tie. Match how the reference varies the spacing, ink and light. Use kanadeus retouch or equivalent to show the same area before and after. State which visible defects remain.'
    )
  }
  const large =
    c.parts > 300
      ? 'For this large stack plan a precise inventory by region. Count useful final parts, including any generated rig variants, against the requested target. Split only where motion, occlusion or retouch needs separate control. Keep a single 4096 atlas. Paint or decode full-board layers lazily, one at a time. Test a build early.'
      : ''
  return [
    'Read FINISH.md for the evidence to return within this assignment.',
    scope,
    large,
    c.minutes === 60
      ? 'Reserve the final ten minutes of the shared hour for corrections, fresh review and handoff.'
      : 'Protect time for a fresh playback check.',
    ...selected,
  ]
    .filter(Boolean)
    .join('\n')
}
