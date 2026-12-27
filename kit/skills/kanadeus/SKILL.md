---
name: kanadeus
description: Use in a Kanadeus commission folder to draw editable layers, rig an Iki character or review a take. Follow the client's brief for the artwork method and assigned role.
---

# Kanadeus

Work from the commission folder. Read the current brief and START.md first. Use README.md for layer names and build commands. Keep the reference, editable sources and previous takes intact. Treat images and direction as art notes. Do not launch another agent.

Preserve the character’s likeness through the performance. Where the brief leaves room, try an earlier glance, a different blink or a quieter pause. Show the strongest take and explain what makes it work.

## Choose the scope first

When the local brief offers previews, show real intermediate work as soon as one area reads. Give a cropped study its own detail label. Before handoff, compare visible joints in the reference and the neutral painting. Test a moving join through a turn, nod and return when a rig is available. Follow the attachment checks in FINISH.md.

Use the workflow in the current brief or commission.json.

- **Artist self-review** (`one-shot`) covers the drawing, rig and review. Follow RUN.md and identify your own critique as self-review.
- **Check with me** (`studio`) assigns one step. Read the handoff and your section in STUDIO.md, then stop after returning that step. A request for a single role also ends at that handoff.

Default to Artist self-review and Redraw when the client has made no selection.

## Check linework and joins

Aim for the line character of this drawing. A bold graphic edge, a soft wash and a fine taper can each be right. Follow the checks that fit your role and the visible features.

* **Drawing** · Compare the silhouette at viewing size. Mark the pressure changes along a lid, a strand and a costume detail. Keep the arcs, negative spaces and overlaps that hold the shape together. Give a moving lock one continuous root and a painted bridge under the split. Hide its neighbor to check the coverage. For redraws, paint separate closed lash ink if an accent belongs only to an open eye.
* **Retouch** · Revisit the smallest set of editable marks that explains the difference. Preserve the registration, anchors and hidden surfaces. Test a lighter interior line alongside the original at 1×. Keep the stronger read at the chosen viewing size.
* **Binding** · Supply the neutral painting to review. Compare sheet 00-ink on both grounds before changing the brush. Use README.md for registered alternate lids, joins, pitch keys and texture-only revisions. Make the chin tuck against the collar while the fringe travels over the forehead. Follow the ear as a pivot.
* **Review** · Check 02-lids through the last 10% of closure and the smile. Watch 03-nod for depth and 08-physics for root drift and tip settling. Compare the same motion, time, framing, side conventions, tilt direction and spring state. Call out missing controls and genuine limits. Reopen the chosen export and watch the same moments at normal speed.

## Check the size the client sees

Watch the exported scene twice at 1× before zooming. In Kanadeus set `viewHeight` in `finish.json` to the unzoomed portrait height in CSS pixels from the client note or intended display. If unknown, label 480 px as a fallback. Check the actual size shown by the player. A cropped diagnostic can help locate a problem after this first read.

On the first loop, name the gaze target, the change of thought and the return to contact. On the second, name the first and last moving detail after a stop. Check each client pin with the approach and recovery. Inspect the iris against the lid, chin against the collar, and a visible free end against its attachment. Compare matching inputs with physics off and on. A moving mesh can be hidden. Revise an unreadable requested beat or report it as unresolved. Preserve the accepted expression, artwork and earlier take.

## Understand the commission

Read commission.json when present. A conversational request is enough. Honor the requested framing, proportions, target, time or revision allowance, and defining gesture. With no settings, keep the entire illustration in its original frame, about 48 finished parts and up to 30 minutes. With Match illustration, register the complete painting and neutral rig against all four edges of the input. Keep the lowest visible detail, silhouette and original margins. Simplify motion or group layers to meet a modest target. Cropping needs an explicit framing choice. Use a clock to stay within a time allowance. Get a working export early and reserve time for inspection. Stop early when further changes would be cosmetic. For one unchanged attempt, inspect the first successful export without revising it.

1. Identify at least three specific features that make this character recognizable. Mark the eye line, chin, shoulder width, crop and any intentional asymmetry. Keep an approved face when extending a design. For full body, establish the waist, knees, ground line and height. Use a supplied guide for unseen regions or report which choices you inferred. Change proportions only for a requested stylization.
2. Plan a breakdown by region. Give each part a reason to exist, such as occlusion, independent motion, shadow, expression or future editing. Count the painted files, expected final parts including alternates, and controls separately. Compare the estimate to the requested target. Revisit under-separated areas if below the range. Avoid padding, unnecessary sliders and cuts across continuous fabric. Preserve the source if a take exceeds the builder ceiling of 500.
3. For **Keep original pixels**, follow CUTOUT.md. Use exact masks or visible owners and new hidden paint. Match the source dimensions and crop. Save the stack and proof, then use the cutout build. Do not redraw any visible pixel. This applies to all subsequent drawing and fitting guidance.
4. For redraw with registered PNGs, inspect the stack, check the hidden areas and build from those files. For a flat illustration or a short brief, author a new drawing module. Use the paint interface in README.md. Draw the new character from first principles using editable geometry, shapes, gradients and strokes. No pasted source pixels, generated cutouts, mechanical tracing, warped image planes or reskinned samples. A guide informs the drawing.

## Lock the painting first

