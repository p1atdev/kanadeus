# Kanadeus · finishing a commission

## Two verdicts for the same take

Record **likeness** and **performance** separately as pass, revise or unverified. Cite an image or a time for each decision. Keep both judgements when the stronger drawing and stronger performance belong to different takes. A part count or a clean report cannot settle either question.

* **Likeness.** Switch between the source, approved painting and reopened neutral export with the same registration. Look at the face at viewing size first. Check the outer contour, eyelids, light direction and one fine material detail on pale and dark. Confirm that a reset restores this face. Return drift to the first stage where it appeared.
* **Performance.** Watch the unlabelled client scene twice at 1×. Name what caught the character’s attention and when the thought changed. Scrub the gaze, turn, blink, reply and recovery where present. Check cheek volume, neck shadow against the collar and the last free lock after the head stops. Compare takes with matching framing and input. Record the first visible break and retest that time in a revision.

**24-blink** shows a real paired closure sampled from the primary clip with springs active, on pale and dark backgrounds. The tool chooses the complete blink with the largest combined yaw, pitch and roll spans. It samples open, nearest half, deepest closure, nearest half and reopened frames at 60 Hz. A fast blink may have fewer distinct frames. The percentages show normalized lid controls, not visible eye area. Inspect the lash against the moving fringe and the return of the glint. Read `report.blink.client`, `span` and `samples` or `reason`. A stationary blink, a standard exercise or a missing sheet leaves the client’s moving blink unverified. Use playback to check the frames in between. Do not add a forced blink to a scene that calls for a steady gaze.

## Read at the size the audience sees

Keep the director’s `scene.intent` within 240 characters. Use the plan for longer notes. Give five source-specific landmarks a vote at equal scale before going to close crops. Check the amount of eye white, softness under the lid, tapered tips, rim light and material response where present. On a redraw spend correction time on the biggest visible loss. On a preserved-pixel order keep every visible sample.

For an expression set, hide the key in `report.audition.faces` until after naming the portraits on 17. Find rest separately. Give each easy-to-confuse pair two distinct cues visible through the hair. Ask a fresh viewer to recognize at least eight of ten expressions and find neutral. For smaller sets report the actual fraction. Record near misses and prior knowledge. Recheck 25%, 50% and 75% lid closure, the fully shut frame and reopening. Preserve the lash silhouette while thinning a redundant crease.

Check the nine intended poses before widening the turn. Look for near/far changes in the cheek, ear, fringe and collar.

### First watch at viewing size

Set `viewHeight` in `finish.json` to the height of the whole unzoomed portrait in CSS pixels. Use the client's note when available. For a small stream overlay use the actual overlay height. If no size was supplied, identify the 480 px fallback. Record the dimensions shown by the player. If the window is too small, enlarge it or mark the requested view unverified. The contact sheet fits within 1200 × 1080 px per view. Check `report.viewing` for any downscale.

1. Play twice at 1× before zooming or revealing direction. Name what caught the character's eye, when the head followed and when eye contact returned. Compare the pupils against the lids and chin against the collar.
2. Follow one attachment and its free end through the stop. Which detail moves first and which settles last? Reveal and switch between matching physics-off and physics-on views. Check that the root stays put. Preserve a quiet response when that suits the material.
3. For a revision, compare old and new at the same size, both at the pin and through its approach and recovery. Keep approved beats. If a requested action needs magnification to read, revise within scope or leave a timed note. Separate likeness from performance in the verdict.

`23-stream` pairs identical inputs with springs off and on. The 20 Hz sample in `report.stream.parts` gives the largest projected vertex travel per mesh. Hidden vertices may move. The four separated peaks are diagnostics. Watch the visible edges during the actual client scene after testing the standard exercise.

Run `bun tools/watch.mjs review-dir new-folder 1` on a client scene early in motion review. Allow about 20 seconds for two 1× loops. Use a new folder and 2 for a second scene. The tool checks the visible physics canvas for frozen, blank and missing samples. Inspect `loops.png` in time order and check the player hash and timestamps in `loops.json`. The capture samples one frame per second. It cannot certify smoothness or prove a person watched the clip. Watch the loop boundary, read the acting before revealing the direction and state which checks were sampled only.

## Dedicated motion passes

