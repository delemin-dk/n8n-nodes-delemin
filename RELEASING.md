# Releasing n8n-nodes-delemin

1. On `main`, with a clean working tree: `npm ci && npm run lint && npm run build && npm test`.
2. `npm run release` – n8n's release tool bumps the version (1.0.1 for fixes, 1.1.0 for new operations), updates the
   changelog, commits, tags and pushes.
3. The tag starts `.github/workflows/publish.yml`, which publishes to npm with a provenance statement. Packages are never
   published from a local machine – n8n accepts only CI-published versions with provenance for verified community nodes.
4. n8n users see the update under **Settings → Community nodes**. A verified node's new version is reviewed by n8n first.

Verification: the package is submitted in the n8n Creator Portal (https://creators.n8n.io/nodes) by its npm name. It meets
n8n's rules – the `n8n-nodes-` name and the `n8n-community-node-package` keyword, nodes and credentials in the `n8n` block,
`npm run lint` clean, no run-time dependencies, MIT licence and a README.
