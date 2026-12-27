# Keep original pixels

Choose this when the supplied character should keep the exact original drawing at rest. The artist separates the visible artwork and draws continuations that movement will reveal. Use **Redraw** when changing proportions or inventing another framing. An existing chibi illustration can keep its own pixels with the proportions switch off.

## Prepare a registered stack

Set `artwork` to `"cutout"` in commission.json. Place `reference.png` in the kit root. Use 8-bit, non-interlaced RGB or RGBA PNGs. Every part uses the same width, height and origin as the source. Use RGBA for transparent layers and masks. Keep the original reference intact. If the common canvas exceeds the [kit limits](README.md#layer-contract), report it before resizing.

1. Assign each visible character sample to exactly one owner. A hidden strand is still attached to its visible tip. Separate the sleeve from the jacket front, hair from the earring, hand from cuff and leg from boot. Keep ink, shadows and glints with the surface that carries them.
2. Make a **binary alpha mask** per owner. Set alpha to 255 where selected and 0 elsewhere. The checker reads original RGB and alpha directly from the reference, including partially transparent pixels. Alternatively, supply exact visible RGBA layers. Never retouch visible samples or flatten the whole portrait over a rig.
3. Paint missing extensions separately. Continue the scalp behind a fringe, skin behind the eyes and clothing, the back of a collar, wrist inside a cuff and ankle inside a boot. All added samples in the neutral stack must be behind opaque owners. Draw new expression interiors separately. Check that controls hide them at rest.
4. Record the stack back to front in `parts-01/manifest.json`. Use [rig roles](README.md#layer-contract) and preserve the same stack for each take. This minimal example assumes a transparent portrait whose artwork consists of the face, two eyes and mouth.

```json
{
  "width": 1200,
  "height": 1440,
  "layers": [
    {"id":"head","role":"face","mask":"masks/face.png","hidden":"fills/face.png"},
    {"id":"eye_R","mask":"masks/eye_R.png"},
    {"id":"eye_L","mask":"masks/eye_L.png"},
    {"id":"mouth","visible":"visible/mouth.png"}
  ]
}
```

- For an opaque source, include `"background":"paper.png"` at the top level when needed. Put unassigned background pixels there exactly as supplied. The background stays out of the character rig. Never use it to hide missing character parts. A partly transparent character edge must have transparent paper beneath it. An opaque image with baked-in edge colors can retain a fringe on another backdrop. Inspect it on light and dark.
- Use unique IDs and roles. The role defaults to the ID. Use letters, digits, underscores and hyphens for names. PNG paths are relative to the stack folder, with forward slashes.
- Each entry accepts `mask` or `visible`, plus optional `hidden`. A wholly occluded layer may have only `hidden`. An optional `file` supplies a combined PNG that must agree with the split. Blank layers fail.
- For an extra expression surface use `alternate` alone as the PNG path. Supported roles are `mouth_inner`, `mouth_teeth`, `mouth_tongue`, `lip_lower`, `blush_L` and `blush_R`. Follow the mouth grouping in the layer contract. Alternates are excluded from the painting check. Inspect their actual visibility in the export.

## Verify, fit and review

Run from the kit root with unused output folders.

```sh
kanadeus cutout parts-01 proof-01
kanadeus rig --cutout parts-01 take-01
kanadeus review take-01 check-01 --reference reference.png --painting take-01/painting.png
```

The first command writes `painting.png` for the neutral character, `flattened.png` with its background restored and `cutout.json` with pixel counts and hashes. The check covers every visible RGBA sample at native resolution. It ignores RGB under zero alpha. A wrong color, missing pixel, double owner or exposed fill stops the build. The rig command repeats this check, assembles editable layers and writes a player and Iki model. A trusted optional fitting module can follow the output folder, as in `kanadeus rig --cutout parts-01 take-02 fit.ts`. Use it for `follow` and `calibrate` only.

**Review the actual rig separately.** Matching hashes prove the layered reconstruction. They cannot guarantee the artist chose good cuts, the right background or correct neutral visibility in the player. Open the saved model, compare the exported rest against the painting and inspect turns, blinks, mouth openings, weight shifts and spring settling. Look for bright seams, floating ink and duplicates. Repair mask ownership, hidden coverage or the rig where the error starts. Keep previous proofs. Use `--previous check-01` on a new review for a matched comparison.
