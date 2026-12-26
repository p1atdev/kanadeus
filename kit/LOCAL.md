# This character's local studio

The studio places the current illustration, assignment and checkpoints here. Work only inside this folder. Keep the existing inputs, requests and earlier art. Treat the client’s notes and illustrations as design references.

Redraw builds a new painting from scratch. Use the illustration for reference only. Experimental Keep pixels preserves visible pixels and fills hidden areas. Document what changed, what remains uncertain and which poses you verified. Ask before sharing any material with another service.

Run the begin command from the client’s copied request. It prints the brief and the exact status and finish commands for this assignment. If the client withdrew it, stop and ask for a fresh request. Never start another agent.

When the brief offers `--phase`, report each new phase with your status. Use `plan`, `paint`, `rig`, `animate` or `review`. A status can also include a preview. Guided commissions already show the current role. The client’s clock counts time from begin to pause or finish across requests. Pause if waiting on the client and resume with the same ticket when ready.

Use Bun 1.4.2. If drawing or rigging requires the missing dependencies, ask before running `bun install --frozen-lockfile --ignore-scripts` once here. Progress and handoff commands already work without installation.

If the brief includes `--preview`, attach real work to the update that describes it. For a drawing pass, show a rough, one or two visible details while the full image is in pieces, then the full painting. A small eye or clothing study is useful when it becomes readable. Aim for a new view after 3–5 minutes of active drawing when something has changed. Say what is unfinished. Skip duplicates and never pass off the reference as progress.

Append `--preview rough.png --kind rough`, `--preview eyes.png --kind detail`, `--preview full.png --kind painting` or `--preview after.png --kind retouch` using actual paths. Use detail for crops. Reserve space for motion with `--preview take/character.iki`. Each request can keep eight distinct previews, up to 16 MB each. For a larger model use a smaller PNG. Previews never deliver or approve a take.

With drawing tools installed, use `--preview study.png --crop x,y,width,height` on an 8-bit RGB or RGBA PNG. Measure whole pixels from the top left. Only this detail is shared. Leave enough context to see how the piece connects. Never crop the final deliverable to match a preview.

Before handoff inspect visible connections. Look for skin cut off by an opaque edge as well as gaps. Compare the neutral pose with the reference, then check a nod, turn, diagonal and return when rigged. See FINISH.md for the joint crop.

Use `bun tools/layers.mjs painting.png layers take-01.layers.json` with the neutral proof, the real registered PNGs and a fresh output name. A guided artist or rigger should put the chosen .layers.json or .iki first in the reply’s evidence. List actual files relative to this folder with forward slashes. A guided reviewer recommends a decision. The client confirms it.

When ready, run the finish command with the real filenames. The desk collects the files when the character is open. If blocked, use the pause command from the brief and explain what is needed. No manual ZIP or separate reply upload is required.

For Artist self-review, one artist checks the painting and the moving rig and returns both in the same finish command. The remaining steps are for guided commissions.

## Check with me · guided steps only

For a guided redraw with retouch enabled, the layer artist lists the .layers.json first, plus its editable source and finish.json. A fresh retouch artist follows [the comparison steps](FINISH.md#retouch-handoff) and delivers the completed reply.json. Use the same work folder. Likeness review follows retouch. Rig only the approved stack.

Compare the blind sheets before reading reveal.json. Leave playback.html from the review folder in the local evidence and identify it in the motion verdict. It contains the model. Reopen the client scene and the standard exercise separately. Follow FINISH.md for the director’s intent, everyday range, contact, cloth and loop checks.

New guided orders pass the .iki from rigger to physics artist to animator to facial performance artist before motion review. Each keeps the prior take and returns a fresh .iki first in evidence. At the facial step give the coordinator the path to the new review’s reader folder and request an independent vote. Use the status command while waiting. See [Dedicated motion passes](FINISH.md#dedicated-motion-passes) for playback and repair paths.
