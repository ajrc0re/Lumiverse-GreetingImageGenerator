# Working on Lumiverse Greeting Image Generator

- Bump `version` in `spindle.json` with every commit (patch for fixes and small changes, minor for features), and set `package.json` to the same version. Lumiverse uses the manifest version to notice updates, and the Release workflow fails if the two differ or if a pull request doesn't raise the version.
- Before committing, run `bun run typecheck`, `bun test tests`, and `bunx bun@$(cat .bun-version) run build`. The built `dist/` files are committed, and the workflow rebuilds them to check that they match. Other Bun versions can bundle the same source differently, so always build with the version in `.bun-version`.
- Pushing a new `spindle.json` version to `main` publishes a GitHub release (`.github/workflows/release.yml`). Illarin imports the release's source archive, so the committed `dist/` files are what people install. Update the release notes with every version bump, as described below.

## Release notes

`.github/release-notes/` holds one file per release, named after its version: `vX.Y.Z.md`. The workflow publishes the file that matches the version in `spindle.json` as the release's description. If no file matches the version exactly, GitHub generates the notes instead.

With every version bump, in the same commit:

1. Check whether the old version was released: look for its tag with `git ls-remote --tags origin`.
   - **Released:** leave its file as it is and add a new file for the new version, with notes for the new changes only.
   - **Not released:** rename its file to the new version, for example `git mv .github/release-notes/v1.2.1.md .github/release-notes/v1.2.2.md`. Keep the contents and add the new changes, so nothing unreleased is lost.
2. Update every version number and link in the new version's file. The "Full changelog" link compares the last released tag with the new one: `https://github.com/ajrc0re/Lumiverse-GreetingImageGenerator/compare/vOLD...vNEW`.

Write the notes for people who use the extension, not for developers:

- Start with one or two sentences on what matters most in the release.
- Then use only the sections that apply, in this order: `## New features`, `## Changes and fixes`, `## Upgrading`.
- Describe what people can now do or what they will notice, using the names shown in the app. Leave out code names, refactors, tests, and changes that only affect the repository.
- Under `## Upgrading`, list anything people must do, and any default or behavior that changed.
- If nothing changed for users, say so in one sentence.
- End with the minimum Lumiverse version (`minimum_lumiverse_version` in `spindle.json`), how to install, and the "Full changelog" link.
- Leave out the version as a heading, because the workflow already sets the release title to "Lumiverse Greeting Image Generator vX.Y.Z".
