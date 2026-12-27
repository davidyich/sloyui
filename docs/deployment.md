# Develop releases

Use Node 24 and the locked dependencies. The catalogue service and its integration tests use the built-in SQLite module. The component package has no runtime dependencies.

## Prepare a release

1. Update the package version, changelog, kit history and entries for changed components. Follow [catalogue maintenance](catalog-maintenance.md) for editable instructions and owner changes.
2. Regenerate the tokens, manifest and catalogue. Review all generated changes, run `git diff --check` and commit the complete source. Keep local credentials, drafts and build outputs outside the source set.
3. Run `npm run release:develop` from the intended revision on the publishing machine. The command checks the working tree, runs the full checks, packs the freshly built kit and verifies it as an isolated consumer. It checks the module graph and records the Git commit as `sourceCommit` in the release metadata.
4. If a check changes tracked files or HEAD changes, review the diff and repeat from a clean commit. The release worker rejects version regressions under the publication lock.

## Verify delivery

Check the [Develop catalogue](https://sloyui.com/develop/), the downloadable package and the displayed kit version against the checked revision. Check the existing catalogue data and public read access. Exercise changed interactions with synthetic data. Preserve owner edits and report failed checks before retrying.

Only the owner promotes a reviewed Develop build and its data through the confirmation dialog in site administration. The confirmation checks the exact release and data revision. A new Develop build or saved edit invalidates an earlier confirmation.

## Local catalogue

Local Vite uses the source seeds. Set `CATALOG_API_URL` only for an isolated test fixture. Keep administrative credentials and service configuration outside the package. Use the private operations guide for service maintenance.
