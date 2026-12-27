# Building Kanadeus

The repository contains the browser studio, the local library service, the editable Kanadeus tools and the two rendered media files used in the lesson. Use [Bun](https://bun.com/) 1.5.0 for development. The integration tests also need desktop Chrome or Edge.

## From a fresh checkout

```sh
bun install --frozen-lockfile --ignore-scripts
bun run check
bun run build
bun run test
```

Run these commands in the repository root. The build compiles the host executable and packages a Windows x64 release. Cross-compiling installs the target’s locked native dependencies in a temporary directory and may require network access. The lesson media is included for offline playback. No account, character rig or generation service is needed to build or test the studio.

The build writes the Windows ZIP and its SHA-256 checksum to `dist/`. Open `dist/windows/Studio.html` for the ZIP workflow. For the PC library, run `bun run start`. To run the tests in Edge, use `bun run test dist/windows msedge`.

## TypeScript and code style

`bun run check` runs the TypeScript compiler without emitting files, Oxlint with warnings treated as errors, and Oxfmt in check mode. Run each check separately with `bun run typecheck`, `bun run lint` or `bun run format:check`. Use `bun run format` to apply formatting. Generated distributions and local work folders are excluded.

Use `.ts` for source modules and `.js` for relative imports. The [kit manifest](../kit/files.json) lists the guides and editable drawing helpers copied into work folders. The executable includes the CLI, native canvas library, browser automation and prebuilt player scripts.

## Standalone executable

```sh
bun run compile
bun run test:compiled
```

`bun run compile` rebuilds the distribution and runs `bun build --compile` for the current OS and CPU. For an ahead-of-time build with Bun 1.5.0, use `bun run compile --aot`. The executable embeds the studio HTML, lesson and work folder templates. The test copies just the executable into a temporary directory, starts it without Bun on the search path and checks the full path from a synthetic drawing to delivery. Add `--review` to `bun run test:compiled` to exercise Chrome or Edge as well.

To cross-compile for Windows x64, run `bun run compile --target=bun-windows-x64`. Bun downloads the target runtime on the first build. Run the resulting `dist/kanadeus.exe` on Windows to test it.

Run `./dist/kanadeus` on macOS or Linux, or `.\dist\kanadeus.exe` on Windows. Open the printed loopback URL and keep the terminal open. Press Ctrl+C to stop. The studio and CLI share the same executable. Run `kanadeus --help` for the command list.

By default the server uses port 4317 and stores projects in `library/` beside the executable. Move the executable to a writable folder before creating projects, or set `KANADEUS_HOME` to a persistent library directory. Set `KANADEUS_PORT` to change the port. The compiled app reads these variables from the process environment and ignores local `.env` and `bunfig.toml` files.

## Run the tools

Run these commands from a work folder. Substitute the full path to the executable if it is outside PATH. The PC library includes that path in the request. For ZIP assignments, give the agent the path separately.

```sh
kanadeus brief --emit
kanadeus rig --draw drawing.ts take-01
kanadeus build take-01
kanadeus review take-01 check-01
```

Rig creation already writes the player. Use the build command to regenerate it. Review and watch need a local Chrome or Edge installation. Set KANADEUS_BROWSER to an explicit Chromium executable path when needed.

Only run trusted drawing and motion modules. The AOT build enables `--aot-allow-code-from-disk` so rig and pass can import them. The studio never runs these modules automatically.

Guided offline assignments use `kanadeus handoff reply.json next.json` to advance a checkpoint. In the PC library, use the ticket-specific begin, status, pause and finish commands printed in the request.

## Where to make changes

| Path | Responsibility |
| --- | --- |
| [studio.ts](../src/studio.ts) | Owns the current commission, selection and review actions |
| [intake.ts](../src/intake.ts) and [brief.ts](../src/brief.ts) | Turn form choices into an assignment for the client to share |
| [stage.ts](../src/stage.ts) and [inspect.ts](../src/inspect.ts) | Play a take, place a pin and compare painting details |
| [rig-preview.ts](../src/rig-preview.ts) | Play idle motion and let clients try gestures, expressions and poses without editing a take |
| [progress.ts](../src/progress.ts) | Show the reported phase or guided role and the PC library’s elapsed agent time |
| [review.ts](../src/review.ts) | Show the current step, next action and history for the chosen workspace |
| [previews.ts](../src/previews.ts) | Show agent previews on the stage without creating takes or moving review pins |
| [project.ts](../src/project.ts) | Validate projects, read artwork and restore the offline working copy |
| [library.ts](../src/library.ts) | Save a PC project, track one active request and collect the result |
| [studio.ts in the kit](../kit/src/studio.ts) | Decide whose turn it is and validate the reply. Both workspaces use these rules. |
| [local](../local/) | Loopback server, saved library and assignment handoff |
| [kit](../kit/) | Drawing, rigging, physics, animation and review tools compiled into the executable |
| [Kanadeus skill](../kit/skills/kanadeus/SKILL.md) | Instructions the agent reads in the commission folder. Both workspaces include it automatically. |
| [kit/files.json](../kit/files.json) | Explicit list of files shared with each commission |
| [commission.svg](commission.svg) | Shows what the client and agent exchange. The build embeds the README diagram in the offline setup guide. |
| [local/worker](../local/worker/) | Ticket commands for PC orders |
| [scripts/build.ts](../scripts/build.ts) | Prepares the studio HTML, templates and browser players |
| [scripts/compile.ts](../scripts/compile.ts) | Builds the executable and Windows ZIP |
| [local/standalone.ts](../local/standalone.ts) | Embeds the generated studio and tools for the standalone executable |
| [tests/beta.ts](../tests/beta.ts) | Runs both workspaces against synthetic inputs in a temporary test library |

The build removes the `.in` suffix from the two agent instruction templates when preparing a work folder. Keep the opening of [kit/README.md](../kit/README.md) in sync with [kit/START.md](../kit/START.md). The PC library substitutes [its own setup steps](../kit/LOCAL.md) there.

Register new commands and help text in [local/standalone.ts](../local/standalone.ts). Keep demonstration art, client data and credentials outside the kit. Rebuild before running the browser tests.

## Follow a commission

In both workspaces, the browser owns the current review. A take has its own ID so two revisions with identical pixels can have different notes. Each note refers to that ID, a moment and a crop. Opening a portable file checks its checksum first. All three sources of projects then pass through `validateProject`.

**Offline ZIP.** The browser keeps one working copy in IndexedDB. The client downloads an assignment and imports the result. A portable project carries the artwork and review history. The artist keeps editable source files in the work folder.

**PC library.** The browser sends the brief to the local server. The server writes a ticket and prepares a work folder. The client gives the ticket to their agent. The worker can share a PNG or an embedded Iki rig with a status update. The browser checks for updates while the review is open. Previews stay in the library. The studio never starts a paid agent on its own.

**Client approval.** A delivery opens for review, including after artist self-review. Acceptance saves the chosen rig ID with the project. Reopening clears that choice and keeps takes and notes. Portable projects retain the decision. The journey test in [beta.ts](../tests/beta.ts) exercises preview isolation, withdrawal, approval and starting again.

The library checks the project version before replacing the saved state. On delivery it records the new take and retires the ticket in one state update. If a save fails, keep the earlier review available for retry. When changing this flow, run the interrupted delivery test in [beta.ts](../tests/beta.ts) and the stale edit checks in [storage.ts](../tests/storage.ts) with `bun run test`.

## Check a release

Keep the generated `THIRD-PARTY.txt`, [LICENSE](../LICENSE), [NOTICE](../NOTICE), [Iki's license](../IKI-LICENSE.txt) and the [Kanade media terms](../ARTWORK.md) with the Windows download. Both commission workflows copy the software notices into the work folder. Each standalone HTML player carries the software notices in its source. Kanade's lesson stays in the studio.

1. Run the build on a fresh checkout. Compare the archive with a second build using the same lockfile.
2. Extract the ZIP into an empty folder. Use a writable Windows path with spaces. Run `bun run test "path to extracted folder"` and `bun run test "path to extracted folder" msedge`.
3. Try the launcher. Check that Kanade's lesson plays, a request can be copied and an earlier review opens with both its original notes and its takes. Stop the local server with Ctrl+C.
4. Attach only the Windows ZIP and its matching SHA-256 file to the GitHub release. The generated folder can contain test libraries or personal work.

Use PowerShell to check a downloaded ZIP.

```powershell
Get-FileHash -Algorithm SHA256 .\Kanadeus-v0.1-beta-Windows.zip
```

Compare the displayed hash with the value in the release's `.sha256` file. Back up your working folders before replacing an earlier version.
