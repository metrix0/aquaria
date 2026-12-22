import { spawnSync } from 'node:child_process';

function git(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', timeout: 15000 });
  return result.status === 0 ? result.stdout.trim() : '';
}

function commitCount(root, commit) {
  if (git(root, 'rev-parse', '--is-shallow-repository') !== 'false') return '';
  return git(root, 'rev-list', '--count', commit);
}

// Vercel can build from a shallow checkout or a source archive. GitHub's last
// page, with one commit per page, is the full history count for this exact SHA.
async function githubCommitCount(commit) {
  const url = new URL('https://api.github.com/repos/metrix0/aquaria/commits');
  url.searchParams.set('sha', commit);
  url.searchParams.set('per_page', '1');
  const response = await fetch(url, {
    method: 'HEAD',
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`GitHub responded with ${response.status}`);
  const links = response.headers.get('link');
  if (!links) return '1';
  const last = links.match(/<([^>]+)>;\s*rel="last"/);
  const count = last && new URL(last[1]).searchParams.get('page');
  if (!count || !/^\d+$/.test(count)) throw new Error('Commit-count pagination is missing');
  return count;
}

export async function buildVersion(release, root) {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA || git(root, 'rev-parse', 'HEAD');
  if (!/^[a-f0-9]{40}$/i.test(commit)) {
    console.warn('No Git commit found for the Aquaria build version.');
    return release;
  }

  let count = commitCount(root, commit);
  if (!count) {
    try {
      count = await githubCommitCount(commit);
    } catch {
      // If the public API is unavailable, try completing the local Git history.
      if (git(root, 'rev-parse', '--is-shallow-repository') === 'true') {
        git(root, 'fetch', '--unshallow', '--quiet', 'origin');
        count = commitCount(root, commit);
      }
    }
  }

  const shortCommit = commit.slice(0, 8);
  if (!count) {
    console.warn('Full Git history unavailable; using the commit SHA as the build identifier.');
    return `${release}+${shortCommit}`;
  }
  return `${release}+${count}.${shortCommit}`;
}