For a guided order with `specialists: true`, finish only your own stage. The rigger exports the playable neutral bind with named parameters for the available moving surfaces, appropriate ranges, inspection.json and the director’s finish.json. Check the head grid, blinks and joint coverage before passing it on. The standard exercise is expected until the animator saves the performance.

The physics artist authors a small editable module exporting `tune(model)`. Tune only `model.physics` and `model.physicsChains`. Compare the selected input and new take on the same nod, weight shift, reversal and stop. Inspect visible pixels at an anchor and a free edge. Record the timings and which surfaces each output drives. If a binding is missing, record it for motion review.

The animator exports `scene(t)` with primary control values for seconds 0 through 10, plus optional `repertoire` as described below. Give each reaction a specific cause, a readable pause and a return to the original attitude. Check the loop with the solver running. On a revision, use the same study IDs for replacements.

```sh
bun tools/pass.mjs physics bind/character.iki springs.mjs response
bun tools/pass.mjs animator response/character.iki acting.mjs performance
bun tools/review.mjs performance review-acting --reference reference.png --painting neutral.png
```

Use the actual paths. If the input lives alone in inputs/, append the director’s finish.json path to the pass command. Each maker runs review on their own fresh folder, with the same crop and source. Put the new .iki first in evidence, then cite the module, plan, player, report and representative sheets. The next specialist inherits the selected model. Changes to the bind belong to the rigger. The reviewer can route a revision directly to the responsible specialist. Repeat downstream passes after a correction. Prior orders follow their stored role sequence.

Review the exported performance at viewing size first. The client chooses the take. Collect evidence for your assigned role within the original time and revision budget. With Artist self-review, do these checks in sequence. If you run out of time, report the unverified poses and ranges.

### Facial performance and blind reads

New guided orders have `facial: true`. Give this artist a fresh session after animation, inside the same time budget. With Artist self-review, do the polish yourself and distinguish self-review from any independent votes.

1. Compare the animated face with the resting illustration at viewing size, then scrub the half blink, gaze change, first syllable and release. Give each emotion two independent cues that survive the fringe. For example, try a lifted inner brow and a short searching glance for curiosity. Check that a smile still reads differently from quiet attention.
2. Export `perform(model)` in an editable module. Mutate expression parameter targets and facial keys in Rehearsal and Scene_ clips only. Use existing gaze, lid, brow, cheek and mouth controls. Keep expression names, body and head timing, artwork, rig, springs and gesture clips intact. Use increasing key times, legal ranges and neutral endpoints. Preserve lip sync and paired blinks. Inspect the new player against the input at matching times.

```sh
bun tools/pass.mjs facial performance/character.iki face.mjs polished
bun tools/review.mjs polished review-face --reference reference.png --painting neutral.png
```

3. Before reveal the coordinator gives one to three fresh viewers only `review-face/reader/portraits.png` and `review-face/reader/vote.json`. Use a clean context without history, model, thumbnails, report or notes. Keep this local. If working alone, ask the client or coordinator to arrange the read. Never invent a vote. Each viewer picks from the alphabetized names for each numbered portrait. Repeats and ? are allowed. Record neutral separately as Rest. The sheet samples the first 16 presets at most. Check any remainder in the player.
4. Collect all completed JSON votes first. Pass their paths together to score once. This writes locked-votes.json before scoring, then scores.json and a guided reply.json. Keep the files together. The reader folder contains no answer key. The surrounding work folder contains the report, so isolating the reader is essential.

```sh
bun tools/faces.mjs polished/character.iki review-face vote-1.json
```

5. Aim for 80% of the named expressions and exactly one correctly located Rest per reader. Review each missed pair at stream size. Correct weak cues within budget, render a fresh folder and ask a new reader. Preserve previous scores. Report unresolved misses to the client if the target remains out of reach. The desk flags a weak read and suggests a return to facial. Reading the sheet is required. The client still decides whether the acting works.
6. Keep the first four evidence paths and proof in reply.json intact. Add the editable module and player. Replace notes with matched timestamps, changes, misses and elapsed time. Motion review checks performance in context and can return gaze, blink or expression work directly to facial. Return staging to animator, settling to physics and binding to rigger.

## 1. Before drawing

Use [the practice guide](PRACTICE.md) for the paint sequence, priority by crop and motion tests. Give the reviewer the numbered evidence first. Keep the reason for each acting beat out of the first viewing.

