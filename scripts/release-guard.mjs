import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

try {
  const expected = process.argv[2];
  const commit = git('rev-parse', '--verify', 'HEAD^{commit}').trim();
  if (expected && expected !== commit) throw new Error('HEAD changed during the build.');
  if (git('status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none')) {
    throw new Error('Uncommitted files found. Review git status and commit your source before releasing.');
  }
  console.log(commit);
} catch (error) {
  console.error('Release blocked.', error.message);
  process.exitCode = 1;
}
