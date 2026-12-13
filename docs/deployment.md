# Vox Machina deployment

The migrated catalogue runs on Vox Machina (`45.138.100.46`), reached as `devos` over SSH. The planned Mac SSH alias is `vox-machina`; until it is configured, pass `devos@45.138.100.46` explicitly. `/srv/sloyui` belongs to the dedicated `sloyui` account. Node 24 is `/usr/local/bin/node`. Caddy also serves `devos.run` and `refs.devos.run`; catalogue releases never rewrite its configuration or reload it. Big Rose (`138.124.123.40`) is the previous host, not a deployment target.

## Develop and publication

CI and the deployed catalogue service use Node 24. Keep the workflow runtime aligned with the service: server integration tests import the built-in `node:sqlite` module.

Normal additional development goes to https://sloyui.com/develop/. After reconciling source and passing check, pack:kit and verify:package, run `npm run release:develop` (default target `vox-machina`) or `bash scripts/deploy-devos.sh devos@45.138.100.46`. On Vox itself use `bash scripts/deploy-devos.sh local`. Remote execution connects as the SSH operator and runs the release worker with `sudo -n -u sloyui /bin/bash`; a login shell for `sloyui` is not required. The local mode runs directly when already `sloyui`, or uses the same sudo transition from the operator account. The dedicated account needs only its existing sudo permissions for `systemctl stop/restart sloyui-develop`. Status queries do not use sudo. The worker updates only Develop code/data and its backups, preserving production and private configuration.

The main site uses `/srv/sloyui/current`, `/srv/sloyui/data/source` and port 4318. Develop uses its own pointer, SQLite/mirrors and port 4319. Both share the existing owner identity and session cookie; login always runs on the main callback and safely returns to Develop when requested. Production assets use relative URLs so the exact same verified build can run under /develop/ and / without rebuilding. Caddy strips /develop only for its own API/static routes; downloads and document reads resolve within the selected channel.