Register the supplied reference on the intended artboard. Mark the tilt, eye corners, asymmetry, silhouette and floor. For each visible limb mark the shoulder, elbow, wrist and middle knuckle under the costume. Show the centerline on one planning overlay. Compare the segment lengths to the reference, accounting for perspective. A seam, glove, gauntlet or puff can sit far from a joint. Mark what becomes visible behind hair, a sleeve, a thumb, the skirt and each boot. Reserve parts for those surfaces, the moving facial planes and attached details before adding trim.

The base commission covers the supplied pose. Keep existing hand views, natural arm lag and modest wrist motion. Log clipped fingers, unclear anatomy and missing soles before drawing. Complete missing edges conservatively. Carry the same silhouettes through both weight shifts. Defer any new views to a separate extension. Spend the time saved on the face, dimensional hair and cloth, and visible follow-through. For an hour, plan a first motion review by minute 50.

Before locking the source, inspect finger lengths, thumb sides, wrists under the cuffs and boot openings. Mark unclear anatomy as a source limitation. If source selection is still open, prefer a clearer reference. If the client has locked this one, preserve it and limit motion accordingly.

Choose the moment this character would actually perform. Describe it in scene.intent with its timing. Use pairedBlink only if both eyes should close together. For a quiet greeting allow 0.35–0.5 seconds of eye contact before replying. Omit this pause for a different beat. The example is one character’s direction.

Keep finish.json with the plan and copy it into the exported take before review. Replace these rectangles and times for the current illustration. This example uses a 1024 × 2112 canvas. Rectangles are [left, top, width, height]. Omit absent items. The contact rectangle shows the hands or other joints. The scene.contact interval gives seconds. Travel gives the intended everyday yaw and pitch amplitudes in degrees.

```json
{
  "head": [300,20,410,400],
  "travel": [20,14],
  "scene": {
    "intent": "Notice the visitor, turn by 2.8 s, pause, reply softly at 3.22 s and settle without a laugh or wink.",
    "pairedBlink": true,
    "contact": [2.8,3.22],
    "gaze": [0,0,0.08]
  },
  "followThrough": [290,250,460,550],
  "cloth": [268,802,490,496],
  "soles": [310,1980,408,100],
  "contact": [0,360,1024,800],
  "times": [0,2.7,4.8,7.5,10],
  "crops": [
    {"label":"Side curl silhouette","box":[205,140,230,380]},
    {"label":"Crown light","box":[340,40,280,165]},
    {"label":"Lids and temple","box":[345,120,240,170]},
    {"label":"Blouse shadows","box":[345,450,312,332]},
    {"label":"Cuff and wrist","attachment":true,"box":[810,848,200,218]}
  ]
}
```

If a control needs a second driver for isolated testing, add a links array to finish.json. Each entry gives the input and output without Param, then increasing pairs. For example, `["EyeLOpen","InkL",[[0,0],[0.3,1],[1,1]]]` describes an auxiliary lash control. The report records all mappings. After adding finish.json, run `bun tools/bundle.mjs take-02` to include those links in the embedded player's manual sliders too. The links apply to static review poses and this player only. Include the matching controls in the delivered motion. Verify the sliders and check any external player separately.

## 2. Layer artist, retouch artist and art reviewer

Read blind/values.png at thumbnail size for light and silhouette, then blind/full.png and the registered areas. Each comparison has its own label order. Check hue and contrast against the adjacent fill before changing width. Change one cause at a time and compare again. For preserved-pixel jobs apply these techniques only to newly revealed surfaces.

Rank up to three differences that affect the whole character before touching details. Include the spaces between curls, bands of light on the fringe, the shapes of cloth shadows and the separation of overlapping materials. Pick five areas visible at ordinary scale, including a landmark that already works. Use fewer for a simple design and explain why. Give priority to a missing outer wave over a single stitch. Restore lost light and silhouette on the owning layers. Keep a record of the strongest earlier drawing.

Flip between the registered original and the neutral stack at 1×. Inspect 3× crops of the temple and lash, hair light breaks, a stitched edge, a fabric fold and the hand web if visible. Check where the artist presses, eases off, lifts the nib or lets a line disappear into light. Preserve their irregularities. For redraw, use editable paths and paint. The optional helper accepts a canvas context and authored [x,y,width] samples.