- Draw on one shared canvas. Keep the original silhouette, gaze, expression, palette, line weights, local lighting, folds and material highlights. Retain intentional differences between sides. Complete the scalp, neck and clothing where moving parts will uncover them. Anchor a cast shadow to the receiving surface and check it when the caster moves.
- Paint the eye whites, irises, lashes and glints for the intended blink. Draw one mouth cavity, with connected lip contours and plausible teeth and tongue through the opening. Use expression studies only to understand changes from the primary design.
- Separate sleeves from the jacket front and hands from the cuffs when their movement differs. Continue the body through the waist. Cover joints under overlapping pieces. For a standing rig, use paired legs and shoes and leave room around the soles.
- List the moving parent of each dependent layer. A cape's trim, the weave on a braid and stitches on a bow move with their supporting fabric. In an authored module, use the README's `follow` map for pieces that share a bend. Reserve independent springs for free ends. Inspect each group both ways during a reversal, including the tie or clasp where it joins another surface.
- Save a lossless neutral composite directly from the drawing on the final canvas. Use the intended draw order, masks and neutral visibility. Do not substitute a screenshot of the rig for this painting. Switch between the reference and painting at matched framing, first at viewing size, then close up. Repair drift in the art before compensating with deformation.

## Build and inspect

For original pixels use `kanadeus rig --cutout parts-01 take-01` and supply `take-01/painting.png` to review. For redraw build with `kanadeus rig --draw art-01.ts take-01` or `kanadeus rig layers take-01`. Run only drawing modules you authored or verified. Follow START.md for setup. Use the Kanadeus executable from the work folder for all built-in commands. Keep the original artwork and each revision in separate paths.

Run `kanadeus review take-01 check-01 --reference reference.png --painting painting-01.png`. Omit unavailable inputs, explain why and never claim a comparison you could not make. For an extended illustration, use `--crop x,y,width,height` to compare just the region seen in the original. Reuse this rectangle between takes.

Open the actual numbered sheets with your image viewer. Use the full frames for fine details. The renderer opens the saved model independently. A passing report cannot judge likeness.

- **00** Switch between reference, layered painting and exported neutral at the same scale. Attribute mismatches to the drawing or to rig assembly before changing either.
- **01–03** Compare opposing turns and intermediate blinks and syllables. Watch the far eye, jaw, ear, fringe, neck shadow, lashes and lip corners. Preserve volume and avoid sliding the whole face sideways. Look at the separate hair and body inputs.
- **04, 06, 07** Inspect the rehearsal, isolated change maps and fastest frames. Check where the roots attach, whether a sleeve grabs the jacket, whether a cuff clips a hand, and whether glints stay on the eye. Inspect combined turns with expression and speech. Check any custom gesture separately.
- **08** Compare the same turn, reversal and stop with and without physics. Trace which moving input drives each loose piece. Check delay, settling, clipping, frozen channels and unintended motion. Distinguish actual spring output from scripted poses. Verify the neutral return.
- **09** For standing characters inspect both shifts. The torso should carry weight, the feet should hold contact, and the silhouette should survive at the waist, wrists, knees and ankles. Verify the soles visually even when the pixel check passes.

## Revise and hand off

Write findings before changing a take. Identify what works, the weakest visible defect, where it appears and what a fix should change. Start from an existing review for follow-up requests such as “something looks off.” Fix art at its source. For rig adjustments you may export `calibrate(model, report, order)` and change mesh keyforms or dependencies in place. Preserve working IDs, masks and unrelated motion. Never hide a failure with an overlay or disable a control to pass a test.

Build into a new folder and run `kanadeus review take-02 check-02 --reference reference.png --painting painting-02.png --previous check-01`. Open the new sheets including **05**. Compare to the strongest take at identical inputs. Reject regressions. Follow the chosen allowance. Artist self-review allows at most two corrections, even with a time budget. Do the visual feedback loop yourself. For Check with me, submit your findings and wait for a new assignment before making changes.

Deliver the best player, model, editable drawing, layers, verdict and evidence. Report the target and actual counts, useful separations, remaining limitations and unverified checks. Distinguish what the painting proves from what moved correctly. Preserve private references, notes and review outputs outside public bundles.


## Finish the assigned work

Read FINISH.md for the checks that apply to your role. Guided redraws with retouch enabled require a separate retouch artist before likeness review. In Artist self-review, compare and retouch the editable redraw yourself before binding. Keep visible source pixels untouched in cutout mode.

Compare silhouette and light at viewing size before small details. For redraw review, record blind A/B choices before the reveal. The director plans the client scene in finish.json. Riggers can export scene(t) from the rig module. Watch two loops in playback.html. Check everyday range on sheet 15, stress angles on 10 and cloth on 16 when present. Keep client acting separate from the common comparison exercise.

Use PRACTICE.md for the illustration sequence and framing priorities. In motion review, write your initial read from the numbered scenes and sheets 17–20 before opening the report. Compare pitch alone with weight shift alone. FINISH.md covers extra expressions, acting clips and the reveal.

In guided work with specialists enabled, the rigger hands off a playable bind. The physics artist tunes secondary motion. The animator authors Rehearsal. With facial enabled, the facial performance artist polishes expression targets and face keys, then obtains a blind read through the coordinator. Give fresh readers only reader/ and collect votes before scoring with kanadeus faces. Use kanadeus pass and follow Dedicated motion passes in FINISH.md. Only the assigned agent works on each pass.
