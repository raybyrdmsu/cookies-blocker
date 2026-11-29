# Cookie Consent Blocker

Hybrid Chrome extension that **auto-rejects** cookie consent banners using curated CMP rules, with an **optional AI fallback** (Cloudflare Worker) for unknown banners.

## Architecture

1. Content script matches known consent managers (OneTrust, Cookiebot, Quantcast, Didomi, TrustArc, Complianz, plus generic heuristics).
2. On match, it clicks reject / essential-only controls and hides leftover overlays. It never clicks Accept-all.
3. Rules sync from `GET /rules` on a Cloudflare Worker (bundled bootstrap rules work offline).
4. If AI fallback is enabled and no rule works, the extension sends a **sanitized** banner snippet to `POST /analyze`.

AI fallback is **off by default**.

## Repo layout

| Path | Purpose |
|------|---------|
| `extension/` | Manifest V3 Chrome extension |
| `worker/` | Cloudflare Worker (`/rules`, `/analyze`, `/health`) |
| `shared/` | Shared TypeScript types + bootstrap rules |
| `fixtures/demo-banner.html` | Local smoke-test page |

## Prerequisites

- Node.js 20+
- Chrome (or Chromium)
- Optional: OpenAI API key for real LLM analysis (without it, `/analyze` uses heuristics)

## Setup

```bash
npm install
npm run build
```

Built extension output: `extension/dist/`

### Run the Worker locally

```bash
cp worker/.dev.vars.example worker/.dev.vars
# optional: set OPENAI_API_KEY in worker/.dev.vars
npm run dev:worker
```

Worker defaults to `http://127.0.0.1:8787`.

### Load the extension in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select `extension/dist`
4. Open the popup → confirm **Enabled**
5. Optionally set **Worker URL** (default `http://127.0.0.1:8787`) and turn on **AI fallback**

### Smoke test

1. Open `fixtures/demo-banner.html` in Chrome (drag-and-drop or `file://` / local static server).
2. With the extension loaded, reload the page.
3. The generic rule should click **Reject all** and hide the banner.
4. Popup **Blocked** count should increment.

For `file://` pages, Chrome may restrict content scripts unless you allow file access on the extension card (“Allow access to file URLs”), or serve the fixture:

```bash
npx --yes serve fixtures -p 4173
# open http://127.0.0.1:4173/demo-banner.html
```

### Worker endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Liveness + rules version |
| `GET` | `/rules` | Versioned rules pack (`ETag`) |
| `POST` | `/analyze` | LLM/heuristic action plan from sanitized DOM |

Example analyze payload:

```json
{
  "hostname": "example.com",
  "snippet": "<div id=\"cookie-banner\">...</div>",
  "textExcerpt": "We use cookies... Reject all"
}
```

### Deploy the Worker

```bash
cd worker
npx wrangler secret put OPENAI_API_KEY
npm run deploy
```

Then set the popup **Worker URL** to your deployed `*.workers.dev` URL (and ensure `host_permissions` in `extension/public/manifest.json` allow that origin before rebuilding).

## Privacy defaults

- Local rules run fully in-browser.
- AI fallback is opt-in.
- Analyze requests strip most attributes; only `id` / `class` / `role` / `aria-*` (and similar) are kept from a trimmed banner subtree — not cookies, passwords, or full-page HTML.

## Development scripts

```bash
npm run build           # shared + extension + worker dry-run bundle
npm run build:extension # shared + extension only
npm run typecheck       # TypeScript across workspaces
npm run dev:extension   # rebuild extension
npm run dev:worker      # wrangler dev
npm run smoke           # API + engine smoke tests (worker must be running for API)
npm run smoke:engine    # content-engine test against fixtures/demo-banner.html
```
