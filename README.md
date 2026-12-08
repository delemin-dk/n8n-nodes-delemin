# n8n-nodes-delemin

delemin for [n8n](https://n8n.io): official data on Danish companies – register details, annual accounts and events – from
deleminAPI, with one-click sign-in. No API key to copy, no client id or secret to enter.

## Install

1. In n8n: **Settings → Community nodes → Install**, type `n8n-nodes-delemin`, tick the acknowledgement and click **Install**.
   (Self-hosted with the CLI: `npm install n8n-nodes-delemin` in `~/.n8n/nodes`, then restart n8n.)
2. Add the **delemin** node to a workflow, choose **Create new credential** (»Delemin OAuth2 API«) and click
   **Connect my account**.
3. Sign in to delemin and click **Tillad** / **Allow**. That is all – the connection renews itself.

The consent page names »n8n« and the address of your own n8n (for example `acme.app.n8n.cloud` or `localhost:5678`): allow
only if it is your n8n and you started the connection yourself. The connection then appears in delemin under
**API-nøgler → Forbundne apps**, where it can be disconnected at any time.

## Operations

| Resource | Operation | deleminAPI | Credits (Pro/Team) |
| --- | --- | --- | --- |
| Company | Get | `GET /companies/{cvr}` – register details, key figures, the data sections the company has | 2 |
| Company | Search | `GET /companies?q=…` – by name, CVR number, ISIN, BIC, GLN or address | 5 |
| Financial Statement | Get Many | `GET /companies/{cvr}/financials` – the annual statements, oldest first, one item per year | 2 |
| Event | Get Many | `GET /companies/{cvr}/events` – annual reports, capital changes, bankruptcies, management changes …, newest first | 2 |

Free accounts count the calls in their monthly quota instead of credits (free plans get the newest 10 financial years).
Every operation can also be used as a tool by n8n's AI Agent.

**delemin Trigger** starts a workflow when a company you follow on delemin has a new event (all events, or one kind such as
a new annual report or a bankruptcy). Activating the workflow registers its webhook with delemin; deactivating removes it.
Each delivery is checked against delemin's signature (`x-delemin-signature`, HMAC-SHA256, at most five minutes old) before
the workflow runs. Webhooks are part of Pro (3) and Team (20), and n8n must be reachable from the internet over https.

For anything else in deleminAPI, use n8n's **HTTP Request** node with the same credential (Authentication → Predefined
credential type → Delemin OAuth2 API) and the endpoints in https://delemin.com/api/v1/openapi.json.

## How the sign-in works

- OAuth 2.1 authorization code with PKCE (S256) against delemin's own authorization server
  (https://delemin.com/.well-known/oauth-authorization-server).
- The package uses delemin's pre-registered **public** client »n8n« (`dlmpc_592a81a00026e217479d4cecccff0ec9`). There is no
  client secret – nothing secret ships in this package. The code is bound to the PKCE verifier n8n made for this sign-in.
- delemin sends the code only to an address of the form `https://<your n8n>/rest/oauth2-credential/callback` (or
  `http://localhost|127.0.0.1:<port>/rest/oauth2-credential/callback` for n8n on your own machine) – exactly that path, no
  other. An n8n served under a sub-path (`N8N_PATH`) or with a changed REST endpoint (`N8N_ENDPOINT_REST`) is not supported by
  the one-click client; register your own client as described under »Log ind med delemin« in delemin's developer docs.
- Scope `api`: the token works on deleminAPI only (never on deleminMCP), for one hour; n8n renews it with the refresh token
  (30 days, rotated on every use). Usage counts towards your plan, quota and credits like any API call.

## Development

```bash
npm install
npm run build    # n8n-node build → dist/
npm run lint     # n8n-node lint (n8n's community-node rules)
npm test         # the webhook signature check
npm run dev      # a local n8n with the node loaded
```

Releases are published from GitHub Actions with npm provenance – see [RELEASING.md](RELEASING.md).

## Dansk

delemin til n8n: officielle data om danske selskaber – registeroplysninger, årsregnskaber og hændelser – fra deleminAPI,
med »Log ind med delemin« i ét klik (ingen API-nøgle at kopiere). Installér under **Settings → Community nodes →
Install** med navnet `n8n-nodes-delemin`, tilføj noden **delemin**, vælg **Connect my account**, log ind og klik **Tillad**.
**delemin Trigger** starter et workflow, når et selskab, du følger på delemin, får en ny hændelse. Dokumentation:
https://delemin.com/developers/docs.

---

MIT licence. delemin is run by delemin.tech_ ApS.