```js
import {ink} from './tools/ink.mjs'
ink(g,'#362743',[[8,14,.2],[21,26,1.1],[23,42,2],[18,55,0]])
```

Make a dedicated retouch pass on the owning layer. Remove double edges, pale slivers, abrupt stroke ends and unintended tangencies. Check contact shadows and keep a small painted overlap behind joints. Save the same crops before and after. In original-pixel mode retain visible reference pixels, retouch hidden continuations only and rerun the pixel check. The art reviewer checks the proof independently. Send visible defects back before rig tuning.

For a redraw, inspect the crown and the most distinctive repeated detail in the original. On a braid, follow a strand from its root under the hair to the first crossing. Check where each lock hides the next, how wide it is and where it catches light. Compare at least three adjacent crossings together. Check the tie and loose ends separately. On an unbraided design, use an equivalent detail such as pleats or repeated stitching. Match the actual variation in the source.

Use up to ten small named crops in finish.json. For an illustration placed at the origin at its original size on the same size canvas, omit the last argument. Otherwise include the same placement as the rig review. Use a fresh output folder.

```sh
bun tools/retouch.mjs finish.json reference.png before.png after.png retouch-01 144,8,896,2048
```

Each sheet shows the original, previous painting and revised painting at 1× and 3× on white. Choose integer crops up to 512 × 512. The count measures changed pixels between the paintings. Judge the shapes against the original yourself. A large change can still be a regression. If a requested correction shows zero change, check the owning layer and what covers it. Inspect hidden paint on its own.

### Retouch handoff

For guided redraws marked `retouch` in commission.json, assign the following work to a fresh artist. Reserve time inside the original budget. This first pass uses no correction slot. With Artist self-review, do the same work before binding and label it self-review. Original-pixel commissions keep the visible art exactly as supplied.

1. The layer artist lists the selected .layers.json **first**, then the editable source, neutral PNG and finish.json. Mark registration and named inspection areas. Keep this version. Stop here in guided mode.
2. The retouch artist opens the actual illustration, layer stack and source. List the largest visible mismatches at normal size. Inspect a face landmark, a pressure transition and a signature detail at 3×. Trace where a line starts, gains weight at an overlap and falls away in light. Follow the character’s own variation. Check the crown and three neighboring braid crossings when present. Include a nearby feature that must stay unchanged.
3. Edit a copy of the source. Work on the layers that own each contour, shadow or highlight. Preserve layer names, order, registration, hidden overlaps and untouched areas. Avoid copying reference pixels, painting a flattened overlay or inventing decoration. Recompose, blink between versions and check both backgrounds. Keep stronger earlier marks if the revision drifts. Report missing construction for the layer artist.
4. Export a **fresh** layer file. Use the two stack files for the guided comparison, replacing these paths with the actual ones. The optional final argument gives the placement of the reference on a padded canvas.

```sh
bun tools/layers.mjs revised.png revised-layers revised.layers.json
bun tools/retouch.mjs finish.json reference.png initial.layers.json revised.layers.json retouch-01
```

5. Inspect the reference, before and after on each sheet. The generated reply.json records which files were compared. Edit its notes with concrete observations, layer changes, remaining defects and elapsed time. Explain any unchanged areas. Keep the proof and first two paths intact. Append the editable source and neutral PNG to evidence. Deliver this reply. The comparison verifies the inputs, while the reviewer judges likeness.
6. At likeness review, compare `blind/values.png` then `blind/full.png` in the retouch folder. Examine five numbered 1× comparisons before the corresponding `-detail.png` enlargements. Each area has an independently shuffled pair. Record A, B or tie with one visual reason for each. Then read `reveal.json`, compare votes to the selected revision and check earlier art if this is a correction. The desk also shuffles the comparison on opening. Its A and B order is local to that viewing. Use filenames when recording verdicts.
7. Send a lost contour, shadow or pressure transition back to `retoucher`. Send a missing or misassigned layer to `artist`. Restore the stronger earlier marks on a new copy. Approve only the stack that should be rigged. Compare the first neutral export against that exact painting. With Artist self-review, use this sequence as self-review.

## 3. Rigger

### Refine linework on the approved take

