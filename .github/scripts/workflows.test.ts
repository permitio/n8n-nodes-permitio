import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
}

interface Job {
  name?: string;
  needs?: string | string[];
  if?: string;
  uses?: string;
  'runs-on'?: string;
  'timeout-minutes'?: number;
  environment?: string;
  env?: Record<string, string>;
  permissions?: Record<string, string>;
  steps?: Step[];
}

interface Workflow {
  jobs: Record<string, Job>;
  on: Record<string, unknown>;
}

const directory = join(import.meta.dirname, '..', 'workflows');

function read(file: string): Workflow {
  return parse(readFileSync(join(directory, file), 'utf8')) as Workflow;
}

const ci = read('ci.yml');
const release = read('npm-publish.yml');

test('every PR runs the CI aggregate with all gates and no path filters', () => {
  assert.deepEqual(ci.on, { pull_request: null, push: { branches: ['main'] } });
  const aggregate = ci.jobs['ci'];
  assert.equal(aggregate?.name, 'CI');
  assert.equal(aggregate.if, '${{ always() }}');
  const gates = Object.keys(ci.jobs).filter((job) => job !== 'ci' && job !== 'alert');
  assert.ok(Array.isArray(aggregate.needs));
  assert.deepEqual(aggregate.needs.toSorted(), gates.toSorted());
  assert.equal(ci.jobs['candidate']?.uses, './.github/workflows/candidate.yml');
});

function runGate(event: string, changes: Record<string, string | null> = {}): number | null {
  const results = {
    candidate: 'success',
    secrets: 'success',
    review: event === 'push' ? 'skipped' : 'success',
    ...changes,
  };
  const checks = Object.fromEntries(
    Object.entries(results)
      .filter(([, result]) => result !== null)
      .map(([id, result]) => [id, { result }]),
  );
  const command = ci.jobs['ci']?.steps?.[0]?.run;
  assert.ok(command);
  return spawnSync('bash', ['-euo', 'pipefail', '-c', command], {
    env: { PATH: process.env['PATH'], GITHUB_EVENT_NAME: event, CHECKS: JSON.stringify(checks) },
  }).status;
}

test('aggregate rejects missing, failed, cancelled and unexpectedly skipped checks', () => {
  for (const event of ['push', 'pull_request']) {
    assert.equal(runGate(event), 0);
    for (const job of ['candidate', 'secrets', 'review']) {
      for (const result of [null, 'failure', 'cancelled', 'skipped']) {
        if (event === 'push' && job === 'review' && result === 'skipped') continue;
        assert.notEqual(runGate(event, { [job]: result }), 0, `${job} ${result} on ${event}`);
      }
    }
  }
});

test('only a published release can write to npm and verification is read-only', () => {
  assert.deepEqual(release.on, { release: { types: ['published'] } });
  assert.equal(release.jobs['candidate']?.uses, ci.jobs['candidate']?.uses);
  assert.deepEqual(release.jobs['publish']?.needs, 'candidate');
  const approval = read('candidate.yml').jobs['approval'];
  assert.equal(approval?.environment, 'release');
  assert.deepEqual(approval.needs, ['build', 'test']);
  assert.deepEqual(approval.permissions, {});
  const publish = release.jobs['publish'];
  assert.equal(publish?.environment, undefined);
  assert.ok(publish?.if?.includes('needs.candidate.outputs.approved == github.sha'));
  assert.equal(publish?.permissions?.['id-token'], 'write');
  assert.equal(publish?.env?.['NODE_AUTH_TOKEN'], '');
  assert.deepEqual(release.jobs['verify']?.needs, ['candidate', 'publish']);
  assert.deepEqual(release.jobs['verify']?.permissions, { contents: 'read', attestations: 'read' });
  assert.equal(release.jobs['verify']?.environment, undefined);
  assert.deepEqual(release.jobs['notify']?.needs, ['candidate', 'publish', 'verify']);
});

for (const file of readdirSync(directory).filter((path) => /\.ya?ml$/u.test(path))) {
  test(`${file} pins actions, jobs, checkouts and the publishing boundary`, () => {
    const workflow = read(file);
    for (const [id, job] of Object.entries(workflow.jobs)) {
      if (file !== 'npm-publish.yml' || id !== 'publish') {
        assert.equal(job.permissions?.['id-token'], undefined, id);
      }
      if (job.uses) continue;
      assert.equal(job['runs-on'], 'ubuntu-24.04', id);
      assert.ok((job['timeout-minutes'] ?? 0) > 0, id);
      for (const step of job.steps ?? []) {
        if (!step.uses) continue;
        assert.match(step.uses, /@[a-f\d]{40}$/u);
        if (step.uses.startsWith('actions/checkout@')) {
          assert.equal(step.with?.['persist-credentials'], false, id);
        }
        if (step.uses.startsWith('actions/setup-node@')) {
          assert.equal(step.with?.['package-manager-cache'], false, id);
        }
      }
    }
  });
}
