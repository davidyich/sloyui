import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const guard = resolve('scripts/release-guard.mjs');
let directory: string;
const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=Fixture', '-c',
  'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: directory, encoding: 'utf8' });
const check = (...args: string[]) => spawnSync(process.execPath, [guard, ...args], { cwd: directory, encoding: 'utf8' });

describe('Release source', () => {
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'kit-guard-'));
    git('init', '-q');
    writeFileSync(join(directory, 'source.ts'), 'export const version = 1;');
    writeFileSync(join(directory, '.gitignore'), 'dist/\n');
    git('add', '.');
    git('commit', '-qm', 'Initial source');
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  it('records a clean commit and rejects branch movement during a build', () => {
    const commit = git('rev-parse', 'HEAD').trim();
    expect(check().stdout.trim()).toBe(commit);
    expect(check(commit).status).toBe(0);
    git('commit', '--allow-empty', '-qm', 'Next revision');
    expect(check(commit).stderr).toContain('HEAD changed');
  });
  it.each(['untracked', 'modified', 'staged', 'deleted'])('rejects %s files', state => {
    if (state === 'deleted') git('rm', 'source.ts');
    else writeFileSync(join(directory, state === 'untracked' ? 'new.ts' : 'source.ts'), 'changed');
    if (state === 'staged') git('add', 'source.ts');
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Uncommitted files');
  });
});