Authenticated owners see Publish in Develop site administration (#admin), in the Test version card. The confirmation loads the exact Develop release/version and a revision of both releases and their complete SQLite contents. Guests do not see the action, and the API rejects anonymous or cross-origin requests. Only the confirmed revision can enqueue a publication; duplicate and stale requests return 409.

`sloyui-publish.path` watches the private request directory. Its worker serializes with deployments, stops both APIs, checks the reviewed revision again, backs up production code/data, copies the consistent Develop data snapshot and atomically points production to the exact Develop release. Health failure restores production code and data. Develop remains a separate editable store after publication. The worker writes its result so the dialog can report completion after API restarts. Saved Develop data replaces production data; the confirmation says so explicitly, and changes made to either channel after review invalidate that confirmation.

Infrastructure installation is separate from application delivery. `bootstrap` is rejected before packaging or network activity. The deploy script does not install or rewrite systemd units, environment files, private identity files, publication-manager code, Caddy configuration, DNS or TLS. It requires the already installed services, readable `/srv/sloyui/private/sloyui-develop.env` and `oidc-client.json`, both existing release pointers and writable release/backups/Develop-data directories. SSH uses strict host-key checking; the operator must already trust the host key. It uses standard SSH options on both Mac and Linux.

Releases include site/, server/, source seeds and private release.json metadata. Upload archives remain in ignored artifacts/deployment/; temporary transport files are cleaned up. Deploys validate the JavaScript module graph and downloadable archives, install the pinned server dependencies, stop only the Develop API, back up its persistent data, import seeds while preserving owner edits and switch its pointer atomically. Failed health checks restore the previous Develop pointer and its matching data before restarting the previously active API. Both deploys and publication use `/srv/sloyui/.release.lock`.

While holding that shared lock, a Develop deployment runs the archived `scripts/verify-release-version.mjs` against `/srv/sloyui/develop/release.json` immediately after extraction. The incoming package version must be strictly newer by SemVer precedence; equal/older/invalid versions, malformed metadata and metadata read failures are rejected before private configuration, data, services or the active pointer are changed. Build metadata does not make an otherwise equal version newer. Rejection can leave an unused extracted release, which can be reviewed and removed separately.

### Source availability and current release limits

On 2026-12-13, GitHub main remains `2485402faf7faef0bed83651edf81e6ed0ea860d` (0.19.11), while the preserved Develop artifact is `20261126T092351Z-42b61304cea0` (0.20.4). The remote `migration/2026-12-07/recovered-0.19.13` snapshot is `177d576b6c45a37b8a2e5e1114c9a7658f098c77` (0.19.13). Neither checkout can replace the newer Develop release. The other available remote snapshots preserve legacy edits, deployment headers and the source map; no complete 0.20.4 source was found in the advertised refs. The [preservation source map](https://github.com/davidyich/sloyui/blob/27cd98fdc5a9a4f4cfcafde2bf6dae35fe34e0d1/docs/migrations/2026-12-07-seal.md) records the unresolved build-source provenance. The deployed npm archive retains usable exports/documentation/token sources but omits component TSX, build scripts, catalogue source and source maps.

Preserve both exact deployed artifacts until the 0.20.4 source is recovered or deliberately reconciled. A version bump alone does not establish that reconciliation. This deployment-script maintenance does not publish a catalogue version, resolve that source gap, validate the restored publication worker on Vox or prove operator SSH/sudo access. The publication units and manager files must be verified separately on Vox; the deploy script intentionally leaves them intact.

## Identity and persistent source

The 2026-12-13 origin migration is documented in [auth-origin-migration.md](auth-origin-migration.md). It requires a private client-file change and API restarts; it does not require replacing either published catalogue build.

Sloy UI uses the existing Devos Auth OIDC provider at `https://auth.sloy.me/api/auth`. Devos Auth owns the preserved Refletica password and second factor. Sloy UI does not copy its identity database or encryption key. The registered confidential client `sloyui-admin` requires PKCE and has one callback: `https://sloyui.com/api/admin/auth/callback`.

The existing `/srv/sloyui/private/oidc-client.json` (0600) is provisioned separately on Vox and points to `https://auth.sloy.me/api/auth`. Never print or commit it. The stable role claim remains `https://auth.devos.run/roles`. Changing provider credentials requires coordinated rotation; application deployments do not copy credentials from the previous host or rotate them.

Login verifies the signed ID token, issuer, audience, nonce, state, exact owner subject and `sloyui:admin` role. The browser receives an opaque HttpOnly, Secure, SameSite=Lax cookie. Sessions last eight hours and persist in the private directory. Mutations require an authenticated owner session, the exact site Origin and a current catalogue revision. Logout invalidates the local session and opens the provider's registered end-session flow.

The authoritative production store is `/srv/sloyui/data/source/catalog.sqlite`; `component-registry.json` and `catalog-settings.json` in the same directory are repairable source mirrors. Status changes update registry records by stable `cp-*` ID; groups and memberships are preserved. The announcement editor saves `message`, `actionLabel` and `href`; `[text]` renders a highlighted Tag without brackets, and remaining content is plain text. Links accept a site fragment/path or HTTPS. Legacy version/title/description/tag fields remain for already-open older catalogue clients; `message` is the current content source. A three-way merge with the previous deployment baseline preserves status and editable announcement fields on later releases while applying incoming source changes. To bring production edits back into Git, copy these source files deliberately and review the diff before committing.

Hold the sidebar logo continuously for five seconds to enter. The authenticated footer settings action beside the language switch opens `#admin`; it contains the Announcement Bar switch and sign-out. Announcement visibility is global; dismissing an announcement affects only the visitor's browser. Theme/accent/surface/surface-scheme/borders/radius remain local preview preferences. The surface picker opens a direct Select list. The compact desktop row starts with Theme and reveals Density, Default/Rounded and Borders with More; Scheme, Square, smoothing and focus outline live in additional settings. The independent Standard/Dimmed scheme control remains available in both Light and Dark; it selects full reference contexts, including Shell. Saved `inverted` preferences migrate to `dimmed`; the `inverted` runtime name remains a compatibility alias. The catalogue announcement establishes Overlay while inheriting the other independent axes.

Local Vite serves public catalogue state from source and sends login to production. Set `CATALOG_API_URL` only for an explicitly isolated local API fixture. Production never enables the loopback-only QA identity option.

SQLite persistence is `/srv/sloyui/data/source/catalog.sqlite` with WAL and schema version 1. The server imports status/announcement JSON and versioned release/document seeds, preserves owner edits and writes production document mirrors under `/srv/sloyui/data/source/documents/`. Kit and component histories are public reads; document, history, status and announcement mutations require the same owner session and revision checks. The deploy script stops the API before copying the complete persistent directory, imports new seeds and restores the corresponding data snapshot on failure. See `docs/catalog-maintenance.md` for editing and version rules.

## Verify

```sh
curl -fsS https://sloyui.com/api/catalog/health
curl -fsS https://sloyui.com/api/catalog/session
curl -I https://sloyui.com/
curl -I https://sloyui.com/figma-tokens/sloyui-0.11.3-figma-tokens.zip
curl -I https://sloyui.com/downloads/sloyui-0.11.3.tgz
```

Check normal TLS, public asset hashes, anonymous mutation rejection and the browser's search/download actions. Complete the owner login through the real UI; automated QA credentials never authenticate production. Infrastructure changes, when separately authorized, must preserve `devos.run`, `refs.devos.run` and `sloyui.com`; the provider at `auth.sloy.me` is managed separately. Actual checked scope belongs in `docs/verification.md`.

The isolated `server/tests/oidc-smoke.mjs` checks the full callback and catalogue session against the existing disposable Devos Auth QA account. It accepts only its explicit loopback origin and `qa-owner` subject, does not print credentials, and writes catalogue edits into a temporary directory. Restore the QA service's initial stopped state after testing.

## Roll back

For a Develop release, read `/srv/sloyui/backups/<release>.develop.previous` and restore the matching `<release>.source` data snapshot while holding `.release.lock` with the Develop API stopped. Preserve any owner edits made after the backup before restoring it, repoint `develop` and restart `sloyui-develop`. Normal application rollback does not change production, Caddy, units or TLS. Production promotion and rollback remain separate operator actions through the reviewed publication workflow.

The deployment script saves the Develop pointer and data in `/srv/sloyui/backups/`. It does not back up or restore host configuration, reset Devos Auth or identity sessions, restart unrelated applications or change DNS. Host migration rollback is a separate operation using its protected migration receipts.

First static release: `20261008T130323Z-7b61d480a900` on 2026-10-08.

Local maintenance validation on 2026-12-13: `bash -n scripts/deploy-devos.sh`, 34 passing tests in `tests/deployment-release-version.test.ts` and `tests/publication.test.ts`, TypeScript and `git diff --check`. The fixture isolates host commands and checks lower/equal-version rejection, a Develop-only switch and data/pointer restoration after failed health. It does not exercise live SSH, sudoers, Node 24 on Vox, Caddy/TLS or production deployment.
