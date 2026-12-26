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


## Let the agent check its own work

The skill asks an agent with vision to compare the export with the reference, inspect controls in isolation, repair the biggest visible errors and retest. It first compares the independent layered painting with the reference, then checks whether the exported model holds that likeness. It can revise within the chosen allowance. Ask for a single untouched attempt if you want a baseline. If a revision is worse the agent should keep the stronger take.

The review command needs Bun 1.4.2, the dependencies from the build instructions below, and local Chrome or Edge with WebGL2. Set KANADEUS_BROWSER to an executable path for another Chromium installation. Run from the kit folder with a new review directory each time.

```sh
bun run review take-01 check-01 --reference reference.png --painting painting-01.png
bun run review take-02 check-02 --reference reference.png --painting painting-02.png --previous check-01
```

Each take needs a self-contained .iki file. The builder also provides inspection.json with feature bounds. Supply an independently drawn neutral composite at the model canvas dimensions. Omit --painting if unavailable and omit --reference for text-only characters. If a drawing adds padding, supply the original rectangle with `--crop x,y,width,height` in model pixels. The crop applies to the likeness check.

The separate renderer loads the saved model, checks fixed poses and return to neutral and samples 101 frames of the rehearsal. Open the numbered sheets for likeness, poses, intermediate eyes and mouth, isolated controls, scene samples, paired comparisons, motion maps and fast moments. In 06-links, red pixels changed when only that group moved. Sheet 08 compares the same driver inputs with and without the saved springs through a reversal and stop. This is a separate six-second test at 60 Hz. Sheet 09 shows a standing character's weight shifts, waist and feet. The report compares the shoe region when the source bounds are available. Inspect the full PNGs in frames/ when something looks wrong. report.json records motion measurements, model hash, missing parameters and warnings. Geometric warnings come from the base rig before any custom calibration. A clean report cannot establish artistic quality. The agent must actually look at the images.

Drawing modules can export a synchronous or asynchronous `calibrate(model, report, order)` alongside paint. This function edits the assembled model in place before validation and export. It may return JSON notes. Use it for changes to part dependencies and mesh keyforms. Keep the drawing module with the saved model. Reimporting plain PNGs alone does not restore custom calibration.

## Layer contract

Use a front-facing portrait, waist-up or head-to-toe drawing. Every file has the same transparent canvas with its original margins. Paint each visible part once and fill in the regions that turning or blinking will uncover. L and R belong to the character, so eye_L is on your right.

| Role names without .png | Artwork |
| --- | --- |
| face, eye_L, eye_R | Face without features and two complete eyes for a minimal rig. Use whites alone when you supply separate eye parts. |
| mouth | Closed mouth for a simple rig. Optionally add mouth_open. |
| mouth_inner, lip_upper, lip_lower | Use these three together in place of mouth. Paint the lips around one open interior. Optionally add mouth_teeth and mouth_tongue. |
| iris_L, pupil_L, highlight_L, lash_L, lash_lower_L, brow_L, blush_L | Add right-side partners. Leave clear contours around the whites and lashes. |
| lash_closed_L, lash_smile_L | Optional alternate ink for the generated lid meshes. The R side works independently. Follow the same stroke and registration as lash_L. Omit open-eye glints. A smiling lid uses closed ink when available, otherwise open ink. Keep these variants out of the neutral painting. |
| hair_back, hair_front, hair_side_L, hair_side_R, nose, body | Paint enough overlap under the hair, face and clothing for small turns. |
| leg_L, leg_R, shoe_L, shoe_R | For a standing character add both legs under body. Shoes are optional as a pair. The Stance slider shifts weight while the feet stay planted. |

