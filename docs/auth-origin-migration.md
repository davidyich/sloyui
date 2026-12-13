# OIDC origin migration, 2026-12-13

The existing confidential client moves to issuer `https://auth.sloy.me/api/auth`. Preserve the registered `sloyui-admin` credentials, owner subject, role and callback `https://sloyui.com/api/admin/auth/callback`. The provider intentionally preserves the namespaced role claim `https://auth.devos.run/roles`; it is a stable claim identifier, not a discovery URL. Do not replace that claim identifier with the new host.

The cutover to Vox Machina completed on 13 December 2026. Both release pointers and the separate SQLite stores were retained. Only the issuer changed in the private client configuration. Existing sessions were preserved and stale ID token hints removed. Caddy, both APIs and the publication watcher are active on Vox. The former APIs and watcher on Big Rose are stopped with autostart disabled.

Both HTTPS catalogue health endpoints returned 200. Production and Develop login initiation use the primary issuer with state, nonce, S256 and the same callback. Live owner login, logout and a real publication remain outside these checks. No catalogue release was rebuilt or promoted during the move.

## Verified runtime

The active release targets match the source inventory on Big Rose.

| Channel | Pointer target | Version | Service |
| --- | --- | --- | --- |
| Production | `/srv/sloyui/releases/20261009T165909Z-46cf94d738d1` | 0.11.3 | `sloyui-admin.service` |
| Develop | `/srv/sloyui/releases/20261126T092351Z-42b61304cea0` | 0.20.4 | `sloyui-develop.service` |

Both `server/oidc.mjs` files match GitHub main `2485402` and have SHA256 `ce01262ff262c49c6c75e0f39b32cb7daf56eac7b5169d974e0e31e710800401`. Both private environments specify `SLOY_ORIGIN=https://sloyui.com`, `OIDC_CLIENT_FILE=/srv/sloyui/private/oidc-client.json` and `SESSION_DATA=/srv/sloyui/private`. Production listens on 4318; Develop listens on 4319. Caddy routes Develop auth paths to production port 4318 so both use the same callback and challenge state.

Each server derives discovery from `new URL(client.issuer).origin + '/.well-known/openid-configuration'`. It rejects an issuer mismatch and endpoints on another origin, then verifies signed ID tokens, audience, state, nonce, PKCE, owner subject and the configured role. The issuer is not hardcoded in server code or frontend assets. The inspected Caddy client routes have no CSP auth-origin allowlist.

The GitHub checkout version is 0.19.11 and differs from the published Develop version. Do not deploy that checkout to switch authentication: preserve both exact runtime release directories, static builds, stores, private configuration, manager files and service definitions. Only configuration needs to change.

## Apply on the destination

After the operator's private backup and after the new provider serves valid TLS and metadata, change only `issuer` in `/srv/sloyui/private/oidc-client.json` to `https://auth.sloy.me/api/auth`. Preserve every other field, particularly the secret and old namespaced `role_claim`. Preserve ownership and 0600 permissions. Do not print the JSON or place its backup under a public root.

A minimal private-file edit, intended for the operator on the destination host:

```sh
python3 - <<'PY'
import json, os, pathlib, stat, tempfile
p = pathlib.Path('/srv/sloyui/private/oidc-client.json')
s = p.stat()
d = json.loads(p.read_text())
assert d['issuer'] in ('https://auth.devos.run/api/auth', 'https://auth.sloy.me/api/auth')
assert d['redirect_uri'] == 'https://sloyui.com/api/admin/auth/callback'
assert d['role_claim'] == 'https://auth.devos.run/roles'
assert d['role'] == 'sloyui:admin'
d['issuer'] = 'https://auth.sloy.me/api/auth'
fd, name = tempfile.mkstemp(prefix='.oidc-client.', dir=p.parent)
try:
    os.fchmod(fd, stat.S_IMODE(s.st_mode))
    if (s.st_uid, s.st_gid) != (os.geteuid(), os.getegid()):
        os.fchown(fd, s.st_uid, s.st_gid)
    with os.fdopen(fd, 'w') as f:
        f.write(json.dumps(d, indent=2) + '\n')
        f.flush()
        os.fsync(f.fileno())
    os.replace(name, p)
finally:
    if os.path.exists(name): os.unlink(name)
PY
sudo systemctl restart sloyui-admin.service sloyui-develop.service
```

The operator must restart both APIs because metadata and configuration are loaded once at startup. No frontend rebuild, source replacement, package version bump, database migration or credentials rotation is required. Future deployments keep the same private client file.

Existing local sessions remain valid because they are checked against the preserved owner subject. Their saved ID token still carries the old issuer and can be rejected as an `id_token_hint` by the new logout endpoint. At cutover, the operator can either clear sessions with a private backup, requiring a new login, or remove only old `idToken` fields from session records while preserving the local sessions. Without an ID-token hint, existing server code performs a local logout and returns to the site. The latter avoids sending old issuer hints to the new provider; a new login produces a new valid token. Preserve unrelated session records and coordinate this edit while both APIs are stopped.

## Acceptance and rollback

Check new discovery issuer and same-origin authorization/token/JWKS/end-session endpoints. Check `/api/catalog/health` and `/develop/api/catalog/health`, anonymous session/mutation rejection, and both login redirects (including Develop return) point to the new authorization endpoint while retaining the callback and S256. Do not publish state, challenge cookies or full login URLs. Complete real owner login, Develop return and logout separately; local fixtures do not establish production access.

Rollback restores the private client-file backup and restarts both APIs only while the matching old provider is still serving its issuer. Existing release pointers and catalogue stores are unaffected by this config-only change.

## Local verification

On Node 26.8.2, a disposable fixture exercised `createIdentity` from GitHub main and each exact downloaded runtime module with synthetic confidential-client credentials and new-origin discovery metadata. All three passed: new discovery URL, production and Develop login initiation with preserved callback, state/nonce/S256 and secure challenge cookie, plus rejection of old-issuer metadata and a cross-origin token endpoint. The fixture never contacted a provider and did not verify signed callback, owner credentials, logout or production behavior. No runtime source file was changed. `git diff --check` passed.
