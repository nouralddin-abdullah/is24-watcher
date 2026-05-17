# Contributing

Thanks for the interest. Plenty of low-hanging fruit:

## Easy issues

- macOS / Linux installer targets (electron-builder config tweak + GitHub Actions build matrix).
- Real app icon (the current placeholder is a generated solid square; replace `apps/ui/build/icon.{png,ico}`).
- Light theme.
- i18n (the UI is English-only, the source data is German).
- Auto-update via `electron-updater` pointing at GitHub releases.
- Captcha solver integration (2Captcha / CapSolver) so reauth becomes automatic. The `SolverStrategy` interface is already in place — see `apps/service/src/session/solverStrategy.ts`.

## Code style

- TypeScript everywhere, strict mode.
- Components ≤ 200 LOC where possible; split when they grow past that.
- Service code is in ESM; Electron main is bundled to CJS via esbuild.
- No comments explaining what code does — only why, when it's non-obvious.

## Workflow

```bash
git checkout -b feature/short-name
# make changes
npm test
npm -w @is24/ui run typecheck
npm -w @is24/service run typecheck
git commit -m "feat(scope): short imperative subject"
git push origin feature/short-name
```

Then open a PR. Squash-merge is fine.

## Releases

Tag a commit with `v0.x.y`, run `npm -w @is24/ui run dist`, attach the resulting `.exe` to a GitHub release, copy the relevant section of `CHANGELOG.md` into the release notes.
