# Contributing to Permit.io for n8n

Start a branch from `main` and read the [code of conduct](CODE_OF_CONDUCT.md). Please use
the [private reporting process](SECURITY.md) for suspected vulnerabilities.

## Set up a checkout

Use Node.js 24.24.0 and pnpm 12.29.0 as pinned in `.nvmrc` and `package.json`. The workflow
checks also use Git, Bash, jq, curl and tar. Run commands from the repository root.

```sh
pnpm audit --audit-level=moderate
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec prek install
pnpm exec prek run --all-files
```

The first hook run downloads pinned tools. The hooks check code style, types, workflow
permissions, shell scripts, spelling and secrets. Keep installation scripts disabled and commit
`pnpm-lock.yaml` with dependency changes. The workspace delays new dependency versions for
seven days.

## Change and test the node

- `credentials/PermitApi.credentials.ts` defines the credential and its connection check.
- `nodes/Permit/Permit.node.ts` defines the fields, runs each operation and pairs outputs with
  input items. Keep saved operation and parameter IDs stable.
- `nodes/Permit/utils/` maps fields to PDP requests and validates responses. Cover allowed and
  denied decisions, invalid input, empty results and request failures with synthetic fixtures.
- n8n provides its own `n8n-workflow` package at runtime. Keep the development host, overrides
  and any test-only patches out of the published package.

Use `pnpm dev` for a watch build or `pnpm format` to apply formatting. Before opening a
pull request, run the same checks as CI.

```sh
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
pnpm test:consumer
node --test .github/scripts/*.test.ts
```

The consumer test loads the packaged node and credential. Check both entry points when changing
the build. No real API key or Slack webhook is needed. To inspect workflow messages offline,
run `node .github/scripts/slack-previews.ts` and inspect the ignored JSON previews it creates.

Explain the workflow behavior your pull request changes, how you tested it and any compatibility
impact. Update the [README](README.md) examples alongside changes to node fields or results.

## Release process for maintainers

Merging a pull request does not publish to npm. Publishing a GitHub release triggers
[npm-publish.yml](.github/workflows/npm-publish.yml) for a separately approved version.

1. Start from a reviewed version commit on `main` with successful CI. The tag must match
   `package.json` with an optional leading `v`. Mark versions ending in `-alpha.N`, `-beta.N`
   or `-rc.N` as prereleases in GitHub.
2. The [candidate workflow](.github/workflows/candidate.yml) builds the archive and a CycloneDX
   dependency inventory and tests the packaged node across supported Node.js versions. The
   `release` environment gates approval of that commit.
3. The publish job verifies the approved commit and both digests. It uses the npm trusted
   publisher for `permitio/n8n-nodes-permitio` and `npm-publish.yml`. Keep the npm publisher's
   environment field unset. Approval runs in a separate job.
4. The verification job downloads the npm archive and checks the package and its attestations.
   On a failed or interrupted release, check npm first. Retrying with identical bytes skips an
   existing version and verifies it. A different archive for that version fails the check.

The [weekly security workflow](.github/workflows/security.yml) checks the full lockfile, scans
Git history with redaction and reports the age of open Dependabot pull requests. Investigate
failed scans as well as reported advisories.
