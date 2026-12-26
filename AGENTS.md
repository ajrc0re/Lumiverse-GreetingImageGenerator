# Working on Lumiverse Greeting Image Generator

- Bump `version` in `spindle.json` only for changes that ship to users: anything that changes `dist/` or `spindle.json`. Use patch for fixes and small changes, and minor for features. Don't bump it for changes to the README, workflows, tests, or this file, because every new version publishes a release for Illarin to import. One bump per pull request is enough.
- Set `package.json` to the same version as `spindle.json`. The Release workflow fails if the two differ, or if a pull request changes `dist/` or `spindle.json` without raising the version.
- Lumiverse finds updates by comparing commits on `main`, not versions. It uses the version to decide whether an open page reloads the extension, so a shipped change without a bump can leave an open page running the old code.
- Before committing, run `bun run typecheck`, `bun test tests`, and `bunx bun@$(cat .bun-version) run build`. The built `dist/` files are committed, and the workflow rebuilds them to check that they match. Other Bun versions can bundle the same source differently, so always build with the version in `.bun-version`.
- Pushing a new `spindle.json` version to `main` publishes a GitHub release (`.github/workflows/release.yml`). Illarin imports the release's source archive, so the committed `dist/` files are what people install. Update the release notes with every version bump, as described below.

## Release notes

`.github/release-notes/` holds one file per release, named after its version: `vX.Y.Z.md`. The workflow publishes the file that matches the version in `spindle.json` as the release's description. If no file matches the version exactly, GitHub generates the notes instead.

With every version bump, in the same pull request:

1. Add a new file for the new version. Never rename, replace, or delete the files of earlier versions, because they are kept as history.
2. Describe only what changed since the last released version. To find it, list the tags with `git ls-remote --tags origin`. If an earlier version has a file but no tag, it was never released, so include its changes in the new file too.
3. Compare the last released tag with the new one in the "Full changelog" link: `https://github.com/ajrc0re/Lumiverse-GreetingImageGenerator/compare/vOLD...vNEW`.

A pull request without a version bump needs no release notes.

Write the notes for people who use the extension, not for developers:

- Start with one or two sentences on what matters most in the release.
- Then use only the sections that apply, in this order: `## New features`, `## Changes and fixes`, `## Upgrading`.
- Describe what people can now do or what they will notice, using the names shown in the app. Leave out code names, refactors, tests, and changes that only affect the repository.
- Under `## Upgrading`, list anything people must do, and any default or behavior that changed.
- If nothing changed for users, say so in one sentence.
- End with the minimum Lumiverse version (`minimum_lumiverse_version` in `spindle.json`), how to install, and the "Full changelog" link.
- Leave out the version as a heading, because the workflow already sets the release title to "Lumiverse Greeting Image Generator vX.Y.Z".
