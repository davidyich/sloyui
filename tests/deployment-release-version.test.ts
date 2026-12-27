import {afterEach,beforeEach,describe,expect,it} from 'vitest';
import {mkdtempSync,mkdirSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync,readlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

const helper=resolve('scripts/verify-release-version.mjs');
let directory:string;
beforeEach(()=>{directory=mkdtempSync(join(tmpdir(),'sloy-release-version-'));});
afterEach(()=>{rmSync(directory,{recursive:true,force:true});});
function check(incoming:string,metadata:unknown={version:'0.19.1',release:'deployed-release'}){
 const file=join(directory,'release.json');
 if(metadata!==undefined)writeFileSync(file,JSON.stringify(metadata));
 return spawnSync(process.execPath,[helper,incoming,file],{encoding:'utf8'});
}

describe('Develop deployment version gate',()=>{
 it.each(['0.18.18','0.19.1','0.19.1+different-build'])('rejects incoming %s over deployed 0.19.1',incoming=>{
  const result=check(incoming);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('strictly newer');
  expect(result.stderr).toContain('deployed 0.19.1');
  expect(result.stderr).toContain('Reconcile this checkout');
  expect(result.stderr).toContain('bump the package version');
  expect(readdirSync(directory)).toEqual(['release.json']);
 });
 it('allows 0.19.2 after 0.19.1 without modifying deployed metadata',()=>{
  const metadata={version:'0.19.1',release:'deployed-release'},result=check('0.19.2',metadata);
  expect(result.status).toBe(0);expect(result.stdout).toContain('0.19.1 -> 0.19.2');
  expect(JSON.parse(readFileSync(join(directory,'release.json'),'utf8'))).toEqual(metadata);
 });
 it('allows the first deployment only when deployed metadata is absent',()=>{
  const file=join(directory,'absent.json'),result=spawnSync(process.execPath,[helper,'0.19.2',file],{encoding:'utf8'});
  expect(result.status).toBe(0);expect(result.stdout).toContain('initial release 0.19.2');
  expect(readdirSync(directory)).toEqual([]);
 });
 it.each(['0.019.2','v0.19.2','0.19','0.19.2-01','0.19.2+bad..build',''])('rejects invalid incoming SemVer %j even without deployed metadata',incoming=>{
  const result=spawnSync(process.execPath,[helper,incoming,join(directory,'absent.json')],{encoding:'utf8'});
  expect(result.status).toBe(1);expect(result.stderr).toContain('Invalid incoming version');
 });
 it.each([null,[],{}, {version:19},{version:'0.019.1'},{version:'0.19.1',release:null}])('fails closed for malformed metadata %j',metadata=>{
  const result=check('0.19.2',metadata);expect(result.status).toBe(1);expect(result.stderr).toContain('deployed');
 });
 it('rejects malformed JSON and non-ENOENT read failures',()=>{
  const file=join(directory,'release.json');writeFileSync(file,'{"version":');
  const malformed=spawnSync(process.execPath,[helper,'0.19.2',file],{encoding:'utf8'});
  expect(malformed.status).toBe(1);expect(malformed.stderr).toContain('malformed JSON');
  const unreadable=spawnSync(process.execPath,[helper,'0.19.2',directory],{encoding:'utf8'});
  expect(unreadable.status).toBe(1);expect(unreadable.stderr).toContain('Cannot read deployed release metadata');
 });
 it.each([
  ['0.19.2-rc.10','0.19.2-rc.9',0],
  ['0.19.2','0.19.2-rc.10',0],
  ['0.19.2-rc.1','0.19.2',1],
  ['0.19.2-beta','0.19.2-1',0],
  ['0.19.2+new','0.19.2+old',1],
  ['9007199254740993.0.0','9007199254740992.0.0',0]
 ])('compares SemVer precedence %s vs %s', (incoming,deployed,status)=>{
  expect(check(String(incoming),{version:deployed}).status).toBe(status);
 });
});

/** Execute the real worker (or its version-gate prefix) with isolated host commands. */
function runRemotePrefix(incoming:string,full=false,failHealth=false){
 const script=readFileSync(resolve('scripts/deploy-devos.sh'),'utf8'),remote=script.split("<<'REMOTE'\n")[1].split('\nREMOTE')[0];
 const end=remote.indexOf('\n"$node" "$base/releases/$release/scripts/verify-site-module-graph.mjs"');
 expect(end).toBeGreaterThan(0);
 const prefix=(full?remote:remote.slice(0,end)).replace(/^base=\/srv\/sloyui$/m,'base="$RELEASE_TEST_BASE"').replace(/^node=.*$/m,'node="$RELEASE_TEST_NODE"');
 const base=join(directory,'server'),deployed=join(base,'releases','existing'),trace=join(directory,'trace');
 mkdirSync(join(deployed,'server'),{recursive:true});mkdirSync(join(base,'backups'));
 mkdirSync(join(base,'data','develop-source'),{recursive:true});mkdirSync(join(base,'private'));
 writeFileSync(join(base,'private','oidc-client.json'),'private-fixture');writeFileSync(join(base,'private','sloyui-develop.env'),'private-fixture');
 writeFileSync(join(base,'data','develop-source','owner-edit'),'preserved-owner-edit');
 const candidate=join(directory,'candidate');
 for(const name of ['scripts','server','site/assets','site/downloads','site/figma-tokens','source'])mkdirSync(join(candidate,name),{recursive:true});
 writeFileSync(join(candidate,'site','index.html'),'<script src="/assets/main.js"></script>');
 writeFileSync(join(candidate,'site','assets','main.js'),'Symbol.for("react.transitional.element")');
 writeFileSync(join(candidate,'site','documents.json'),'{}');
 writeFileSync(join(candidate,'server','sync-catalog.mjs'),`import {writeFileSync} from 'node:fs'; writeFileSync(process.argv[3]+'/owner-edit','candidate-data');`);
 for(const script of ['verify-release-version.mjs','verify-site-module-graph.mjs'])writeFileSync(join(candidate,'scripts',script),readFileSync(resolve('scripts',script)));
 writeFileSync(join(deployed,'release.json'),JSON.stringify({version:'0.20.4',release:'existing'}));
 symlinkSync(deployed,join(base,'current'));symlinkSync(deployed,join(base,'develop'));
 const node=join(directory,'node24');
 writeFileSync(node,`#!/bin/bash
if [ "$1" = -p ]; then echo 24; else exec "$RELEASE_TEST_REAL_NODE" "$@"; fi
`,{mode:0o755});
 const isolated=`id(){ echo sloyui; }
systemctl(){ if [ "$1" = show ]; then echo sloyui; elif [ "$1" != is-active ]; then printf '%s\\n' "$*" >> "$RELEASE_TEST_TRACE"; fi; }
sudo(){ printf 'sudo: %s\\n' "$*" >> "$RELEASE_TEST_TRACE"; shift; "$@"; }
flock(){ test "$PWD" = "$RELEASE_TEST_BASE" || return 1; printf 'locked\\n' >> "$RELEASE_TEST_TRACE"; }
tar(){ if [ "$1" = -xzf ]; then /bin/cp -R "$RELEASE_TEST_CANDIDATE/." "$base/releases/$release/"; printf 'extracted\\n' >> "$RELEASE_TEST_TRACE"; fi; }
unzip(){ :; }
npm(){ :; }
curl(){ [ "$RELEASE_TEST_FAIL_HEALTH" = false ]; }
sleep(){ :; }
mv(){ if [ "$1" = -Tf ]; then "$RELEASE_TEST_REAL_NODE" -e 'require("fs").renameSync(process.argv[1],process.argv[2])' "$2" "$3"; else command mv "$@"; fi; }
`;

 const result=spawnSync('bash',['-s','--','20261213T120000Z-123456abcdef',incoming,'archive-fixture','a'.repeat(40)],{input:isolated+prefix,encoding:'utf8',env:{...process.env,RELEASE_TEST_BASE:base,RELEASE_TEST_NODE:node,RELEASE_TEST_REAL_NODE:process.execPath,RELEASE_TEST_TRACE:trace,RELEASE_TEST_CANDIDATE:candidate,RELEASE_TEST_FAIL_HEALTH:String(failHealth)}});
 return{result,trace:readFileSync(trace,'utf8'),base,deployed};
}

describe('Develop release boundary',()=>{
 it.each(['0.19.11','0.19.13','0.20.4'])('rejects %s under the lock before private/data/service changes',incoming=>{
  const {result,trace,base,deployed}=runRemotePrefix(incoming);
  expect(result.status).toBe(1);expect(result.stderr).toContain('strictly newer');
  expect(trace).toBe('locked\nextracted\n');
  expect(readFileSync(join(base,'private','oidc-client.json'),'utf8')).toBe('private-fixture');
  expect(readFileSync(join(base,'data','develop-source','owner-edit'),'utf8')).toBe('preserved-owner-edit');
  expect(readlinkSync(join(base,'develop'))).toBe(deployed);
  expect(JSON.parse(readFileSync(join(deployed,'release.json'),'utf8')).version).toBe('0.20.4');
 });
 it('allows a reconciled newer release past the gate',()=>{
  const {result,trace}=runRemotePrefix('0.20.5');expect(result.status).toBe(0);
  expect(trace).toBe('locked\nextracted\n');expect(result.stdout).toContain('0.20.4 -> 0.20.5');
 });
 it('switches only Develop and leaves private configuration and production untouched',()=>{
  const {result,base,deployed,trace}=runRemotePrefix('0.20.5',true);
  expect(result.status,result.stderr).toBe(0);
  expect(readlinkSync(join(base,'current'))).toBe(deployed);
  expect(readlinkSync(join(base,'develop'))).toBe(join(base,'releases','20261213T120000Z-123456abcdef'));
  expect(JSON.parse(readFileSync(join(base,'develop','release.json'),'utf8'))).toMatchObject({version:'0.20.5',sourceCommit:'a'.repeat(40)});
  expect(readFileSync(join(base,'data','develop-source','owner-edit'),'utf8')).toBe('candidate-data');
  expect(readFileSync(join(base,'private','oidc-client.json'),'utf8')).toBe('private-fixture');
  expect(trace).toContain('sudo: -n systemctl stop sloyui-develop');
  expect(trace).not.toContain('sloyui-admin');
 });
 it('restores Develop pointer and owner data when candidate health fails',()=>{
  const {result,base,deployed,trace}=runRemotePrefix('0.20.5',true,true);
  expect(result.status).toBe(1);
  expect(readlinkSync(join(base,'develop'))).toBe(deployed);
  expect(readlinkSync(join(base,'current'))).toBe(deployed);
  expect(readFileSync(join(base,'data','develop-source','owner-edit'),'utf8')).toBe('preserved-owner-edit');
  expect(readFileSync(join(base,'private','sloyui-develop.env'),'utf8')).toBe('private-fixture');
  expect(trace.match(/sudo: -n systemctl restart sloyui-develop/g)).toHaveLength(2);
 });
 it('rejects bootstrap before packaging or network actions',()=>{
  const result=spawnSync('bash',['scripts/deploy-devos.sh','local','bootstrap'],{encoding:'utf8'});
  expect(result.status).toBe(1);expect(result.stderr).toContain('infrastructure is managed separately');
 });
});
