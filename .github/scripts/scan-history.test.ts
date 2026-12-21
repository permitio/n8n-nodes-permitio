import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

function scan(report: unknown, status = 0, log = '142 commits scanned', shallow = false) {
  const dir = mkdtempSync(join(tmpdir(), 'scan-history-'));
  try {
    const output = join(dir, 'output');
    writeFileSync(output, '');
    writeFileSync(join(dir, 'git'), '#!/usr/bin/env bash\nset -euo pipefail\necho "$SHALLOW"\n', {
      mode: 0o755,
    });
    const scanner = `#!/usr/bin/env bash
set -euo pipefail
[[ "$*" == *--redact* && "$*" == *--log-opts=--all* && "$*" == *"--exit-code 0"* ]]
printf '%s' "$REPORT" > "$RUNNER_TEMP/gitleaks.sarif"
echo "$SCAN_LOG"
exit "$STATUS"
`;
    writeFileSync(join(dir, 'gitleaks'), scanner, { mode: 0o755 });
    const { status: code } = spawnSync(join(import.meta.dirname, 'scan-history.sh'), [], {
      env: {
        PATH: `${dir}:${process.env['PATH']}`,
        SHALLOW: String(shallow),
        RUNNER_TEMP: dir,
        REPORT: JSON.stringify(report),
        STATUS: String(status),
        SCAN_LOG: log,
        GITHUB_OUTPUT: output,
      },
    });
    return { code, output: readFileSync(output, 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const clean = { runs: [{ results: [] }] };

test('an empty scan and findings both reach the weekly report', () => {
  assert.deepEqual(scan(clean), { code: 0, output: 'findings=0\n' });
  assert.deepEqual(scan({ runs: [{ results: [{}, {}] }] }), { code: 0, output: 'findings=2\n' });
});

test('bad SARIF and Git or scanner errors never produce a clean report', () => {
  for (const result of [
    scan({}),
    scan({ runs: [] }),
    scan({ runs: [{}] }),
    scan(clean, 1),
    scan(clean, 0, '0 commits scanned'),
    scan(clean, 0, 'stderr is not empty, 1 commit scanned'),
    scan(clean, 0, '1 commit scanned', true),
  ]) {
    assert.notEqual(result.code, 0);
    assert.equal(result.output, '');
  }
});
