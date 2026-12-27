# Kanadeus guided commission

See [START.md](START.md) for setup. The client has already prepared the order in Kanadeus. Read brief.txt and perform only your assigned role. Return the requested proof and reply files. Keep earlier versions.



### 1. Art director · director

Study the reference. Write a plan with named likeness landmarks, original crop, intentional asymmetries, moving surfaces and a part estimate by region. Inventory everything hidden by each moving object. Include hair behind the head, neck behind the jaw, sleeve behind cuff, leg inside boot and far surfaces at a turn. Define acceptance tests and preserve prior approvals.

### 2. Layer artist · artist

Read the plan and the last return note. Keep the strongest take. Use an unused version number. For a redraw, create editable drawing source and a separate neutral painting. For original pixels, supply the [registered stack and ownership proof](CUTOUT.md). Compare the reference and painting at matched scale. Recheck any returned defect. Document visibility, attachments and hidden extensions for the rigger.

### 2b. Retouch artist · retoucher

On guided redraws with retouch enabled, work from the selected layer file and its editable source. Follow section 2 of FINISH.md. Compare, repair, recompose and export the new stack. Inspect every comparison sheet. Complete the generated reply.json. Pass the result to likeness review. Stop here.

### 3. Art reviewer · artReview

For guided redraws, inspect the previous and retouched painting at matching scale against the illustration. Return line pressure or detail defects to retoucher, and construction problems to artist. Review the resulting retouch before binding. Approve only the selected stack.

Inspect the reference, painting and close crops yourself. Check landmarks, silhouette, light, line weight and occlusion by temporarily hiding the covering layers in a separate view. Verify original pixel ownership when applicable. Save a verdict with evidence. Approve a named stack or return it to the artist with a precise defect and retest. Leave the source alone.

### 4. Rigger · rigger

Use the accepted stack. Bind the face, limbs, accessories and springs where needed. Build a new take. Run the [review](README.md) with reference and neutral painting. Inspect likeness at rest, then articulation, overlaps, weight, physics and return to rest. Save findings and a playable export. If the drawing lacks coverage, identify the missing surface for the reviewer.

With dedicated passes, stop at a playable bind. Expose free-tip and accessory parameters and their useful ranges. Leave the client scenes and spring polish for the next roles.

### 4b. Physics artist · physics

Start from the chosen bind. Tune independent delays from anchored root to free tip. Inspect the same nod, shift and reversal with simulation on and off. Record peak, lag, settling, drift and any missing binding. Save a new take using kanadeus pass. See FINISH.md.

### 4c. Animator · animator

Use the approved physics file. Direct a change of thought and a held reaction in the character’s own timing. Export Rehearsal and contrasting studies with kanadeus pass. Leave geometry and solver values intact. Record the times to judge.

### 4d. Facial performance artist · facial

For guided orders with facial enabled, refine the expression targets and face keys on the selected animation. Compare the same gaze, blink, reply and return on both takes. Have the coordinator collect a fresh blind read from the reader folder alone. Complete the scored reply before motion review. Follow the facial section of FINISH.md.

### 5. Motion reviewer · motionReview

For specialist jobs route binding faults to rigger, lag or settling to physics and staging to animator. When facial is enabled, check the recorded votes and send unclear expressions or eye and lip timing to facial. Otherwise the animator handles them. A revision repeats the following passes and a fresh review.

Reopen the saved model and examine the review sheets and full frames. Combine head turn, blink and speech. Check attachments, cuffs, stance and planted soles. Compare spring reversal and settling with physics off and on. Compare against the strongest earlier take under matching inputs. A drawing issue goes back to the artist and through art review again. A binding issue goes back to the rigger. Approve only a named take.

### 6. Producer · delivery

Read the latest two approvals. Verify the selected stack and model match. Reopen the final player offline. Save a delivery note listing the model, player, source, layers, review evidence, counts, observed limitations and checks still pending. Keep the original and private working files out of public deliverables. Never publish from the desk.

## Handoffs and limits

Use the job ID, turn and role in the current brief. A motion reviewer might reply with this object.

```json
{"job":"example-job","turn":5,"role":"motionReview","outcome":"revise","returnTo":"rigger","notes":"Left boot lifts on the weight shift. Check the sole at both extremes. Spent 2 minutes.","evidence":["check-01/report.json"]}
```

Use `ready` for work, `approve` or `revise` for reviews. Only a revision includes `returnTo`. Include 1–10 real evidence paths relative to the kit with forward slashes, plus findings in 1–1,200 characters. State elapsed working time. Treat prior notes as observations only. If inputs are missing, stop and report the blocker instead of inventing an approval.

The whole job gets two correction passes. After that, the client can approve the current take or export the project with notes. For an older project on hold, choose Reopen last review to return to that decision. The time budget is planning guidance across all stages. It cannot cap an external account's usage.

