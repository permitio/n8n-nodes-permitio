# Permit.io for n8n

> [!IMPORTANT]
> **This repository has moved to [permitio/integrations](https://github.com/permitio/integrations/tree/main/n8n-nodes-permitio).** It is archived and gets no
> more updates. The package is still called `@permitio/n8n-nodes-permitio`, and new versions are released from the
> `n8n-nodes-permitio` folder there. Open issues and pull requests in
> [permitio/integrations](https://github.com/permitio/integrations).

Use Permit in an n8n workflow to check a permission, look up a user's permissions or find
people who can approve a request. The node sends each input item to your Permit
[Policy Decision Point (PDP)][pdp] and returns its decision or lookup results.

[Install the package][npm] · [Permit quickstart][quickstart] · [Example workflow][workflow] ·
[Contribute](CONTRIBUTING.md) · [Security](SECURITY.md)

## Install and connect

The code in this checkout targets Node.js 24.11 or later in the 24.x line and Node.js 26 or
later. Use a compatible n8n host that supports community packages. For an earlier version,
check its [release notes](CHANGELOG.md) and the package requirements for that version.

1. In an n8n instance that allows community packages, install
   `@permitio/n8n-nodes-permitio`. Use [n8n's installation guide][install] for your deployment.
2. Add a **Permit** node to a workflow and create a **Permit API** credential.
3. Paste the API key for your [Permit environment][dashboard] into **API Key**. Enter just
   the key. The credential adds the bearer prefix.
4. Set **PDP URL** to `https://cloudpdp.api.permit.io` or the base URL of your own PDP.
   Save the credential and select it in the node.

Use the final URL of a trusted PDP. The node sends your credential to this address, so keep the
URL out of incoming workflow data. Use HTTPS across networks. Omit embedded credentials, query
strings, fragments and endpoint names such as `/allowed`. The node disables redirects.

For a self-hosted PDP, check that the n8n worker can reach it. In separate containers,
`localhost` refers to the worker's own container. Use a private service address on a shared
network. You can keep the PDP off the public internet.

## Check an expense submission

Suppose your Permit environment has an `expense` resource and a `submit` action. Configure a
test user who can submit expenses and a second user who cannot. Add a **Manual Trigger**,
connect **Permit**, then add an **If** node.

| Permit field | Example | Meaning |
| --- | --- | --- |
| Operation | `Check` | Evaluate one decision |
| User | `employee-42` | The user's key in Permit |
| Action | `submit` | The action to attempt |
| Resource | `expense` | The resource type |
| Tenant | `default` | The tenant that owns the expense |
| Resource Key | `expense-184` | Optional instance key for a particular expense |

Run the workflow once for each user. An allowed decision can look like this.

```json
{ "allow": true }
```

In the **If** node, use the Boolean expression `{{ $json.allow === true }}`. Connect only
the true branch to the protected action. A denied decision has `allow: false`. If the PDP
cannot be reached, the workflow should stop or take a separate error path. Never treat an
error or missing decision as permission.

### Add attributes or relationships

For attribute-based access control (ABAC), turn on **Enable ABAC** in **Check**. The node
reads the current input item's `body` and sends its fields as resource attributes. Here is an
example item from a trusted step that has verified the employee and the expense.

```json
{
  "employeeKey": "employee-42",
  "body": { "expense_amount": 1500, "category": "travel" }
}
```

Set **User** to `{{ $json.employeeKey }}`. Use the attribute names and types defined by your
policy. Build `body` from validated fields before running the node. A raw webhook payload can
contain sensitive fields or let a caller claim a different identity or amount.

For relationship-based access control (ReBAC), set **Resource Key** to the identifier of the
specific instance whose relationships Permit should evaluate. Keep the type in **Resource**.

## Look up permissions or approvers

| Operation | Example inputs | PDP endpoint |
| --- | --- | --- |
| **Check** | `employee-42`, `submit`, `expense` | `POST /allowed` |
| **Get User Permissions** | `employee-42`, `expense,document` | `POST /user-permissions` |
| **Get Authorized Users** | `approve`, `expense`, `default` | `POST /authorized_users` |

- **Get User Permissions** takes a user key. **Resource Types** accepts a comma-separated
  filter. Leave it empty to omit the filter.
- **Get Authorized Users** takes an action, resource type and tenant. **Resource Attributes
  (JSON)** accepts an object like `{"expense_amount": 1500}`. Use `{}` for no attributes.
- Both lookups have an **Enable ABAC** switch to request attribute-aware results from the PDP.
  The authorized-users lookup reads attributes from its JSON field, independently of `body`.

The node keeps the PDP's object fields intact. A top-level array of objects produces one n8n
item per object, each linked to its original input. An empty array produces no items. Nested
results, such as a map of users, stay together. Inspect that map before routing an approval.

By default an item error stops execution. If you enable continuation on error, a failed
request produces an item with an `error` field. Route those items before processing results.
Check the selected credential, network route and input types if a request fails.

## Run the project locally

The host n8n installation provides `n8n-workflow`. For development, use Node.js from `.nvmrc`
and pnpm from `package.json`. Run these commands in the cloned repository.

```sh
pnpm audit --audit-level=moderate
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
pnpm build
pnpm test:consumer
```

The tests use synthetic data and require no Permit credential. See [Contributing](CONTRIBUTING.md)
for development checks and the release process.

For a package archive with GitHub build attestations, pass its local path to the GitHub CLI.

```sh
gh attestation verify ./node.tgz --repo permitio/n8n-nodes-permitio
```

## Resources

[Permission checks][check] · [User permissions][permissions] · [Authorized users][users] ·
[Report a bug][issues] · [Code of conduct](CODE_OF_CONDUCT.md) · [MIT license](LICENSE.md)

[npm]: https://www.npmjs.com/package/@permitio/n8n-nodes-permitio
[install]: https://docs.n8n.io/integrations/community-nodes/installation/
[dashboard]: https://app.permit.io
[quickstart]: https://docs.permit.io/quickstart/
[pdp]: https://docs.permit.io/concepts/pdp/overview/
[check]: https://docs.permit.io/how-to/enforce-permissions/check/
[permissions]: https://docs.permit.io/how-to/enforce-permissions/user-permissions/
[users]: https://docs.permit.io/how-to/enforce-permissions/authorized-users/
[workflow]: https://github.com/permitio/n8n-nodes-permitio/blob/main/assets/permit-n8n-workflow.png
[issues]: https://github.com/permitio/n8n-nodes-permitio/issues