Carry the selected drawing through to the bind. If a line looks soft at rest, compare the neutral painting with the native export on 00-ink. The shared exporter leaves a transparent gutter and maps full pixel edges. On an older take, try `bun run refine take/character.iki --align control` to isolate sampling. For a redraw with the same registration, substitute the revised layer folder or .layers.json for `--align` and choose a fresh destination. Keep the matching finish.json beside the input. README.md describes optional lash ink, join intervals and everyday pitch keys.

Inspect the actual playback. Match camera, character left and right, tilt direction, timestamps and solver state. Compare 02-lids near closure and smiling, 03-nod for jaw travel against the collar, then the full scene through a reversal. `report.ink.sameRig` checks embedded motion and geometry against a previous review. Record missing or remapped controls separately. A revised bind continues through the assigned specialist passes.

Check rest against the accepted stack. Author the face turn as connected forms. Let the nearer and farther eyelids follow their eye sockets. Test jaw taper, ear reveal, nose travel, fringe clearance and the neck shadow in both directions, pitch and all four corners. Add separate silhouettes or occlusion keys where necessary. State the useful angle range if an endpoint breaks.

Choreograph the director's scene from rest through return. Reserve the standard laugh and wink for comparison unless the client actually wants them. Let gaze lead, the shoulders answer the head and the pelvis carry weight into the planted feet. Anchor hair roots, the tied knot, seams and jewelry clasps. Give loose locks, tips and hems different travel, lag and settling according to material. Inspect at full figure and face size. Increase response only where it is hard to see. A stable torso can still breathe.

Use the same local coordinates for all landmarks and wrist targets. Positive angles below are clockwise in drawing space. Convert signs for the rig. Set limits from the pose and character. These numbers only illustrate usage.

```js
import {limb} from './tools/limbs.mjs'
const arm=limb([shoulder,elbow,wrist,knuckle],{branch:1,shoulderRange:[-24,24],bendRange:[1,78],palmRange:[-30,30]})
const result=arm.solve(wristGoal,10)
```

The final argument is the desired palm angle relative to the forearm. The solver returns shoulder, elbow and wrist rotations relative to rest. Inspect points, limited and error. Reduce unsupported travel. Attach the cuff to the forearm, sleeve across the elbow, and palm and finger roots to the wrist. Check the thumb web and nails against both backgrounds. Test the feet under weight shift.

The optional rigOptions export in a trusted drawing or cutout module goes to the layer generator. Use calibrate for character-specific bindings. Keep primary curves separate from physics. Let attached roots lead and tips follow. Check a turn, abrupt stop, reversal and release. Keep secondary outputs off the acting tracks. For Cubism runtime, apply physics once after primary motion. Turn it off when playing an animation with baked secondary keys.

Export a synchronous `scene(t)` function from the trusted drawing or cutout rig module. The build samples it at 60 Hz from 0 through 10 seconds after calibration. Return an object of primary values keyed without the Param prefix, using the same controls at every sample. Include the auxiliary primaries your rig needs. Omitted controls stay at their defaults. Leave all solver outputs out. The builder writes an editable Rehearsal motion with zero fades so idle cannot take over the endpoints. This small timing example demonstrates one nod only. Develop a complete performance for the actual brief.

```js
export function scene(t){
 const u=Math.min(1,Math.max(0,(t-3.22)/.86))
 const nod=-7*Math.sin(Math.PI*u)**2
 return {AngleY:nod}
}
```

Alternatively, author `model.motions.Rehearsal[0]` directly in calibrate with a description, duration 10, fadeIn and fadeOut zero and primary curves. Use only one method. The desk and index.html play this motion. Models without it fall back to the standard exercise and trigger a review warning. A fallback or a named gesture in the menu cannot establish that the client scene was delivered.

### Further acting studies

Choose contrasting intentions. For a large commission aim for a second silent reaction, a weight change if visible and a few distinct reusable facial looks. Protect the commissioned scene, agreed time and pose limits. Rehearse extra studies in a separate copy if the brief limits delivery. Keep each scene's timing in the drawing or rig module. The following small example shows the interface. Replace the values, dependency links and staging for the actual character.

