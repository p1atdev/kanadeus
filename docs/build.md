# Building Kanadeus

This repository contains the browser studio, the local library server, the Kanadeus CLI tools, and the two rendered media files for Kanade’s offline lesson.

## Prerequisites

- **[Bun](https://bun.com/) 1.5.0**
- **Desktop Chrome or Edge** (required for integration tests and the `review` / `watch` CLI commands)

No external account, character rig, or AI service is required to build or run tests.

## Quick start

Run these commands from the repository root:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run check
bun run build
bun run test
```

- `bun run build` compiles the host executable and packages the Windows x64 ZIP (plus its SHA-256 checksum) into `dist/`. Cross-compiling installs the target’s locked native dependencies in a temporary directory and may require network access.
- For the **Offline ZIP** workflow, open `dist/windows/Studio.html`.
- For the **PC library** workflow, run `bun run start`.
- To run integration tests against Edge, run `bun run test dist/windows msedge`.

### Available scripts

| Command | Purpose |
| --- | --- |
| `bun run check` | Run `typecheck`, `lint`, and `format:check` together |
| `bun run typecheck` | Run `tsc --noEmit` |
| `bun run lint` | Run Oxlint with warnings treated as errors |
| `bun run format` / `bun run format:check` | Format files or verify formatting with Oxfmt |
| `bun run compile` | Build the standalone executable for the current OS and CPU (`dist/kanadeus` or `dist/kanadeus.exe`) |
| `bun run build` | Build executables and package the Windows release ZIP in `dist/` |
| `bun run build:macos` | Build and package a macOS release ZIP in `dist/` (host arch on macOS, or `arm64` elsewhere; add `--target=bun-darwin-x64` for Intel) |
| `bun run build:all` | Build and package Windows x64, macOS arm64, and macOS x64 release ZIPs in `dist/` |
| `bun run start` | Launch the compiled local studio and open it in your browser |
| `bun run test` | Run browser & storage integration tests (`[dir] [msedge]`) |
| `bun run test:compiled` | Test the standalone executable in isolation without Bun on `PATH` (add `--review` to test Chrome/Edge too) |

### TypeScript and code style

- Use `.ts` for source files and `.js` extensions for relative imports.
- Generated distributions (`dist/`) and local work folders (`library/`, `checks/`, `orders/`, `commissions/`) are excluded from checks and formatting.
- The [kit manifest](../kit/files.json) explicitly lists the guides and editable drawing helpers bundled into work folders.

## Standalone executable

```sh
bun run compile
bun run test:compiled
```

`bun run compile` prepares the studio assets and runs `bun build --compile` for the current OS and CPU. The single executable embeds `Studio.html`, Kanade’s lesson, work folder templates, native canvas bindings, Playwright browser automation, and prebuilt HTML players.

- **Ahead-of-time build (Bun 1.5.0):** `bun run compile --aot`
- **Cross-compile for another OS/CPU:** `bun run compile --target=bun-windows-x64`, `bun run compile --target=bun-darwin-arm64`, or `bun run compile --target=bun-darwin-x64` (Bun downloads the target runtime on first build; add `--package` to create the matching release ZIP)
- **Run the studio:** `./dist/kanadeus` (macOS/Linux) or `.\dist\kanadeus.exe` (Windows). Pass `--open` to open the browser automatically. Keep the terminal open and press `Ctrl+C` to stop.
- **Inspect CLI commands:** `./dist/kanadeus --help`

### Environment variables

The compiled executable reads variables from the process environment and ignores local `.env` and `bunfig.toml` files.

| Variable | Default | Description |
| --- | --- | --- |
| `KANADEUS_PORT` | `4317` | Loopback port for the local library server |
| `KANADEUS_HOME` | `library/` beside the executable | Persistent directory for saved PC library projects (move the executable to a writable folder or set this variable) |
| `KANADEUS_BROWSER` | Auto-detected Chrome/Edge | Explicit Chromium executable path for `review` and `watch` |

## CLI tools

Run tool commands from inside a commission work folder (use the full executable path if `kanadeus` is not on `PATH`; the PC library includes it automatically in copied requests, while ZIP assignments require providing it separately):

```sh
kanadeus brief --emit
kanadeus rig --draw drawing.ts take-01
kanadeus build take-01
kanadeus review take-01 check-01
```

- `kanadeus rig` already writes the offline player; use `kanadeus build <take>` only to regenerate it.
- Guided offline assignments use `kanadeus handoff reply.json next.json` to advance checkpoints.
- PC library assignments use the ticket-specific `begin`, `status`, `pause`, and `finish` commands printed in the copied request.
- **Security:** Only run trusted drawing and motion modules. The `--aot` build enables `--aot-allow-code-from-disk` so `rig` and `pass` can import local modules; the studio never executes them automatically.

## Architecture & where to make changes

### Browser studio (`src/`)

| Path | Responsibility |
| --- | --- |
| [src/studio.ts](../src/studio.ts) | Owns the current commission, selection, and review actions |
| [src/intake.ts](../src/intake.ts), [src/brief.ts](../src/brief.ts) | Turn form choices into a shareable assignment |
| [src/stage.ts](../src/stage.ts), [src/inspect.ts](../src/inspect.ts) | Play a take, place review pins, and compare painting details |
| [src/rig-preview.ts](../src/rig-preview.ts) | Play idle motion and preview gestures, expressions, and poses without editing a take |
| [src/progress.ts](../src/progress.ts) | Display the reported phase or guided role and PC library elapsed agent time |
| [src/review.ts](../src/review.ts) | Display the current step, next action, and history for the active workspace |
| [src/previews.ts](../src/previews.ts) | Display agent previews on the stage without creating takes or moving review pins |
| [src/project.ts](../src/project.ts) | Validate projects, read artwork, and restore the offline working copy |
| [src/library.ts](../src/library.ts) | Save a PC project, track one active request, and collect deliveries |

### Local server, kit & build pipeline

| Path | Responsibility |
| --- | --- |
| [local/](../local/) | Loopback server, saved PC library, and assignment handoff |
| [local/worker/](../local/worker/) | Ticket commands (`begin`, `status`, `pause`, `finish`) for PC library orders |
| [local/standalone.ts](../local/standalone.ts) | Entry point embedding the generated studio and tools; register new CLI commands and help text here |
| [kit/](../kit/) | Drawing, rigging, physics, animation, and review tools compiled into the executable |
| [kit/src/studio.ts](../kit/src/studio.ts) | Shared turn-tracking and reply-validation rules used by both workspaces |
| [kit/skills/kanadeus/SKILL.md](../kit/skills/kanadeus/SKILL.md) | Agent instructions bundled automatically into every commission folder |
| [kit/files.json](../kit/files.json) | Explicit manifest of files copied into each commission folder |
| [docs/commission.svg](commission.svg) | Workflow diagram embedded into both the README and the offline setup guide |
| [scripts/build.ts](../scripts/build.ts) | Builds `Studio.html`, work folder templates, and browser players |
| [scripts/compile.ts](../scripts/compile.ts) | Compiles the standalone executable and packages Windows and macOS release ZIPs |
| [tests/beta.ts](../tests/beta.ts) | End-to-end tests for both workspaces using synthetic inputs in a temporary library |

### Build invariants

- The build strips the `.in` suffix from agent instruction templates (`AGENTS.md.in`, `CLAUDE.md.in`) when assembling work folders.
- Keep the opening setup section of [kit/README.md](../kit/README.md) byte-identical to [kit/START.md](../kit/START.md); the PC library build replaces that prefix with [kit/LOCAL.md](../kit/LOCAL.md).
- Keep demonstration art, client data, and credentials outside `kit/`.
- Rebuild (`bun run build`) before running browser tests (`bun run test`).

## How commissions flow

In both workspaces, the browser owns the active review state:

- Every take gets a unique ID so two revisions with identical pixels can hold distinct review notes. Each note references a take ID, timestamp, and crop.
- Opening a portable `.kanadeus` file verifies its checksum first; all project sources pass through `validateProject`.
- **Offline ZIP:** The browser stores one working copy in IndexedDB. The client downloads an assignment and imports deliverables manually, while the artist keeps editable source files in the work folder.
- **PC library:** The browser sends the brief to the local server, which writes a ticket and prepares a work folder. The client hands the ticket to their agent; the worker may attach PNG or embedded `.iki` previews via `status` while the browser polls for updates. Previews remain in the library, and the studio never launches a paid agent on its own.
- **Approval & persistence:** Every delivery opens for review (including after artist self-review). Accepting saves the chosen rig ID; reopening clears that decision while keeping takes and notes. Portable files preserve the approval state.
- **Concurrency safety:** The local library checks the project version before overwriting saved state, records a delivery and retires its ticket atomically, and preserves the previous review if a save fails. When modifying this flow, run `bun run test` (which covers preview isolation, withdrawal, approval, interrupted deliveries in [tests/beta.ts](../tests/beta.ts), and stale-edit checks in [tests/storage.ts](../tests/storage.ts)).

## Release checklist

Keep `THIRD-PARTY.txt`, [LICENSE](../LICENSE), [NOTICE](../NOTICE), [IKI-LICENSE.txt](../IKI-LICENSE.txt), and [ARTWORK.md](../ARTWORK.md) in every release ZIP. Commission folders include the software notices automatically, standalone HTML players embed them in source, and Kanade’s lesson remains embedded in the studio.

1. Run `bun run build` (Windows), `bun run build:macos` (macOS), or `bun run build:all` on a fresh checkout and verify reproducibility against a second build using the same lockfile.
2. Extract the ZIP into an empty, writable folder whose path contains spaces, then run:
   ```sh
   bun run test "path to extracted folder"
   bun run test "path to extracted folder" msedge
   ```
3. Launch **Start Kanadeus.cmd** (Windows) or **Start Kanadeus.command** (macOS) and verify that Kanade’s lesson plays, a request copies cleanly, and an earlier review reopens with its original notes and takes. Stop the server with `Ctrl+C`.
4. Upload only the release ZIPs and their matching `.sha256` files to the GitHub release (never the working directory, which may contain test libraries or personal projects).

To verify a downloaded ZIP, compare the output against the release’s `.sha256` file (back up existing work folders before upgrading):

```powershell
# Windows (PowerShell)
Get-FileHash -Algorithm SHA256 .\Kanadeus-v0.1-beta-Windows.zip
```

```sh
# macOS
shasum -a 256 Kanadeus-v0.1-beta-macOS-arm64.zip
```
