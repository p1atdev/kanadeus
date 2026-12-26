# Your Kanadeus commission

This folder contains the Kanadeus tools and your commission. Keep it together and private. Each new character gets a fresh folder.

**Before sharing this folder**, check that you have permission to adapt the illustration and send it to your chosen agent. It may contain the original, notes and review images. Check the provider’s data settings and costs. Agree on AI use and credit with the artist or client.

**Redraw** uses the illustration as a reference for a new painting. Build editable layers from scratch, including hidden surfaces. Tell the client where details or motion differ. **Keep pixels** is experimental. Preserve existing visible pixels, draw missing areas and check for seams. Report what you actually tested and keep earlier takes.

1. Have Bun 1.4.2 and Chrome or Edge on your PC. Open the folder containing `brief.txt` in your own coding agent, such as Codex or Claude Code. Downloading the kit starts no job.
2. Choose **Copy agent request** in Kanadeus and paste it into your agent chat. Your agent can install the tools with your approval. If you prefer manual setup, run `bun install --frozen-lockfile --ignore-scripts` once in this folder before pasting the request. Both methods need internet access for the first install. The time target covers the whole commission. Your provider controls billing.

## Artist self-review · recommended for beginners

One artist draws, rigs and checks the result. Choose **Import take**. Select the `.layers.json` drawing and the `.iki` rig together or separately. Press Play and watch the full scene. Compare the performance with your brief. Choose **Export review** to save a portable project. You can skip the guided steps below.

For a change, pause on the detail, pin it, write a note and choose **Keep note**. **Return with notes** prepares a repair brief. Use **Extract All** and **Browse** to select the folder containing this START.md. The ZIP creates an `updates` folder inside it. Paste the new request into the agent chat. Keep the editable artwork and earlier takes.

## Check with me · guided steps only

Import the drawing or rig before loading the agent’s JSON reply. You can make review decisions yourself. Extract each new brief into this folder and paste its request into the agent chat. Each brief has a separate folder under `updates`. The tools only need installing once. In an update, keep working at the kit root and pass `--update updates/<id>` before the arguments for `brief.mjs`, `rig.mjs`, `retouch.mjs` and `faces.mjs`. Use the exact folder in the copied request. Preview it with `bun run agent:preview --update updates/<id>`. Leave the original checkpoint intact.

## For the artist

Keep the editable artwork and working files here. To deliver a reviewable painting, use `bun tools/layers.mjs painting.png layers take-01.layers.json` with the actual proof and directory of registered RGB or RGBA layer PNGs. This writes a new review file with the painting, cropped PNGs and their original positions. Use a fresh name per take. For a cutout use the finished registered layers including the hidden continuations. Send the .layers.json file as the painting. The client can inspect it without loading the source into a drawing program.

For guided work keep the reply JSON separate. Name the actual painting or rig file in the evidence. Read RUN.md for the scope and STUDIO.md for the role.

## Guided commissions only · retouch and review

In a new guided redraw, list the .layers.json first, followed by the editable source and finish.json. Give the retouch brief to a fresh artist in the same folder. Follow [the comparison steps](FINISH.md#retouch-handoff). Import the revised layer file, then the completed comparison reply. Choose **Compare details** to check the reference, drawing and retouch. Only the selected retouch goes on to likeness approval. An artist working alone performs this pass as self-review. Keep visible pixels untouched on original-pixel jobs.

Choose A, B or a tie before you reveal labels. The desk shuffles each area. Review the full silhouette first. Use 1× and 3× for closer checks. For motion, ask for the review folder’s playback.html. It contains the rig. Keep it private. The desk labels the performance **Client scene** or **Standard exercise**. Check the former against your brief.

In a guided commission the .iki passes from rigger to physics artist to animator to facial performance artist before motion review. Each keeps the prior take and returns a fresh .iki first in evidence. For the blind read give a fresh viewer just the two files in the new review’s reader folder and return their filled vote to the artist. See [Dedicated motion passes](FINISH.md#dedicated-motion-passes) for playback and repair paths.