Use only part PNGs in the input folder. Skip reference, composite and background files. Folder and browser imports allow up to 500 painted layers, 4096 px per side, 1,280 million total source pixels and one atlas up to 4096 × 4096. Resize everything together if necessary. See [Iki's layer rules](https://github.com/zeikar/iki#auto-rig-layers-you-already-have) for additional roles.

### Moving accessories

New builds stop before saving if the final model exceeds 500 parts. Existing larger Iki models can still be opened. The single texture atlas and source pixel limits also apply. If the first packing fails, Kanadeus tries grouping similarly tall pieces before asking you to resize anything. For example, 300 registered layers at 1200 × 1440 fit the source pixel limit, but their painted rectangles must still pack into one 4096 × 4096 atlas.

Keep the supporting surface complete. Put each addition on its own registered canvas. Use an anchor named face, body, hair_back, hair_front, hair_side_L or hair_side_R. Give each layer a unique label after the double underscore, up to 32 ASCII letters, digits, hyphens or underscores starting with a letter or digit. Labels sort within each group, so use 10, 20 and 30 prefixes when order matters.

| Example | What it does |
| --- | --- |
| `under_body__10Sleeve.png` | Follows the body behind it. |
| `piece_face__20Freckles.png` | Moves with the face without an extra slider. |
| `detail_hair_front__30Clip.png` | Adds a pinned bend slider under Accessory movement. |
| `swing_body__40Scarf.png` | Adds the slider and a spring driven by body turn. Other anchors use head turn. |

Try moving a detail individually and with its support. Face details follow the local face triangles. Earrings beyond the contour follow its nearest edge, so check attachments at both turn extremes. Export scene(t) for client acting as described in FINISH.md. The standard exercise remains available in the review folder’s playback.html. Spring channels are solved from the rig even when scrubbing. Inspect live idle motion and the separate spring test when judging physics.

### When several layers should move together

A braid's weave and its base need the same bend. A gold edge can peel away from a moving cape if each gets its own spring. In a drawing module you can export a `follow` map. It uses finished layer IDs without the PNG extension. Give the moving object a `swing` or `detail` layer, then use `piece` or `under` layers on the same support for the attached paint.

```js
export const follow = {
  piece_body__21GoldBorder: 'swing_body__20Cape',
  piece_body__22Embroidery: 'swing_body__20Cape'
}
```

The added paint shares the driver's bend and keeps its own texture. No extra slider or spring is created. The builder projects the bend at each piece's original position. Keep the trim within its driver's extent. Check the root and both ends during a fast reversal. Links apply before optional calibration and are saved in the model. Plain PNGs do not carry this metadata.

### Refine linework while preserving motion

The atlas maps the full width and height of each crop to its mesh with transparent space around the tile. At native size this keeps the sample points on pixel centers. Check the actual render before revising delicate lines. A one-pixel thread can still soften in motion.

For a split lock or fabric panel, draw the overlap first. These optional exports in a drawing module let the rigger tune the attachment and an everyday nod. Choose values from the character's own drawing.

```js
export const joins = [
  {layer:'piece_face__01Return', driver:'hair_side_L', fromY:320, toY:520}
]
export const pitch = {angle:10, down:0.54, up:0.46}
```

The two pieces share a deformer. In registered canvas pixels the continuation keeps its own warp at `fromY` and smoothly picks up the driver's displacement by `toY`. Reverse the numbers for a join toward the top. The optional pitch curve gives the two intermediate poses a fraction of each existing 30° extreme, including side views. Use `calibrate` for individual planes after fitting. Check the ears, jaw and collar on 03-nod. Start with the standard fit if it already reads well.

For a redraw with a performance worth keeping, refine a copy in a fresh directory. Pass registered PNGs for just the changed layers, a full registered folder, or a Kanadeus `.layers.json` stack. Use the approved take's matching inspection.json when available. For a sampling control on an older rig, substitute `--align` for the layer folder.

```sh
bun run refine take-01/character.iki revised-layers take-02
bun run review take-02 check-02 --painting revised-neutral.png --previous check-01
```

The tool repacks the textures, keeps unedited parts and verifies the fitted geometry, controls, physics and motion. It carries a neighboring finish.json into the new take. It reports any cropped fringe below 8/255 opacity. Rebind if solid strokes extend beyond the fit. Original-pixel jobs can use the sampling control and the verified cutout workflow.

Use a flattened **neutral** painting at the model's original registration, including the intended resting mouth, visible eye shapes and blush opacity. Sheet 00-ink compares it with the export on two backgrounds. In report.json, `ink.native` identifies a native-size render. `ink.meanAbsRGB` measures whole-frame color differences on a 0–255 scale. Match framing, pose, painting and resolution to isolate sampling. Clipping and expression differences also affect the number. Judge the artwork by eye. With a previous review, `ink.sameRig` compares model data outside the display name, texture sources, assignments and UVs. If an older report cannot distinguish a name change from a performance change, the result is null. Run review again on the older model. Check external links and playback timing separately.

**Sharing** · The standalone player contains the model, artwork and playback code. Anyone with a copy can inspect them. Use only artwork you intend to distribute. Keep working directories, original references, drawing modules and private notes outside shared folders.

## Build locally

Tested with Bun 1.4.2. From the kit folder, install once.

```sh
bun install --frozen-lockfile --ignore-scripts
```

Choose one of these commands per take.

```sh
bun run rig layers take-01
bun run rig --draw drawing.mjs take-02
```

To use your own file in the last command, write a local module that exports `paint(createCanvas, Path2D, order)` and returns an object keyed by PNG filename, with one canvas per value. For large sets you can return a zero-argument function per file that draws its canvas on demand. The optional third argument contains your commission settings. Only run trusted modules since they execute as local JavaScript. Omit the output folder to pick the next unused take number.



Each build writes index.html, an .iki model with an embedded PNG, atlas.png and inspection.json. Drawing runs also export the registered layers. Existing takes are protected. To rebuild **only** a take's HTML player after editing the viewer, use `bun run build take-01`.

## Sharing your work

Kanadeus claims no rights to your artwork, rig data or animation. Check the permissions for your reference and any assets you include. If you share the tools, keep the software notices in `LICENSE`, `NOTICE` and `IKI-LICENSE.txt` with them. The exported HTML players carry the notices in their source.

