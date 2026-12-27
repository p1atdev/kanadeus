# Contributing to Kanadeus

If a blink looks off or a step in Kanade’s lesson leaves you guessing, that’s useful feedback—you can help without writing any code.

## Report a problem

[Open an issue](https://github.com/Linaqruf/kanadeus/issues) and include:

- **Environment:** OS, browser, beta version, and workspace (Offline ZIP or PC library)
- **Reproduction:** The smallest set of steps to trigger the issue
- **Expected vs. actual:** What you expected to happen and what happened instead
- **For motion issues:** Timestamp, viewing size, and whether physics was enabled (for example: *“The ribbon jumps at 1.4 seconds when scrubbing backward in side-by-side view”*)

Use Kanade’s lesson or a simple illustration you have permission to share.

> [!CAUTION]
> Public issues and pull requests are visible to everyone. Keep private artwork, client notes, work folders, `.kanadeus` files, account details, and local paths out of them. For security issues, use [private reporting](https://github.com/Linaqruf/kanadeus/security) if available, or [contact Linaqruf](https://x.com/linaqruf_) privately.

## Make a change

1. Fork the repository and create a branch for a single change. For larger features, open a short issue describing the artist’s problem first so we can align on the approach.
2. Follow the [build guide](docs/build.md). You’ll need Bun 1.5.0 and desktop Chrome or Edge; tests use synthetic inputs and require no paid agent account.
3. Edit the source files. Keep build output, dependencies, generated characters, and test recordings out of your pull request.
4. Describe the change and how you verified it. Use identical framing before and after for visual changes, and add a focused regression test for bug fixes when practical.

### Verify before opening a PR

Run these commands from the repository root for code changes:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run format   # apply Oxfmt formatting
bun run check    # typecheck, lint, and format check
bun run build
bun run test
```

- **Test with Edge:** `bun run test dist/windows msedge`
- **Standalone executable changes:** also run `bun run compile` and `bun run test:compiled`
- **Documentation-only edits:** verifying instructions and links is usually enough

If any check could not be run in your environment, note which one in the PR description.

## Licensing & permissions

Only submit work you have permission to share and license. Under Section 5 of the [Apache License 2.0](LICENSE), contributions intentionally submitted for inclusion are licensed under Apache 2.0 unless explicitly stated otherwise. Keep third-party credits and license notices intact.

Kanade’s [character and media terms](ARTWORK.md) are separate. If you’d like to contribute artwork for the studio, please discuss credit and permissions with us before sending files.