```js
export const repertoire={
 faces:{
  considering:{EyeLOpen:.96,EyeROpen:.76,BrowLY:.58,BrowRY:-.31,MouthForm:-.38}
 },
 scenes:{
  Looking_back:{
   intent:'A small sound interrupts her. She looks back, waits and relaxes.',
   play(t){
    const rise=(a,b,u)=>{const n=Math.min(1,Math.max(0,(u-a)/(b-a)));return n*n*(3-2*n)}
    const hold=u=>rise(.8,1.1,u)-rise(3.3,4.2,u)
    return {EyeBallX:.54*hold(t),AngleX:12*hold(t-.18),BodyAngleX:3*hold(t-.38),
     BrowLY:.3*hold(t-.14),MouthForm:.36*(rise(3.6,4.4,t)-rise(6,7,t))}
   }
  }
 }
}
```

Use unique letter-led IDs of up to 32 letters, digits or underscores. Each face gives control targets at neutral, with the Param prefix omitted. The builder multiplies lids to preserve blinking and adds the remaining deltas. Keep MouthOpenY, binary selectors and solver outputs free. Try the native Expression control during idle and speech. New scenes follow the ten-second primary contract. They appear under Gesture as Scene_ names and in playback.html as numbered scenes. The main desk keeps the first scene for comparable reviews. Up to eight added faces and three added scenes fit this helper. Leave out unused sections. Treat these as capacity limits.

## 4. Reviewer and producer

First watch each numbered scene as a single view. Write the thought change, transition time and weakest beat. Reveal direction switches that scene to synchronized physics off/on. Before opening report.json read **17-faces** and **18-pitch**. Guess the expressions, rest and pitch order. Check **19-compound** for lash, glint, lip and corner problems under diagonal motion. **20-beats** samples extra scenes at fixed times and may miss a short event. Compare with report.audition and scrub the actual transition. Record whether you had already seen the intent. The expression sheet holds up to 16 presets for one second each against the same neutral base. Check longer fades separately.

**21-nod** uses pitch in isolation. **22-shift** uses body and stance with head inputs at neutral. Their output tables record the first sample over 5% of each channel's peak, the peak time during the first hold and the tail after 3.70 s until within 5% for the remaining samples. Null means still moving at 6 s. Times are in seconds. Check rendered movement at the actual attachment before diagnosing stiffness or excessive motion. A still crop can be correct. Use a dedicated input for springs outside these tests.

scene.gaze is optional with scene.contact. It gives horizontal and vertical targets and a radial tolerance in control units. Calibrate eye contact from the rendered pupils at the planned head angle. Centered slider values alone cannot verify where she is looking. The 101-sample floor check covers the main scene only. Inspect the extra scenes in Soles view.

1. Open the review folder’s **playback.html** offline. Watch the client scene twice at 1× without scrubbing. Read the acting against scene.intent, including the listening pause, blink, mood and loop boundary. Check the transition back to idle in the take’s index.html. Return a missing or out-of-character scene to the animator when available, otherwise to the rigger. If you could inspect only sampled frames, say so.
2. Compare **15-travel** first. Hold the camera steady and look at the vertical center column. Do fringe, crown, eyelids, chin and neck shadow change together against the collar, or do the features slide within a fixed head? Check the corners. Then inspect **10-depth** for stress limits. Report them separately from the usable range.
3. In playback.html switch to **Standard exercise** and **Reverse and settle**. The two panels share primary controls at every timestamp. Start at full size, then isolate an attachment and fabric. Mark a fixed root and free end on each. Record when the root stops, what keeps moving and when it settles. Watch a pleat or hem separately from moving jewelry. Fixed pixel thresholds and active spring counts cannot decide whether the motion reads.
4. Check **16-cloth** when applicable. Inspect report.floor for sole changes across 101 scene samples. A moving shadow or occluder may also change those pixels. Check report.performance for paired and one-sided closures, contact-window ranges and the largest loop differences. These are diagnostics. Verify the eyelids, gaze and floor in the actual render.

Run `bun run review take-02 check-02 --reference reference.png --painting painting.png` with a fresh output path. If the original has added margins, supply its registered placement via `--crop x,y,width,height`. Check the registration before interpreting differences. Inspect sheets 10–13 for head volume, partial and closed lids, hand contact and ink. Use 08 for the separate on/off reversal. Watch the whole player at normal speed, then scrub. Check report.json for the clip used, missing controls, still channels, resets, clipping, settling and duplicate keys. A still channel needs a test with its intended driver.

