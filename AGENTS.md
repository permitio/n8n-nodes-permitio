# Working on the Permit n8n node

Use Node.js from `.nvmrc` and the pnpm version in `package.json`. Start with `pnpm audit`
and `pnpm install --frozen-lockfile --ignore-scripts`. See [Contributing](CONTRIBUTING.md)
for hook setup and the release process.

- Keep saved workflow IDs, credential names and `package.json` entry points compatible. The
  n8n host provides `n8n-workflow` at runtime.
- Keep credentials in the n8n credential system. Do not log authorization headers, webhook
  bodies or raw upstream errors. Use synthetic data and local fakes for tests.
- Run `pnpm lint`, `pnpm format:check`, `pnpm typecheck` and `pnpm test`. Then run
  `pnpm build` and `pnpm test:consumer` to verify the package.
- Run `pnpm exec prek run --all-files` and `node --test .github/scripts/*.test.ts` after
  workflow changes. Pin external actions by commit with version comments and use the minimum
  permissions each job needs.
- Keep generated output, archives and Slack previews out of commits. Never publish while
  testing a change.
