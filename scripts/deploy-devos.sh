#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")/.."
target=${1:-local}
channel=${2:-develop}
[[ "$target" =~ ^[a-zA-Z0-9._@-]+$ ]] || { echo 'Invalid SSH target' >&2; exit 1; }
[[ "$channel" == develop ]] || { echo 'Only Develop deployment is supported; infrastructure is managed separately.' >&2; exit 1; }
# Direct and npm releases always build from the same committed revision.
source_commit=$(node scripts/release-guard.mjs)
npm run check
mkdir -p artifacts
npm pack --ignore-scripts --pack-destination artifacts --silent
npm run verify:package
node scripts/release-guard.mjs "$source_commit" >/dev/null
version=$(node -p 'JSON.parse(require("fs").readFileSync("package.json")).version')
[[ "$version" =~ ^[0-9A-Za-z.+-]+$ ]] || { echo 'Invalid package version' >&2; exit 1; }
package="artifacts/sloyui-${version}.tgz"
test -f site/index.html && test -f "$package"
node scripts/verify-site-module-graph.mjs site
mkdir -p site/downloads artifacts/deployment
cp "$package" site/downloads/
digest=$(shasum -a 256 site/index.html | cut -c1-12)
release="$(date -u +%Y%m%dT%H%M%SZ)-${digest}"
archive="artifacts/deployment/${release}.tar.gz"
# Include only tracked server files. The web build and package above are fresh.
git ls-files -z -- server scripts/verify-site-module-graph.mjs scripts/verify-release-version.mjs source/component-registry.json source/catalog-settings.json source/component-history.json |
  COPYFILE_DISABLE=1 tar -czf "$archive" site --null -T -
node scripts/release-guard.mjs "$source_commit" >/dev/null
ssh_options=(-o StrictHostKeyChecking=yes -o BatchMode=yes)
runner=$(mktemp)
upload=
as_publisher(){
 if [ "$target" = local ]; then
  if [ "$(id -un)" = sloyui ]; then "$@"; else sudo -n -u sloyui "$@"; fi
 else
  ssh "${ssh_options[@]}" "$target" sudo -n -u sloyui "$@"
 fi
}
cleanup(){
 rm -f "$runner"
 if [[ "$upload" =~ ^/tmp/sloyui-[a-zA-Z0-9]{12}$ ]]; then
  as_publisher /usr/bin/rm -f -- "$upload" || echo "Could not remove upload: $upload" >&2
 fi
}
trap cleanup EXIT
cat > "$runner" <<'REMOTE'
set -Eeuo pipefail
release=$1
version=$2
archive=$3
source_commit=$4
[[ "$source_commit" =~ ^[0-9a-f]{40}$|^[0-9a-f]{64}$ ]] || { echo 'Invalid source revision' >&2; exit 1; }
[[ "$release" =~ ^[0-9]{8}T[0-9]{6}Z-[0-9a-f]{12}$ ]] || { echo 'Invalid release identifier' >&2; exit 1; }
base=/srv/sloyui
node=/usr/local/bin/node
export PATH="$(dirname "$node"):$PATH"
[ "$(id -un)" = sloyui ] || { echo 'Run the release worker as sloyui' >&2; exit 1; }
[ "$("$node" -p 'process.versions.node.split(".")[0]')" = 24 ] || { echo 'Node 24 is required' >&2; exit 1; }
service=sloyui-develop
pointer=develop
data="$base/data/develop-source"
[ "$(systemctl show -p User --value "$service")" = sloyui ] || { echo 'Existing Develop service must run as sloyui' >&2; exit 1; }
for directory in "$base" "$base/releases" "$base/backups" "$data"; do test -d "$directory" && test -w "$directory"; done
for name in current develop; do test -L "$base/$name" && test -d "$base/$name/server"; done
test -r "$base/private/oidc-client.json" && test -r "$base/private/sloyui-develop.env"
cd "$base"
exec 9>"$base/.release.lock"
flock -w 60 9
mkdir "$base/releases/$release"
tar -xzf "$archive" -C "$base/releases/$release"
# Gate under the shared publication lock before any active data/service changes.
"$node" "$base/releases/$release/scripts/verify-release-version.mjs" "$version" "$base/develop/release.json"
"$node" "$base/releases/$release/scripts/verify-site-module-graph.mjs" "$base/releases/$release/site"
"$node" -e 'require("fs").writeFileSync(process.argv[1],JSON.stringify({version:process.argv[2],release:process.argv[3],sourceCommit:process.argv[4]})+"\n")' "$base/releases/$release/release.json" "$version" "$release" "$source_commit"
find "$base/releases/$release/site" -type d -exec chmod 755 {} +
find "$base/releases/$release/site" -type f -exec chmod 644 {} +
cp "$base/releases/$release/site/documents.json" "$base/releases/$release/source/documents-seed.json"
unzip -t "$base/releases/$release/site/figma-tokens/"*.zip >/dev/null
tar -tzf "$base/releases/$release/site/downloads/"*.tgz >/dev/null
(cd "$base/releases/$release/server" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
previous=$(readlink "$base/$pointer")
printf '%s\n' "$previous" > "$base/backups/$release.$pointer.previous"
api_was_active=false; data_ready=false; switched=false; api_touched=false
if systemctl is-active --quiet "$service"; then api_was_active=true; fi
rollback(){
 local failure=$1
 trap - ERR; set +e
 if "$api_touched"; then sudo -n systemctl stop "$service"; fi
 if "$switched"; then ln -sfn "$previous" "$base/$pointer.next" && mv -Tf "$base/$pointer.next" "$base/$pointer"; fi
 if "$data_ready"; then mv "$data" "$base/backups/$release.failed-source"; cp -a "$base/backups/$release.source" "$data"; fi
 if "$api_touched" && "$api_was_active"; then sudo -n systemctl restart "$service"; fi
 exit "$failure"
}
trap 'rollback "$?"' ERR
sudo -n systemctl stop "$service"; api_touched=true
cp -a "$data" "$base/backups/$release.source"; data_ready=true
"$node" "$base/releases/$release/server/sync-catalog.mjs" "$base/releases/$release/source" "$data"
ln -s "$base/releases/$release" "$base/$pointer.next"; mv -Tf "$base/$pointer.next" "$base/$pointer"; switched=true
sudo -n systemctl restart "$service"
for attempt in $(seq 1 15); do if curl -fsS http://127.0.0.1:4319/api/catalog/health >/dev/null 2>&1; then break; fi; sleep 1; done
curl -fsS http://127.0.0.1:4319/api/catalog/health
trap - ERR
sha256sum "$base/$pointer/site/index.html"
printf 'Channel: develop\nRelease: %s\nPrevious: %s\n' "$release" "$previous"
REMOTE
upload=$(as_publisher /usr/bin/mktemp /tmp/sloyui-XXXXXXXXXXXX)
[[ "$upload" =~ ^/tmp/sloyui-[a-zA-Z0-9]{12}$ ]] || { echo 'Invalid upload path' >&2; exit 1; }
if [ "$target" = local ]; then
 as_publisher /usr/bin/tee "$upload" < "$archive" >/dev/null
else
 ssh "${ssh_options[@]}" "$target" "sudo -n -u sloyui /usr/bin/tee $upload >/dev/null" < "$archive"
fi
as_publisher /bin/bash -s -- "$release" "$version" "$upload" "$source_commit" < "$runner"
printf 'Saved upload archive: %s\n' "$archive"
