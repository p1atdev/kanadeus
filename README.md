<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/welcome.png">
  <img src="docs/welcome.gif" width="1200" alt="Kanadeus. Just as you drew her. Then she blinks. Kanade tips her green beret and winks.">
</picture>

<p align="right">English | <a href="README.ja.md">日本語</a></p>

> **Hi, I’m Kanade!** Welcome to our little studio. ♡  
> Someone’s knocking. See those ears on my beret? They missed their cue.  
> Want to direct my second take?

**[Try it in your browser](https://kanadeus.com/)** · **[Download the Windows beta](https://github.com/Linaqruf/kanadeus/releases/download/v0.1-beta/Kanadeus-v0.1-beta-Windows.zip)** · [Release notes & checksum](https://github.com/Linaqruf/kanadeus/releases) · [Build from source](docs/build.md)

Direct an animated character scene from a single illustration. Your coding agent draws the layers and builds the rig; you pause on any frame and pin notes right where you want a change.

## Try it with Kanade

You can try the built-in lesson offline with two prepared takes—no account, coding agent, or artwork required.

1. Open the [browser demo](https://kanadeus.com/), or extract the Windows ZIP into a writable folder and open **Studio.html** in Chrome or Edge.
2. Choose **Learn with Kanade**, then **Play first take**.
3. After the knocks, pause and pin an ear on her beret. Choose **Keep note**, then **Return with notes** to compare both takes.

![In the lesson, a pin marks Kanade’s beret. The note asks “Can her ears hear it first?”](docs/studio.png)

### Build from source (macOS, Linux, or Windows)

To build a standalone executable from this repository, install [Bun](https://bun.com/) 1.5.0 and run:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run compile
./dist/kanadeus        # Windows: dist\kanadeus.exe
```

Open the loopback URL printed in your terminal. Once compiled, the executable bundles the studio and CLI tools and runs without a separate Bun installation. See the [build guide](docs/build.md#standalone-executable) for storage options and CLI usage.

## Bring your own character

![Give your coding agent a PNG and a brief from Kanadeus. Bring the layers and rig back to Kanadeus for review.](docs/commission.svg)

Kanadeus bundles the studio and all agent tools into one executable. Give your coding agent the path to that executable and open the commission folder in the agent—no separate Bun setup or package install is needed. Use **Chrome** or **Edge** for reviews. (For older releases, follow the setup guide included in that release.)

> [!IMPORTANT]
> **Permissions, privacy & costs**
> - Make sure you have rights to adapt the artwork and share it with your tools, and agree on AI use and credits with the artist or client.
> - Your coding agent or image provider may upload files to external services. Check privacy settings and pricing—the studio’s time target does not cap API charges.
>
> **Beta limits**
> - Exports Iki models (`.iki`) only; Cubism and VTube Studio exports are not supported.
> - Large head turns and new hand poses may require an additional reference.

### 1. Choose a workspace

Pick how you want to exchange files with your coding agent before loading your PNG:

| Workspace | How to start | Best for |
| --- | --- | --- |
| **PC library** (recommended) | Run **Start Kanadeus.cmd** (Windows) or `./dist/kanadeus` (built from source) | Automatic delivery of progress previews, drawings, and rigs into a local library |
| **Offline ZIP** | Open **Studio.html** in Chrome or Edge | Single-file browser workflow where you download briefs and import takes manually |

<details>
<summary><strong>PC library steps</strong> (<code>Start Kanadeus.cmd</code> / <code>./dist/kanadeus</code>)</summary>

1. Start the launcher and keep the terminal window open.
2. Load your PNG, describe the scene, and choose **Prepare brief**.
3. Open the work folder shown in the brief inside your coding agent.
4. In Kanadeus, choose **Copy request** and paste it into the agent chat.

Drawings, previews, and rigs appear in your PC library automatically. If you close the browser tab, re-open the URL or run the launcher again (keep the original terminal open). If port `4317` is in use, set `KANADEUS_PORT` to a free port before starting.

</details>

<details>
<summary><strong>Offline ZIP steps</strong> (<code>Studio.html</code>)</summary>

1. Load your PNG and describe the movement and details to preserve.
2. Choose **Prepare brief**, then **Download kit and brief**, and extract the ZIP.
3. Open the extracted folder (containing `brief.txt`) inside your coding agent.
4. In Kanadeus, choose **Copy agent request** and paste it into the agent chat.
5. When the agent finishes, choose **Import take** and select the `.layers.json` drawing and `.iki` rig (together or separately).

</details>

### 2. Describe one moment

Start with **Artist self-review** (one request covers both drawing and rigging) and **Match illustration** (keeps the original framing). Write a short, concrete direction:

> She hears the last train pull in. Her eyes move first, then she turns. Let the ribbon settle after she stops. Keep her little smile.

| Artwork mode | How it works & what to check |
| --- | --- |
| **Redraw** (default) | Paints new editable layers from scratch. Compare eyes, line weight, and colors against your original. |
| **Keep pixels** (experimental) | Separates visible pixels and fills hidden areas. Check for seams, gaps, or double edges on turns. |

<details>
<summary>Want to approve the drawing before rigging? (Guided 10-stage workflow)</summary>

Under **Review**, choose **Check with me** (and **View 10 stages** for guided Redraw):

- The first reply is a plan. In the ZIP workflow, load the director’s JSON via **Load agent reply**.
- At **step 4**, compare the retouched drawing and choose **Approve drawing** or **Request changes**.
- Try the first rig at **step 5**.
- At **step 9**, approve the motion or return your notes to the relevant specialist.

</details>

### 3. Review, inspect, and revise

- **Watch progress & previews (PC library):** The progress bar shows the current phase and **Agent time** (elapsed vs. target). As the agent shares roughs, close-ups, full paintings, or playable motion, use **Earlier updates** to inspect past notes; click any preview to pause the canvas, then **Follow latest** to resume live updates. Compare full paintings against the reference (close-ups may show only one eye or sleeve). Previews stay in the PC library and are excluded from exports.
- **Stopping an agent:** To halt work or API usage, stop the agent in your chat. **Stop waiting** only withdraws the request from the studio desk.
- **Pin notes & request revisions:** Watch at your intended viewing size. Pause on any frame, pin the area to change, and choose **Keep note**, then **Return with notes**. In the ZIP workflow, extract the new ZIP into your original work folder (beside `START.md`) and use the new brief under `updates/`.
- **Idle motion & rig inspection:** At rest, supported rigs blink, breathe, and follow your cursor across the green stage (if reduced motion is enabled on your device, click **Idle motion** to start). Playing a scene or dragging a slider overrides idle motion. Choose **Inspect rig** to test expressions and poses with sliders; **Back to desk** restores your review without modifying the rig.

### 4. Finish, save, and share

- **Accept or revisit:** When you are happy with the rig, choose **Accept & finish**, then **Export project** or **New commission**. You can revisit your decision later with **Reopen review**.
- **Save & share a review:** Choose **Save project file** to download a portable `.kanadeus` file containing your takes and notes. Review its contents before sharing; the recipient opens it with **Open project**. Back up your editable work folder separately.
- **Load a standalone `.iki`:** Open its existing commission in `Studio.html` (or prepare a brief with the original PNG), then choose **Import take** during review.

## A little note from Linaqruf

I started Kanadeus because I wanted to see a character I loved come to life. I hope you get to feel that too, even if it starts with a single blink.

If this little studio helps you make something, I’d love to see it. A credit, a bug report or a fix you share back with the community means a lot. ♡

## Credit and permissions

- **Your work** · Kanadeus claims no rights to your artwork, rigs, or animations. Paid commissions are welcome, and crediting Kanadeus is optional.
- **Studio code & tools** · [Apache 2.0](LICENSE). Keep the [notices](NOTICE) and mark modified files when sharing code. [Iki](https://github.com/zeikar/iki) is licensed under [MIT](IKI-LICENSE.txt). Exported HTML players embed software notices.
- **Kanade** · Her [artwork terms](ARTWORK.md) welcome credited fan projects, indie goods, and monetized videos. Ask first for corporate campaigns or products featuring her.

[Report a problem](https://github.com/Linaqruf/kanadeus/issues) · [Contribute](CONTRIBUTING.md) · [Drawing and motion checklist](kit/FINISH.md)

*Keep private artwork, project files, local paths, and account details out of public reports.*