Report the affected side, pose or time, evidence path, and the retest. Return paint gaps to the artist, binding faults to the rigger, and simulation or acting faults to their assigned maker. A passing geometry test alone cannot approve anatomy. Reopen the delivered file. List any remaining defects, untested poses, and the difference between live simulation and baked motion.

Sheet 14 replays a standard turn with solver outputs off and on, independent of the custom scene. Set followThrough to a hair or garment crop including both attachment and free end. The everyday report counts changed pixels as a diagnostic only. Watch the turn and inspect the timing. Verify a quiet root, a visible lag at the tip and a clean settle. For revisions use --previous with the prior check directory and inspect report.revision. Verify the specific rejected frames, including subframes. Hold unchanged defects. Report art approval, motion approval and delivery separately.

### Check the performance at viewing size

**Connections.** In `finish.json`, mark the most fragile visible joint with `"attachment":true` in a named crop. For example, `{"label":"Neck inside collar","box":[290,575,260,175],"attachment":true}`. Measure the box on this character’s canvas. Include both surfaces with room for travel. Check the reference, painting and neutral rig on 13-retouch. Hide the front layer and follow the hidden paint through the overlap. A collar lining drawn across the throat can look disconnected even with fully opaque pixels. Put the lining behind the neck and the front pleats above it. Preserve intentional gaps.

On **27-joins**, each three-row block shows the nine everyday poses in the center and stress poses on the outer edges. Check where the neck meets the jaw and shirt, hair meets its roots, sleeves meet hands and accessories meet their supports. Watch a reversal and the return at 1× with physics on. Pause at the worst frame. Compare physics off to distinguish a drifting attachment from a missing underlayer. Record the join, time or pose, cause and retest. Show the same frame after repairs. A sheet or a clean mesh report alone cannot certify contact.

* **Turn.** Cover the eyes and compare left, center and right on 15-travel. Track the cheek, hairline, headwear, fasteners and outer hair as connected surfaces at the everyday angles. Check a diagonal with the eyes restored. Avoid moving a feature farther just to increase the angle.
* **Speech.** Sheet 25-speech samples the opening peaks and the valley between nearby jaw beats in the saved first scene. A single peak gets its own strip. Compare the actual width, corners and cavity against the intended syllables. Ask a new viewer what the character meant before showing the script. Preserve the neutral mouth.
* **Smile.** Compare the moving blink on 24-blink with the smiling hold and reopening on 26-smile. Use the lid values to tell an opening iris from a leak during closure. Check an isolated blink before attributing a simultaneous mouth key to the eyelids. Sheets 25 and 26 appear only for detected events in an authored rehearsal. The times and controls are in report.actingWindows.
* **Blind read.** Keep the hair in place and allow repeated answers. When a fringe covers the brows, differentiate similar expressions through the visible lid angles, cheeks, gaze and mouth. Recheck the confused pair with a fresh reader and record individual misses separately from rest.
* **Springs.** Compare report.stream.parts with sheet 23-stream at the chosen viewing size. Check each free end and its attachment separately. A tiny secondary detail can stay quiet. Look for a readable delayed silhouette, clean reversal and calm settle.

## 5. Optional pose extension

Classify by what is visible. If the cuff lifts, complete the hidden skin. If the hand turns over, new fingers appear or a grip requires contact, retain the working base and open a separate request. Use a supplied guide or, with permission, use the imagegen skill to study only the changed region. Include the old silhouette and the intended one in the mask, with joint and shadow margins. Keep the face, shoulder, cuff, camera and lighting registered. Check thumb side, finger count, knuckle perspective and contact order before approving the guide. Without a suitable guide keep this view pending.

Redraw approved new surfaces on editable layers and preserve the original control IDs. For binary alternate artwork in the Kanadeus rehearsal, use one ParamSwap_ selector per mutually exclusive pair with opposite opacity bindings and values 0 or 1. Provide matching silhouettes and a guided intermediate pose where needed. Check every transition at 60 and 120 Hz against pale and dark backgrounds for opaque wrists, smooth contours and stable cuffs. Check contact and release in the hair or fabric. Verify other players separately. With the extension off, the base poses must still match.
